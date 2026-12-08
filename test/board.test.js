/* Checks the solver against brute force on small boards, and the generator's no-guess promise.
   node test/board.test.js */
const MF=require('../js/board.js');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};

// 1. every hint step must hold in every mine layout that fits what's on screen
function brute(K){
  const{g,M,open,num}=K,cells=[];for(let i=0;i<g.n;i++)if(!open[i])cells.push(i);
  const sols=[];const n=cells.length;
  for(let mask=0;mask<1<<n;mask++){
    let c=0;for(let b=0;b<n;b++)if(mask>>b&1)c++;if(c!==M)continue;
    const mine=new Uint8Array(g.n);cells.forEach((x,b)=>{if(mask>>b&1)mine[x]=1});
    let good=true;
    for(let i=0;i<g.n&&good;i++)if(open[i]){let k=0;for(const j of g.nb[i])k+=mine[j];if(k!==num[i])good=false}
    for(let i=0;i<g.n&&good;i++)if(K.mine[i]&&!mine[i])good=false;
    if(good)sols.push(mine);
  }
  return sols;
}
let checked=0,byRule={};
for(const kind of MF.ORDER){
  for(let t=0;t<500;t++){
    const W=4,H=kind==='knight'?5:4,M=2+(t%4),R=MF.rng(kind+t);
    const g=MF.grid(kind,W,H);const start=(R()*g.n)|0;
    const mine=MF.place(g,M,start,R),num=MF.numbers(g,mine),open=new Uint8Array(g.n);
    MF.flood(g,num,mine,open,start);
    // open a few more random safe cells
    for(let k=0;k<(t%3);k++){const x=(R()*g.n)|0;if(!mine[x])MF.flood(g,num,mine,open,x)}
    const K={g,M,open,num,mine:new Uint8Array(g.n),safe:new Uint8Array(g.n)};
    let open0=0;for(let i=0;i<g.n;i++)open0+=open[i];if(open0===g.n-M)continue;
    const sols=brute(K);
    const st=MF.deduce(K);byRule[st.rule]=(byRule[st.rule]||0)+1;checked++;
    for(const x of st.safe)ok(sols.every(s=>!s[x]),`${kind} #${t} ${st.rule} said ${x} safe`);
    for(const x of st.mines)ok(sols.every(s=>s[x]),`${kind} #${t} ${st.rule} said ${x} mine`);
    if(st.rule==='guess'){
      // a guess means brute force agrees nothing is certain
      let sure=false;for(let i=0;i<g.n;i++)if(!open[i]){const k=sols.filter(s=>s[i]).length;if(k===0||k===sols.length)sure=true}
      ok(!sure,`${kind} #${t} missed a sure move`);
      // and the probabilities match
      if(st.E)for(const[x,p]of st.E.prob){const bp=sols.filter(s=>s[x]).length/sols.length;ok(Math.abs(bp-p)<1e-6,`${kind} #${t} prob ${x} ${p} vs ${bp}`)}
    }
  }
}
console.log('solver steps checked against brute force:',checked,JSON.stringify(byRule));

// 2. no-guess boards: replay with only the solver and never touch a mine
for(const kind of MF.ORDER)for(const sz of MF.SIZES){
  const[W,H,M]=MF.V[kind].sizes[sz];
  for(let t=0;t<(sz==='hard'?3:6);t++){
    const start=((H/2)|0)*W+((W/2)|0),r=MF.generateNow(kind,W,H,M,start,true,`t${t}`);
    ok(!r.fallback,`${kind} ${sz} fell back`);
    let mines=0;r.mine.forEach(v=>mines+=v);ok(mines===M,`${kind} ${sz} has ${mines} mines`);
    ok(!r.mine[start]&&r.g.nb[start].every(j=>!r.mine[j]),`${kind} ${sz} start not clear`);
    // replay one step at a time via deduce (what hints use)
    const g=r.g,num=MF.numbers(g,r.mine),open=new Uint8Array(g.n),km=new Uint8Array(g.n);
    MF.flood(g,num,r.mine,open,start);
    const K={g,M,open,num,mine:km,safe:new Uint8Array(g.n)};let steps=0,bad=false;
    while(true){let o=0;for(let i=0;i<g.n;i++)o+=open[i];if(o===g.n-M)break;
      const st=MF.deduce(K);if(st.rule==='guess'){bad=true;break}
      st.mines.forEach(x=>{if(!r.mine[x])bad=true;km[x]=1});st.safe.forEach(x=>{if(r.mine[x])bad=true;else MF.flood(g,num,r.mine,open,x)});
      if(bad||++steps>5000)break}
    ok(!bad,`${kind} ${sz} board ${t} needed a guess or went wrong`);
  }
}
// 3. daily board is the same every time
const a=MF.generateNow('classic',12,18,38,100,true,'2026-12-08'),b=MF.generateNow('classic',12,18,38,100,true,'2026-12-08');
ok(a.mine.join('')===b.mine.join(''),'daily board not repeatable');
// 4. wraparound neighbours
const w=MF.grid('wrap',5,5);ok(w.nb[0].includes(24)&&w.nb[0].includes(4)&&w.nb[0].includes(20),'wrap corner');
const h=MF.grid('hex',5,5);ok(h.nb[6].length===6&&h.nb[0].length===2,'hex neighbours '+h.nb[0]);
const kn=MF.grid('knight',8,8);ok(kn.nb[0].length===2&&kn.nb[27].length===8,'knight neighbours');
console.log(fails?fails+' failures':'all board tests passed');process.exit(fails?1:0);
