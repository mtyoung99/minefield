/* Draws the field on a canvas: field styles, tiles, numbers, flags, highlights, animation,
   and turns screen points into cells. The field can be dragged and zoomed. */
const THEMES={
  meadow:{name:'Meadow',bg:['#2f6b3a','#1c4626'],tile:'#6fb24f',hi:'#93d06a',lo:'#3f7a2d',tuft:'#4f9038',open:'#ead9b6',line:'#d6c29b',
    n:['','#1f5fbf','#2e7d32','#d32f2f','#5e35b1','#9a3412','#00838f','#263238','#6b6b6b'],flag:'#e53935',ink:'#2b2419',mine:'#272a2b',chk:'#4e9439'},
  slate:{name:'Slate',bg:['#3b4757','#222a35'],tile:'#8fa0b6',hi:'#b2c0d2',lo:'#5f7086',tuft:null,open:'#eef1f5',line:'#d6dce4',
    n:['','#1e57c8','#2e7d32','#d32f2f','#5e35b1','#9a3412','#00838f','#263238','#6b6b6b'],flag:'#e0552f',ink:'#1f2733',mine:'#1f2733',chk:'#72849c'},
  sand:{name:'Seaside',bg:['#1f7f8c','#10535e'],tile:'#e2c38b',hi:'#f3dcae',lo:'#b8945a',tuft:'#cfac70',open:'#fcf5e6',line:'#eadcbd',
    n:['','#1767b5','#2a7a3b','#d1372b','#6a3fb0','#9a3412','#007c88','#263238','#6b6b6b'],flag:'#ff6a3d',ink:'#3a2c17',mine:'#2c2a26',chk:'#cfa866'},
  night:{name:'Midnight',bg:['#1d2142','#0c0f24'],tile:'#3f4c8f',hi:'#5a69b5',lo:'#262f62',tuft:null,open:'#161b35',line:'#262d52',
    n:['','#74b9ff','#7fdc8a','#ff8a80','#d7a6ff','#ffc06b','#5fe0ee','#f0f0f0','#a8a8a8'],flag:'#ff5a4f',ink:'#e9ecff',mine:'#0a0c1a',chk:'#323d78'}
};
const SQ3=Math.sqrt(3),HEXH=2/SQ3;

function View(cv){
  const ctx=cv.getContext('2d');
  const V={g:null,G:null,s:32,ox:0,oy:0,vw:0,vh:0,dpr:1,marks:{},openAt:null,boomAt:null,raf:0,minS:10,maxS:72,
    pulse:false,dim:false};
  const now=()=>performance.now();
  /* ---------- geometry (in cell units) ---------- */
  function dims(){const g=V.g;return g.kind==='hex'?[g.W+.5,(g.H-1)*.75*HEXH+HEXH]:[g.W,g.H]}
  function center(i){const g=V.g,x=i%g.W,y=(i/g.W)|0;
    return g.kind==='hex'?[x+(y&1?1:.5),y*.75*HEXH+HEXH/2]:[x+.5,y+.5]}
  V.set=(G)=>{V.G=G;V.g=G.g;V.openAt=new Float64Array(G.g.n);V.boomAt=new Float64Array(G.g.n);V.marks={};sprites.clear()};
  V.resize=()=>{
    const r=cv.getBoundingClientRect();V.dpr=Math.min(3,window.devicePixelRatio||1);
    V.vw=r.width;V.vh=r.height;cv.width=Math.round(r.width*V.dpr);cv.height=Math.round(r.height*V.dpr);sprites.clear();
  };
  V.fitScale=()=>{const[bw,bh]=dims();return Math.min((V.vw-16)/bw,(V.vh-16)/bh)};
  V.home=(s,focus)=>{
    const fit=V.fitScale();V.minS=Math.max(8,Math.min(fit,24));
    V.s=s?Math.max(V.minS,Math.min(V.maxS,s)):(fit>=26?Math.min(fit,60):Math.max(fit,32));
    const[bw,bh]=dims();
    V.ox=(V.vw-bw*V.s)/2;V.oy=(V.vh-bh*V.s)/2;
    if(focus!=null)V.focus(focus,true);
    clamp();
  };
  function clamp(){
    if(!V.g)return;const[bw,bh]=dims(),W=bw*V.s,H=bh*V.s,m=10;
    if(V.g.kind==='wrap'){ // endless: keep the numbers small
      V.ox=((V.ox%W)+W)%W;if(V.ox>V.vw/2)V.ox-=W;V.oy=((V.oy%H)+H)%H;if(V.oy>V.vh/2)V.oy-=H;
      if(W<=V.vw-2*m)V.ox=(V.vw-W)/2;if(H<=V.vh-2*m)V.oy=(V.vh-H)/2;return}
    V.ox=W<=V.vw-2*m?(V.vw-W)/2:Math.min(m,Math.max(V.vw-W-m,V.ox));
    V.oy=H<=V.vh-2*m?(V.vh-H)/2:Math.min(m,Math.max(V.vh-H-m,V.oy));
  }
  V.pan=(dx,dy)=>{V.ox+=dx;V.oy+=dy;clamp();V.draw()};
  V.zoom=(f,cx=V.vw/2,cy=V.vh/2)=>{
    const s2=Math.max(V.minS,Math.min(V.maxS,V.s*f));if(s2===V.s)return false;
    V.ox=cx-(cx-V.ox)*s2/V.s;V.oy=cy-(cy-V.oy)*s2/V.s;V.s=s2;clamp();sprites.clear();V.draw();return true;
  };
  V.canZoom=()=>V.maxS>V.minS+1;
  /* make sure these cells are on screen (for hints) */
  V.focus=(cells,quiet)=>{
    if(!cells||!cells.length||!V.g)return;
    if(V.g.kind==='wrap'){const[bw,bh]=dims();const[u,v]=center(cells[0]);const W=bw*V.s,H=bh*V.s;
      let x=V.ox+u*V.s,y=V.oy+v*V.s;if(x>=20&&x<=V.vw-20&&y>=20&&y<=V.vh-20)return;
      V.ox+=V.vw/2-x;V.oy+=V.vh/2-y;clamp();if(!quiet)V.draw();return}
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const i of cells){const[u,v]=center(i);x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v)}
    const s=V.s,pad=s*1.2;
    let dx=0,dy=0;
    if(V.ox+x0*s<pad)dx=pad-(V.ox+x0*s);else if(V.ox+x1*s>V.vw-pad)dx=V.vw-pad-(V.ox+x1*s);
    if(V.oy+y0*s<pad)dy=pad-(V.oy+y0*s);else if(V.oy+y1*s>V.vh-pad)dy=V.vh-pad-(V.oy+y1*s);
    if(dx||dy){V.ox+=dx;V.oy+=dy;clamp();if(!quiet)V.draw()}
  };
  /* screen point -> cell (or -1) */
  V.hit=(px,py)=>{
    const g=V.g;if(!g)return-1;const[bw,bh]=dims();let u=(px-V.ox)/V.s,v=(py-V.oy)/V.s;
    if(g.kind==='wrap'){u=((u%bw)+bw)%bw;v=((v%bh)+bh)%bh}
    if(g.kind!=='hex'){const x=Math.floor(u),y=Math.floor(v);return x<0||y<0||x>=g.W||y>=g.H?-1:y*g.W+x}
    const ry=Math.floor(v/(.75*HEXH));let best=-1,bd=1e9;
    for(let y=ry-1;y<=ry+1;y++){if(y<0||y>=g.H)continue;const cx0=u-(y&1?1:.5);for(let x=Math.round(cx0)-1;x<=Math.round(cx0)+1;x++){if(x<0||x>=g.W)continue;
      const[cx,cy]=center(y*g.W+x),d=(cx-u)**2+(cy-v)**2;if(d<bd){bd=d;best=y*g.W+x}}}
    return bd<=.36?best:-1;
  };
  V.screenOf=i=>{const[u,v]=center(i);return[V.ox+u*V.s,V.oy+v*V.s]};

  /* ---------- tile pictures, drawn once per size ---------- */
  const sprites=new Map();
  function hexPath(c,cx,cy,r){c.beginPath();for(let k=0;k<6;k++){const a=Math.PI/180*(60*k-90);const x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);k?c.lineTo(x,y):c.moveTo(x,y)}c.closePath()}
  function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
  function sprite(kind,variant){
    const T=THEMES[OPT.theme]||THEMES.meadow,key=kind+'|'+variant+'|'+OPT.theme;let sp=sprites.get(key);if(sp)return sp;
    const s=V.s,d=V.dpr,hex=kind==='hex',w=s,h=hex?s*HEXH:s;
    const c=document.createElement('canvas');c.width=Math.ceil(w*d);c.height=Math.ceil(h*d);const x=c.getContext('2d');x.scale(d,d);
    const base=variant>=3?T.chk:T.tile,gap=Math.max(1,s*.05);
    const gr=x.createLinearGradient(0,0,0,h);gr.addColorStop(0,T.hi);gr.addColorStop(.55,base);gr.addColorStop(1,base);
    if(hex){
      hexPath(x,w/2,h/2,h/2-gap*.6);x.fillStyle=T.lo;x.fill();
      x.save();x.translate(0,-s*.06);hexPath(x,w/2,h/2,h/2-gap*.6-s*.03);x.fillStyle=gr;x.fill();x.restore();
    }else{
      rr(x,gap,gap,w-2*gap,h-2*gap,s*.16);x.fillStyle=T.lo;x.fill();
      rr(x,gap,gap,w-2*gap,h-2*gap-s*.09,s*.16);x.fillStyle=gr;x.fill();
    }
    if(T.tuft&&s>=16){ // a few blades of grass / ripples of sand
      x.strokeStyle=T.tuft;x.lineWidth=Math.max(1,s*.045);x.lineCap='round';
      const R=MF.rng(variant+'t');const k=2+(variant%3);
      for(let j=0;j<k;j++){const px=w*(.25+R()*.5),py=h*(.3+R()*.4),l=s*(.08+R()*.06);
        x.beginPath();x.moveTo(px,py);x.lineTo(px-l*.4,py-l);x.moveTo(px,py);x.lineTo(px+l*.35,py-l*.9);x.stroke()}
    }
    sp={c,w,h};sprites.set(key,sp);return sp;
  }

  /* ---------- drawing ---------- */
  function drawFlag(x,y,s,T,cross){
    const cx=x+s*.5,cy=y+s*.5;
    ctx.strokeStyle=T.ink==='#e9ecff'?'#e9ecff':'#3a2f22';ctx.lineWidth=Math.max(1.5,s*.07);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(cx-s*.13,cy-s*.27);ctx.lineTo(cx-s*.13,cy+s*.25);ctx.stroke();
    ctx.fillStyle=T.flag;ctx.beginPath();ctx.moveTo(cx-s*.11,cy-s*.28);ctx.lineTo(cx+s*.27,cy-s*.12);ctx.lineTo(cx-s*.11,cy+s*.04);ctx.closePath();ctx.fill();
    ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(cx-s*.1,cy+s*.26,s*.17,s*.05,0,0,7);ctx.fill();
    if(cross){ctx.strokeStyle='#d32f2f';ctx.lineWidth=Math.max(2,s*.08);ctx.beginPath();ctx.moveTo(x+s*.18,y+s*.18);ctx.lineTo(x+s*.82,y+s*.82);ctx.moveTo(x+s*.82,y+s*.18);ctx.lineTo(x+s*.18,y+s*.82);ctx.stroke()}
  }
  function drawMine(x,y,s,T,k){
    const cx=x+s*.5,cy=y+s*.5,r=s*.2*k;ctx.strokeStyle=T.mine;ctx.lineWidth=Math.max(1.5,s*.07);ctx.lineCap='round';
    ctx.beginPath();for(let a=0;a<8;a++){const t=a*Math.PI/4;ctx.moveTo(cx+Math.cos(t)*r*.8,cy+Math.sin(t)*r*.8);ctx.lineTo(cx+Math.cos(t)*r*1.45,cy+Math.sin(t)*r*1.45)}ctx.stroke();
    ctx.fillStyle=T.mine;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.arc(cx-r*.35,cy-r*.35,r*.25,0,7);ctx.fill();
  }
  function cellShape(i,x,y,s){ // path of the whole cell
    if(V.g.kind==='hex')hexPath(ctx,x+s/2,y+s*HEXH/2,s*HEXH/2);else{ctx.beginPath();ctx.rect(x,y,s,s)}
  }
  function drawCell(i,x,y,t){
    const G=V.G,T=THEMES[OPT.theme]||THEMES.meadow,s=V.s,st=G.st[i],hex=V.g.kind==='hex';
    const hh=hex?s*HEXH:s,cy=y+(hh-s)/2; // top of the square box that holds the symbol
    const lost=G.status==='lost',isMine=G.mine&&G.mine[i];
    const var_=V.g.kind==='knight'?(((i%V.g.W)+((i/V.g.W)|0))&1?3:0)+(i*7%3):(i*7+((i/V.g.W)|0))%3;
    if(st===1||(lost&&isMine&&st!==2)){
      cellShape(i,x,y,s);ctx.fillStyle=(lost&&i===G.lostAt)?'#e5533d':T.open;ctx.fill();
      ctx.strokeStyle=T.line;ctx.lineWidth=1;ctx.stroke();
      const p=st===1?Math.min(1,Math.max(0,(t-V.openAt[i])/160)):1;
      if(st===1){const n=G.num[i];if(n&&p>0){ctx.globalAlpha=p;ctx.fillStyle=OPT.nums==='bold'?T.ink:T.n[n];ctx.font=`700 ${Math.round(s*.62)}px Outfit, system-ui, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n,x+s/2,cy+s*.54);ctx.globalAlpha=1}}
      else{const q=Math.min(1,Math.max(0,(t-V.boomAt[i])/180));if(q>0)drawMine(x,cy,s,T,.6+.4*q+(q<1?.25*Math.sin(q*Math.PI):0))}
      if(p<1){const sp=sprite(V.g.kind,var_);ctx.globalAlpha=1-p;const k=1+.25*p;ctx.drawImage(sp.c,x+s/2-sp.w*k/2,y+hh/2-sp.h*k/2-p*s*.15,sp.w*k,sp.h*k);ctx.globalAlpha=1}
      return;
    }
    const sp=sprite(V.g.kind,var_);ctx.drawImage(sp.c,x,y,sp.w,sp.h);
    if(st===2)drawFlag(x,cy-s*.04,s,T,lost&&G.mine&&!isMine);
  }
  function ring(i,x,y,col,w,fill){
    const s=V.s;
    if(V.g.kind==='hex')hexPath(ctx,x+s/2,y+s*HEXH/2,s*HEXH/2-2);else{ctx.beginPath();rr(ctx,x+2,y+2,s-4,s-4,s*.14)}
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();
  }
  V.draw=()=>{
    if(!V.g||!V.vw)return;
    const t=now(),d=V.dpr,s=V.s,g=V.g;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,V.vw,V.vh);
    const[bw,bh]=dims(),W=bw*s,H=bh*s,hex=g.kind==='hex',cw=s,ch=hex?s*HEXH:s;
    // which copies of the board to draw (only wraparound repeats)
    const copies=[];
    if(g.kind==='wrap'){for(let ky=Math.floor(-V.oy/H)-1;ky<=Math.ceil((V.vh-V.oy)/H);ky++)for(let kx=Math.floor(-V.ox/W)-1;kx<=Math.ceil((V.vw-V.ox)/W);kx++)copies.push([kx,ky])}
    else copies.push([0,0]);
    const M=V.marks,pul=.55+.45*Math.sin(t/230);let anim=false;
    for(const[kx,ky]of copies){
      const bx=V.ox+kx*W,by=V.oy+ky*H,main=!kx&&!ky;
      if(bx>V.vw||by>V.vh||bx+W<0||by+H<0)continue;
      ctx.globalAlpha=1;
      for(let i=0;i<g.n;i++){
        const[u,v]=center(i),x=bx+u*s-cw/2,y=by+v*s-ch/2;
        if(x>V.vw||y>V.vh||x+cw<0||y+ch<0)continue;
        drawCell(i,x,y,t);
        if(V.openAt[i]>t-200)anim=true;if(V.boomAt[i]>t-200&&V.boomAt[i])anim=true;
      }
      if(!main){ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(bx,by,W,H)}
      else if(g.kind==='wrap'){ctx.strokeStyle='rgba(255,255,255,.55)';ctx.setLineDash([6,5]);ctx.lineWidth=2;ctx.strokeRect(bx-1,by-1,W+2,H+2);ctx.setLineDash([])}
      // highlights
      const hl=(list,col,w,fill)=>{if(list)for(const i of list){const[u,v]=center(i);ring(i,bx+u*s-cw/2,by+v*s-ch/2,col,w,fill)}};
      hl(M.peek,'rgba(255,214,64,.95)',3,'rgba(255,226,120,.5)');
      hl(M.also,'rgba(255,152,0,.95)',3);
      hl(M.from,`rgba(242,204,91,${.6+.4*pul})`,3.5);
      hl(M.safe,`rgba(225,255,232,${.75+.25*pul})`,4,`rgba(40,190,80,${.35+.3*pul})`);
      hl(M.mines,`rgba(229,57,53,${.7+.3*pul})`,3.5,`rgba(229,57,53,${.18+.22*pul})`);
      hl(M.center,'#fff',3);
    }
    if(anim||M.safe&&M.safe.length||M.mines&&M.mines.length||M.from&&M.from.length){if(!V.raf)V.raf=requestAnimationFrame(()=>{V.raf=0;V.draw()})}
  };
  V.mark=(m)=>{V.marks=m||{};V.draw()};
  return V;
}

/* small static picture of a field, for the home screen, style picker and rules */
function drawMini(cv,kind,theme,opts={}){
  const r=cv.getBoundingClientRect(),d=Math.min(3,window.devicePixelRatio||1);cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);
  const save=OPT.theme;OPT.theme=theme||OPT.theme;
  const W=opts.W||8,H=opts.H||3,v=View(cv);
  const g=MF.grid(kind,W,H),mine=new Uint8Array(g.n);(opts.mines||[]).forEach(i=>mine[i]=1);
  const G={g,st:new Uint8Array(g.n),mine,num:MF.numbers(g,mine),status:'play'};
  (opts.open||[]).forEach(i=>G.st[i]=1);(opts.flags||[]).forEach(i=>G.st[i]=2);
  v.set(G);v.resize();v.maxS=opts.maxS||200;v.home(Math.min(v.fitScale(),opts.s||99));v.openAt.fill(-1e9);
  if(opts.marks)v.marks=opts.marks;v.draw();cancelAnimationFrame(v.raf);v.raf=0;
  OPT.theme=save;return v;
}
