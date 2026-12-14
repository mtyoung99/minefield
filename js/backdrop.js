/* Backgrounds shared by all of Matthew's games, the same set as Solitaire's tables:
   seven plain tables (Jade, Teal, Navy, Burgundy, Walnut, Slate, Midnight) and five moving liquids
   (Flow, bold marbled ink; Lagoon, Deep sea, Dusk and Smoke, calm single-colour swirls).
   The app's own background stays the default ('' = Original); a chosen one sits behind the screens.
   Liquid: a small picture of a warped colour field is redrawn about 30 times a second and stretched
   smoothly (blurred) to fill the screen, which keeps it light on the phone.
   Same file in every app: copy it, don't edit one copy alone. */
const BACKDROP=(()=>{
  /* key: [name, centre (day), centre (night), edge (day), edge (night)] */
  const TABLES={jade:['Jade','#1d6a4b','#0f3527','#145238','#09241a'],teal:['Teal','#17656c','#0b3337','#0f4c52','#062124'],navy:['Navy','#24467a','#111f3a','#183257','#0a1428'],burgundy:['Burgundy','#7a2635','#3d1219','#5c1a26','#250a0f'],walnut:['Walnut','#6a4429','#2f1d10','#4f311c','#1d1209'],slate:['Slate','#3d4b54','#1d252a','#2b363d','#12181c'],midnight:['Midnight','#1c2233','#0e121c','#121726','#07090f'],flow:['Flow','#173f5c','#0c2234','#0f2e47','#06141f'],lagoon:['Lagoon','#1d6a52','#114234','#123f33','#08231c'],deepsea:['Deep sea','#21467a','#132849','#14294a','#0a1426'],dusk:['Dusk','#5f2f4e','#34192d','#3a1d33','#1d0e1a'],smoke:['Smoke','#3f4a52','#21292f','#2a3238','#13181c']};
  /* liquids: [day colours, night colours, speed, swirl size (smaller = bigger swirls)] */
  const KINDS={
    flow:[['#0b2337','#114e68','#18807d','#2a9f98','#2f45a0','#68379a','#185c99','#0b2337'],['#040e17','#0a2c3c','#0f514c','#18706c','#1f2a68','#42225a','#0f3b61','#040e17'],1,3.2],
    lagoon:[['#123f33','#175443','#1d6a52','#23795d','#1a5c49','#123f33'],['#08231c','#0c3127','#114234','#164e3d','#0f382c','#08231c'],.45,2.4],
    deepsea:[['#14294a','#1a3760','#21467a','#2a5389','#1c3a68','#14294a'],['#0a1426','#0e1d36','#132849','#183257','#10213e','#0a1426'],.45,2.4],
    dusk:[['#3a1d33','#4c2541','#5f2f4e','#6f3a56','#512843','#3a1d33'],['#1d0e1a','#281323','#34192d','#3f1f35','#2b1526','#1d0e1a'],.45,2.4],
    smoke:[['#2a3238','#343e45','#3f4a52','#4b575f','#38424a','#2a3238'],['#13181c','#1a2025','#21292f','#29323a','#1d2429','#13181c'],.4,2.2]};
  const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const lut=stops=>{const c=stops.map(hex),n=c.length-1,o=new Uint8ClampedArray(256*3);
    for(let i=0;i<256;i++){const f=i/255*n,k=Math.min(n-1,f|0),u=f-k,s=u*u*(3-2*u);for(let j=0;j<3;j++)o[i*3+j]=c[k][j]+(c[k+1][j]-c[k][j])*s}return o};
  const L={};for(const k in KINDS)L[k]=[lut(KINDS[k][0]),lut(KINDS[k][1])];
  const felt=(t,n)=>`radial-gradient(120% 80% at 50% 35%,${n?t[2]:t[1]},${n?t[4]:t[3]})`;
  let box=null,cv=null,ctx=null,img=null,W=0,H=0,raf=0,t=Math.random()*200,last=0,on=false,moving=true,held=false,pal=L.flow[0],speed=1,zoom=3.2,cur='';
  function mount(){
    if(box)return;
    const st=document.createElement('style');
    st.textContent='#bdx{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}#bdx[hidden]{display:none}#bdx canvas{position:absolute;inset:-24px;width:calc(100% + 48px);height:calc(100% + 48px);filter:blur(10px)}#bdx canvas[hidden]{display:none}';
    document.head.appendChild(st);
    box=document.createElement('div');box.id='bdx';box.hidden=true;box.setAttribute('aria-hidden','true');
    cv=document.createElement('canvas');box.appendChild(cv);ctx=cv.getContext('2d');
    document.body.insertBefore(box,document.body.firstChild);
  }
  function size(){
    const w=48,h=Math.max(48,Math.round(w*innerHeight/Math.max(1,innerWidth)));
    if(w===W&&h===H)return;W=w;H=h;cv.width=W;cv.height=H;img=ctx.createImageData(W,H);
  }
  function draw(){
    const d=img.data,sx=zoom/W,sy=zoom/W,S=Math.sin,C=Math.cos,a=t*.21,b=t*.17,c=t*.13;
    let p=0;
    for(let j=0;j<H;j++){const y=j*sy;
      for(let i=0;i<W;i++){const x=i*sx;
        // two rounds of warping bend the stripes into swirls that slowly fold over each other
        const qx=S(x*1.3+S(y*1.7+a)*1.2-b)+C(y*.9-c),qy=C(y*1.1+S(x*1.5-b)*1.2+a)+S(x*.8+c);
        const rx=x+qx*.95,ry=y+qy*.95;
        const v=S(rx*1.6+C(ry*1.9+b)*1.1+a*.7)*.5+S(ry*1.2-rx*.6-c)*.5;
        let k=((v*.5+.5)*255)|0;k=k<0?0:k>255?255:k;k*=3;
        d[p]=pal[k];d[p+1]=pal[k+1];d[p+2]=pal[k+2];d[p+3]=255;p+=4;
      }
    }
    ctx.putImageData(img,0,0);
  }
  const live=()=>on&&moving&&!held&&!document.hidden;
  function loop(now){
    raf=0;if(!on)return;
    if(now-last>=32){t+=Math.min(now-last,100)/1250*speed;last=now;draw()}
    if(live())raf=requestAnimationFrame(loop);
  }
  function kick(){if(live()&&!raf){last=performance.now();raf=requestAnimationFrame(loop)}}
  addEventListener('resize',()=>{if(on){size();draw()}});
  document.addEventListener('visibilitychange',kick);
  const api={
    tables:TABLES,
    liquid:k=>!!KINDS[k],
    /* key: a table, or '' (or unknown) for the app's own background; move: liquids move; night: darker colours.
       Sets html[data-bdx] so each app can make its own screens see-through. Returns the edge colour
       (for the phone's status and navigation bars), or '' when the app's own background is showing. */
    set(key,move,night){
      mount();const tb=TABLES[key],root=document.documentElement;cur=tb?key:'';
      if(!tb){on=false;if(raf)cancelAnimationFrame(raf);raf=0;box.hidden=true;delete root.dataset.bdx;return''}
      root.dataset.bdx=key;box.hidden=false;
      const liq=!!KINDS[key];cv.hidden=!liq;box.style.background=felt(tb,night);
      const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
      on=liq;moving=move!==false&&!reduce;
      if(!on){if(raf)cancelAnimationFrame(raf);raf=0}
      else{pal=L[key][night?1:0];speed=KINDS[key][2];zoom=KINDS[key][3];size();draw();kick()}
      return night?tb[4]:tb[3];
    },
    get current(){return cur},
    /* hold(true) keeps the liquid still for a while (e.g. during fast play); hold(false) lets it move again */
    hold(v){held=!!v;if(held){if(raf)cancelAnimationFrame(raf);raf=0}else kick()},
    /* CSS background for a little preview swatch in the Style screen */
    preview(key,night){
      const tb=TABLES[key];if(!tb)return'';if(!KINDS[key])return felt(tb,night);
      const c=document.createElement('canvas');c.width=24;c.height=16;const x=c.getContext('2d'),im=x.createImageData(24,16),P=L[key][night?1:0],Z=KINDS[key][3]/3.2,d=im.data,S=Math.sin,C=Math.cos;
      let p=0;for(let j=0;j<16;j++)for(let i=0;i<24;i++){const X=i*.12*Z,Y=j*.12*Z,qx=S(X*1.3+S(Y*1.7)*1.2)+C(Y*.9),qy=C(Y*1.1+S(X*1.5)*1.2)+S(X*.8),rx=X+qx*.95,ry=Y+qy*.95,v=S(rx*1.6+C(ry*1.9)*1.1)*.5+S(ry*1.2-rx*.6)*.5;
        let k=((v*.5+.5)*255)|0;k=Math.max(0,Math.min(255,k))*3;d[p]=P[k];d[p+1]=P[k+1];d[p+2]=P[k+2];d[p+3]=255;p+=4}
      x.putImageData(im,0,0);return`url(${c.toDataURL()}) center/cover`;
    },
    /* r,g,b of a #rrggbb colour, for the Android bar bridges */
    rgb:hex,
    /* In the Android app, colour the strips behind the status and navigation bars (bridge window.AppBars) */
    bars(c){try{if(window.AppBars&&/^#[0-9a-f]{6}$/i.test(c)){const[r,g,b]=hex(c);window.AppBars.setBackground(r,g,b)}}catch(e){}},
    /* The Background picker, the same in every app: Original (the app's own) and the seven plain tables
       in rows of four, the five liquids in one row, then a Moving switch when a liquid is chosen.
       o = {value, move, night, orig:{name, bg (CSS background)} or null where a table is the app's own background, accent (CSS colour), swClass, rowClass (optional: the app's own switch and row classes),
            onChange(value, move)} */
    picker(el,o){
      mount();
      if(!document.getElementById('bdxCss')){const st=document.createElement('style');st.id='bdxCss';
        st.textContent='.bdxg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 6px}.bdxg.l5{grid-template-columns:repeat(5,minmax(0,1fr));margin-top:10px}'+
        '.bdxg button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:12.5px;font-weight:600;line-height:1.1;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}'+
        '.bdxg i{display:block;width:100%;height:42px;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(128,128,128,.35)}'+
        '.bdxg button[aria-pressed=true] i{box-shadow:0 0 0 3px var(--bdx-acc,currentColor)}.bdxm{margin-top:6px}'+
        '.bdxrow{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:44px;font-size:15px}'+
        '.bdxsw{flex:none;width:50px;height:30px;border-radius:15px;background:rgba(128,128,128,.45);position:relative;border:0;padding:0;cursor:pointer}'+
        '.bdxsw::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .15s}'+
        '.bdxsw[aria-checked=true]{background:var(--bdx-acc,#2f8a5f)}.bdxsw[aria-checked=true]::after{transform:translateX(20px)}';
        document.head.appendChild(st)}
      el.style.setProperty('--bdx-acc',o.accent||'currentColor');
      const keys=Object.keys(TABLES),plain=keys.filter(k=>!KINDS[k]),liq=keys.filter(k=>KINDS[k]);
      const val=TABLES[o.value]?o.value:o.orig?'':'jade';
      const btn=(k,name,bg)=>`<button type="button" data-bdx="${k}" aria-pressed="${val===k}"><i style="background:${bg}"></i>${name}</button>`;
      el.innerHTML=`<div class="bdxg">${o.orig?btn('',o.orig.name,o.orig.bg):''}${plain.map(k=>btn(k,TABLES[k][0],api.preview(k,o.night))).join('')}</div>`+
        `<div class="bdxg l5">${liq.map(k=>btn(k,TABLES[k][0],api.preview(k,o.night))).join('')}</div>`+
        (KINDS[val]?`<div class="${o.rowClass||'bdxrow'} bdxm">Moving liquid<button type="button" class="${o.swClass||'bdxsw'}" role="switch" aria-checked="${o.move!==false}" aria-label="Moving liquid background" data-bdxmove></button></div>`:'');
      el.onclick=e=>{const b=e.target.closest('button');if(!b)return;
        if(b.hasAttribute('data-bdxmove'))o.onChange(val,o.move===false);
        else if(b.dataset.bdx!=null)o.onChange(b.dataset.bdx,o.move!==false)};
    }
  };
  return api;
})();
