/* Minefield rules: board shapes, fair-board generator, and the logic solver behind hints.
   Works in the browser (global MF) and in node (module.exports) for tests. */
const MF=(()=>{
  /* ---------- random numbers (seeded, so the daily board is the same everywhere) ---------- */
  function rng(seed){
    let h=1779033703^String(seed).length;
    for(const ch of String(seed)){h=Math.imul(h^ch.charCodeAt(0),3432918353);h=h<<13|h>>>19}
    let a=h>>>0;
    return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  }

  /* ---------- varieties ---------- */
  const SQ8=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
  const KN=[[1,-2],[2,-1],[2,1],[1,2],[-1,2],[-2,1],[-2,-1],[-1,-2]];
  const HEXE=[[-1,-1],[0,-1],[-1,0],[1,0],[-1,1],[0,1]],HEXO=[[0,-1],[1,-1],[-1,0],[1,0],[0,1],[1,1]];
  const V={
    classic:{name:'Classic',short:'Classic',tag:'Square plots, numbers count all 8 around',blurb:'Square plots. Numbers count the 8 squares around.',deg:8,
      sizes:{easy:[9,12,16],medium:[12,18,38],hard:[16,30,99]}},
    hex:{name:'Honeycomb',short:'Honeycomb',tag:'Six-sided cells, six neighbours each',blurb:'Six-sided plots. Numbers count the 6 cells around.',deg:6,
      sizes:{easy:[8,11,17],medium:[11,16,38],hard:[14,24,76]}},
    wrap:{name:'Wraparound',short:'Wrap',tag:'No edges: every side joins the other',blurb:'The edges join up: the left side touches the right, the top touches the bottom.',deg:8,
      sizes:{easy:[9,12,18],medium:[12,18,42],hard:[16,30,105]}},
    knight:{name:"Knight's Field",short:'Knight',tag:"Numbers count a chess knight's jumps",blurb:"Numbers count mines a chess knight's jump away, not the squares touching.",deg:8,
      sizes:{easy:[8,10,18],medium:[10,14,36],hard:[12,18,62]}}
  };
  const ORDER=['classic','hex','wrap','knight'];
  const SIZES=['easy','medium','hard'];
  const SNAME={easy:'Easy',medium:'Medium',hard:'Hard',custom:'Custom',daily:'Daily'};

  function grid(kind,W,H){
    const n=W*H,nb=new Array(n);
    for(let i=0;i<n;i++){
      const x=i%W,y=(i/W)|0,out=[];
      const offs=kind==='knight'?KN:kind==='hex'?(y&1?HEXO:HEXE):SQ8;
      for(const[dx,dy]of offs){
        let nx=x+dx,ny=y+dy;
        if(kind==='wrap'){nx=(nx+W)%W;ny=(ny+H)%H}
        else if(nx<0||ny<0||nx>=W||ny>=H)continue;
        const j=ny*W+nx;if(j!==i&&!out.includes(j))out.push(j);
      }
      nb[i]=out;
    }
    return{kind,W,H,n,nb};
  }
  /* largest number of mines that still leaves a clear first dig */
  const maxMines=(kind,W,H)=>Math.max(1,Math.floor(W*H*.32));

  /* ---------- combinatorics in logs (boards up to a few thousand cells) ---------- */
  const LF=[0];
  function lnFact(k){while(LF.length<=k){const m=LF.length;LF.push(LF[m-1]+Math.log(m))}return LF[k]}
  const lnC=(n,k)=>k<0||k>n?-Infinity:lnFact(n)-lnFact(k)-lnFact(n-k);

  /* ---------- the solver ----------
     K = what is known: g (grid), M (mines), open (Uint8Array 1 = dug), num (numbers of dug cells),
         mine (Uint8Array 1 = known mine), safe (Uint8Array 1 = known safe but not dug).
     Each step: {rule, safe:[cells], mines:[cells], from:[number cells used], also:[known mines used], left?:mines left} */
  function constraints(K){
    const{g,open,num,mine,safe}=K,C=[];
    for(let i=0;i<g.n;i++){
      if(!open[i])continue;let need=num[i];const cells=[],known=[];
      for(const j of g.nb[i]){if(open[j]||safe[j])continue;if(mine[j]){need--;known.push(j);continue}cells.push(j)}
      if(cells.length)C.push({at:i,cells,need,known});
    }
    return C;
  }
  function byCell(C,n){const m=new Map();C.forEach((c,k)=>c.cells.forEach(x=>{let a=m.get(x);if(!a)m.set(x,a=[]);a.push(k)}));return m}

  /* rule 1: one number on its own */
  function single(C,pref){
    const out=[];
    for(const c of C){
      if(c.need===0)out.push({rule:'single-safe',safe:c.cells.slice(),mines:[],from:[c.at],also:c.known.slice()});
      else if(c.need===c.cells.length)out.push({rule:'single-mine',safe:[],mines:c.cells.slice(),from:[c.at],also:c.known.slice()});
    }
    return pref?pref(out):out;
  }
  /* rule 2: two numbers that share cells */
  function pairs(C,pref,K){
    const bc=byCell(C),out=[],seen=new Set();
    for(let a=0;a<C.length;a++){
      const A=C[a],peers=new Set();A.cells.forEach(x=>bc.get(x).forEach(b=>{if(b!==a)peers.add(b)}));
      for(const b of peers){
        const B=C[b];const Bs=new Set(B.cells);
        const onlyA=A.cells.filter(x=>!Bs.has(x)),As=new Set(A.cells),onlyB=B.cells.filter(x=>!As.has(x));
        // mines in the shared part are at least A.need-|onlyA|; if that already fills B, B's other cells are safe and A's others are mines
        if(A.need-onlyA.length===B.need&&(onlyA.length||onlyB.length)){
          const key=onlyA.concat(['|'],onlyB).join(',');if(seen.has(key))continue;seen.add(key);
          out.push({rule:'pair',safe:onlyB,mines:onlyA,from:[A.at,B.at],also:[...new Set(A.known.concat(B.known))]});
        }
      }
      if(out.length&&!pref)break;
    }
    return pref?pref(out):out;
  }
  /* rule 3: every way the numbers can work out, optionally with the mine total */
  function enumerate(K,C,useTotal,limit=300000){
    const{g,M,open,mine,safe}=K;
    const front=new Set();C.forEach(c=>c.cells.forEach(x=>front.add(x)));
    let known=0,unknown=0;for(let i=0;i<g.n;i++){if(mine[i])known++;else if(!open[i]&&!safe[i])unknown++}
    const interior=unknown-front.size,R=M-known;
    // split the frontier into independent groups
    const bc=byCell(C),comps=[],done=new Set();
    for(const s of front){
      if(done.has(s))continue;const cells=[],cons=new Set(),st=[s];done.add(s);
      while(st.length){const x=st.pop();cells.push(x);for(const k of bc.get(x)){if(cons.has(k))continue;cons.add(k);for(const y of C[k].cells)if(!done.has(y)){done.add(y);st.push(y)}}}
      comps.push({cells,cons:[...cons]});
    }
    let nodes=0;
    for(const cp of comps){
      // order cells so constraints close early
      const idx=new Map(),order=[],cs=cp.cons.map(k=>C[k]);
      const seen=new Set([cp.cells[0]]),q=[cp.cells[0]];
      while(q.length){const x=q.shift();order.push(x);for(const k of bc.get(x))for(const y of C[k].cells)if(!seen.has(y)){seen.add(y);q.push(y)}}
      order.forEach((x,i)=>idx.set(x,i));
      const L=order.length,cellCons=order.map(x=>bc.get(x).map(k=>cp.cons.indexOf(k)));
      const need=cs.map(c=>c.need),left=cs.map(c=>c.cells.length),got=cs.map(()=>0);
      const val=new Int8Array(L),ways=new Map();// k -> {w, per:Float64Array}
      let abort=false;
      (function bt(p,k){
        if(abort)return;if(++nodes>limit){abort=true;return}
        if(p===L){let e=ways.get(k);if(!e)ways.set(k,e={w:0,per:new Float64Array(L)});e.w++;for(let i=0;i<L;i++)if(val[i])e.per[i]++;return}
        for(const v of [0,1]){
          let ok=true;const cc=cellCons[p];
          for(const ci of cc){left[ci]--;got[ci]+=v}
          for(const ci of cc){if(got[ci]>need[ci]||got[ci]+left[ci]<need[ci]){ok=false;break}}
          if(ok){val[p]=v;bt(p+1,k+v)}
          for(const ci of cc){left[ci]++;got[ci]-=v}
          val[p]=0;if(abort)return;
        }
      })(0,0);
      if(abort)return null;
      cp.order=order;cp.ways=ways;
    }
    // combine groups. weight of a total s of frontier mines: ways * C(interior, R-s) (or 1 when ignoring the total)
    const lnTail=s=>useTotal?lnC(interior,R-s):(s<=R?0:-Infinity);
    const conv=list=>{let d=new Map([[0,0]]);/* s -> ln weight */
      for(const cp of list){const nd=new Map();for(const[s,lw]of d)for(const[k,e]of cp.ways){const t=s+k,v=lw+Math.log(e.w),o=nd.get(t);nd.set(t,o==null?v:Math.max(o,v)+Math.log1p(Math.exp(-Math.abs(o-v))))}d=nd}return d};
    const lse=(a,b)=>a===-Infinity?b:b===-Infinity?a:Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
    const all=conv(comps);let lnTot=-Infinity,lnInt=-Infinity;
    for(const[s,lw]of all){const t=lw+lnTail(s);lnTot=lse(lnTot,t);if(useTotal&&interior>0&&R-s>0)lnInt=lse(lnInt,t+Math.log((R-s)/interior))}
    if(lnTot===-Infinity)return null;// impossible (shouldn't happen)
    const prob=new Map();
    comps.forEach((cp,ci)=>{
      const others=conv(comps.filter((_,j)=>j!==ci));
      const acc=new Float64Array(cp.order.length).fill(-Infinity);
      for(const[k,e]of cp.ways){let lw=-Infinity;for(const[s,ow]of others)lw=lse(lw,ow+lnTail(s+k));if(lw===-Infinity)continue;
        for(let i=0;i<cp.order.length;i++)if(e.per[i])acc[i]=lse(acc[i],lw+Math.log(e.per[i]))}
      cp.order.forEach((x,i)=>prob.set(x,acc[i]===-Infinity?0:Math.exp(acc[i]-lnTot)));
    });
    const pInt=useTotal?(interior?Math.exp(lnInt-lnTot):0):null;
    return{prob,pInt,interior,R,front,nodes};
  }
  function fromEnum(K,C,useTotal){
    const E=enumerate(K,C,useTotal);if(!E)return null;
    const safe=[],mines=[];
    for(const[x,p]of E.prob){if(p<1e-9)safe.push(x);else if(p>1-1e-9)mines.push(x)}
    if(useTotal&&E.interior>0){
      const inter=[];for(let i=0;i<K.g.n;i++)if(!K.open[i]&&!K.safe[i]&&!K.mine[i]&&!E.front.has(i))inter.push(i);
      if(E.pInt<1e-9)safe.push(...inter);else if(E.pInt>1-1e-9)mines.push(...inter);
    }
    if(!safe.length&&!mines.length)return{E};
    const from=[...new Set(C.filter(c=>c.cells.some(x=>safe.includes(x)||mines.includes(x))).map(c=>c.at))];
    return{E,step:{rule:useTotal?'count':'together',safe,mines,from,also:[],left:E.R}};
  }

  /* one step, simplest reasoning first. pref(list) picks among equally simple steps (e.g. nearest to the last tap) */
  function deduce(K,pref){
    const C=constraints(K);
    let s=single(C,pref);if(s.length)return s[0];
    s=pairs(C,pref,K);if(s.length)return s[0];
    let r=fromEnum(K,C,false);if(r&&r.step)return r.step;
    r=fromEnum(K,C,true);if(r&&r.step)return r.step;
    // no sure move: the least risky cell
    const E=(r&&r.E)||enumerate(K,C,true,60000);
    return{rule:'guess',safe:[],mines:[],from:[],also:[],E};
  }

  /* ---------- a game ---------- */
  function numbers(g,mine){const num=new Uint8Array(g.n);for(let i=0;i<g.n;i++)if(!mine[i])for(const j of g.nb[i])if(mine[j])num[i]++;return num}
  function place(g,M,start,R){
    const ban=new Set([start,...g.nb[start]]);let pool=[];for(let i=0;i<g.n;i++)if(!ban.has(i))pool.push(i);
    if(pool.length<M){pool=[];for(let i=0;i<g.n;i++)if(i!==start)pool.push(i)}
    const mine=new Uint8Array(g.n);
    for(let k=0;k<M&&pool.length;k++){const p=(R()*pool.length)|0;mine[pool[p]]=1;pool[p]=pool[pool.length-1];pool.pop()}
    return mine;
  }
  /* open a cell and spread through zeros. Returns cells in the order they open with their distance */
  function flood(g,num,mineArr,open,start,blocked){
    const out=[];if(open[start])return out;const q=[[start,0]];open[start]=1;
    while(q.length){const[x,d]=q.shift();out.push([x,d]);if(num[x]===0&&!mineArr[x])for(const y of g.nb[x])if(!open[y]&&!(blocked&&blocked[y])&&!mineArr[y]){open[y]=1;q.push([y,d+1])}}
    return out;
  }
  /* can logic alone clear this board from the start cell? */
  function solvable(g,M,mine,start,budget){
    const num=numbers(g,mine),open=new Uint8Array(g.n),km=new Uint8Array(g.n),safe=new Uint8Array(g.n);
    flood(g,num,mine,open,start);
    const K={g,M,open,num,mine:km,safe};
    let target=g.n-M,opened=open.reduce((a,b)=>a+b,0);
    const openAll=cells=>{for(const x of cells)if(!open[x]){if(mine[x])return false;opened+=flood(g,num,mine,open,x,km).length}return true};
    while(opened<target){
      const C=constraints(K);let s=single(C);
      if(!s.length)s=pairs(C);
      if(!s.length){let r=fromEnum(K,C,false);if(!(r&&r.step))r=fromEnum(K,C,true);if(!(r&&r.step))return{ok:false,opened};s=[r.step]}
      for(const st of s){st.mines.forEach(x=>km[x]=1);if(!openAll(st.safe))return{ok:false,opened,bug:true}}
      if(budget&&budget())return{ok:false,opened,timeout:true};
    }
    return{ok:true,opened};
  }
  /* Make a board. ng = no guessing needed. Generator so the app can spread the work over frames. */
  function* generate(kind,W,H,M,start,ng,seed){
    const g=grid(kind,W,H),R=rng(seed);let best=null;
    for(let tries=1;;tries++){
      const mine=place(g,M,start,R);
      if(!ng)return{g,mine,tries};
      const r=solvable(g,M,mine,start);
      if(r.ok)return{g,mine,tries};
      if(!best||r.opened>best.opened)best={mine,opened:r.opened};
      yield tries;
      if(tries>=4000)return{g,mine:best.mine,tries,fallback:true};
    }
  }
  function generateNow(kind,W,H,M,start,ng,seed){const it=generate(kind,W,H,M,start,ng,seed);let r;do r=it.next();while(!r.done);return r.value}

  return{rng,V,ORDER,SIZES,SNAME,grid,maxMines,deduce,enumerate,constraints,numbers,flood,place,solvable,generate,generateNow};
})();
if(typeof module!=='undefined')module.exports=MF;
