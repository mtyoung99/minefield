/* Draws the app icons (web app, Android launcher, game cards and shortcuts) with the game's own renderer.
   Run: node tools/icons.js   (needs Playwright) */
const {chromium}=require(process.env.PW||'playwright');
const path=require('path'),fs=require('fs');
const root=path.join(__dirname,'..'),res=path.join(root,'android/app/src/main/res');
const ART={
  app:{kind:'classic',W:3,H:3,mines:[0,5],open:[3,4,6,7,8],flags:[0]},
  classic:{kind:'classic',W:3,H:3,mines:[0,5],open:[3,4,6,7,8],flags:[0]},
  hex:{kind:'hex',W:3,H:3,mines:[1,6],open:[3,4,5,7,8],flags:[1]},
  wrap:{kind:'wrap',W:3,H:3,mines:[0,8],open:[3,4,5],flags:[0]},
  knight:{kind:'knight',W:3,H:3,mines:[7],open:[0,1,3,4],flags:[7],marks:{peek:[5,7],center:[0]}},
  daily:{daily:true}
};
(async()=>{
  const b=await chromium.launch();const pg=await b.newPage({deviceScaleFactor:1});
  await pg.setContent('<html><body style="margin:0;background:transparent"></body></html>');
  for(const f of['board.js','settings.js','draw.js'])await pg.addScriptTag({path:path.join(root,'js',f)});
  await pg.addStyleTag({content:"@font-face{font-family:'Outfit';font-weight:700;src:url(data:font/woff2;base64,"+fs.readFileSync(path.join(root,'fonts/outfit-700.woff2')).toString('base64')+") format('woff2')}"});
  await pg.evaluate(()=>document.fonts.load('700 40px Outfit'));
  async function shot(name,size,file,{bg=true,pad=.12,round=0}={}){
    const a=ART[name];
    await pg.setViewportSize({width:size,height:size});
    const png=await pg.evaluate(({a,size,bg,pad,round})=>{
      document.body.innerHTML='';const wrap=document.createElement('div');wrap.style.cssText=`width:${size}px;height:${size}px;position:relative;overflow:hidden;border-radius:${round}px;`+(bg?'background:radial-gradient(120% 100% at 50% 30%,#3f8a4b,#1c4626)':'');
      document.body.appendChild(wrap);
      const inner=size*(1-2*pad);
      if(a.daily){
        const c=document.createElement('canvas');c.width=c.height=size;c.style.cssText='position:absolute;left:0;top:0';wrap.appendChild(c);const x=c.getContext('2d');
        const o=size*pad,w=inner,r=w*.14;
        x.fillStyle='rgba(0,0,0,.25)';x.beginPath();x.roundRect(o,o+w*.06,w,w*.94,r);x.fill();
        x.fillStyle='#fffaf0';x.beginPath();x.roundRect(o,o+w*.04,w,w*.92,r);x.fill();
        x.fillStyle='#e0552f';x.beginPath();x.roundRect(o,o+w*.04,w,w*.26,[r,r,0,0]);x.fill();
        x.fillStyle='#fffaf0';[.3,.7].forEach(k=>{x.beginPath();x.roundRect(o+w*k-w*.05,o-w*.02,w*.1,w*.16,w*.05);x.fill()});
        const cell=w*.2,gx=o+w*.5-cell*1.5,gy=o+w*.38;
        const st=[[1,0],[0,0],[0,2],[0,1],[1,1],[1,0],[1,0],[1,0],[1,0]];
        for(let i=0;i<9;i++){const cx=gx+(i%3)*cell,cy=gy+((i/3)|0)*cell;
          if(st[i][0]===1){x.fillStyle='#ead9b6';x.fillRect(cx,cy,cell,cell);x.strokeStyle='#d6c29b';x.lineWidth=Math.max(1,w*.006);x.strokeRect(cx,cy,cell,cell)}
          else{x.fillStyle='#3f7a2d';x.beginPath();x.roundRect(cx+cell*.06,cy+cell*.06,cell*.88,cell*.88,cell*.16);x.fill();x.fillStyle='#7cc055';x.beginPath();x.roundRect(cx+cell*.06,cy+cell*.06,cell*.88,cell*.8,cell*.16);x.fill()}
          if(st[i][1]===2){x.fillStyle='#e53935';x.beginPath();x.moveTo(cx+cell*.4,cy+cell*.22);x.lineTo(cx+cell*.78,cy+cell*.38);x.lineTo(cx+cell*.4,cy+cell*.54);x.fill();x.strokeStyle='#3a2f22';x.lineWidth=cell*.07;x.beginPath();x.moveTo(cx+cell*.38,cy+cell*.22);x.lineTo(cx+cell*.38,cy+cell*.8);x.stroke()}
        }
        x.fillStyle='#1f5fbf';x.font=`700 ${cell*.62}px Outfit`;x.textAlign='center';x.textBaseline='middle';
        [[4,'1'],[5,'1'],[6,'1'],[7,'1'],[8,'1'],[0,'1']].forEach(([i,n])=>{if(st[i][0]===1)x.fillText(n,gx+(i%3)*cell+cell/2,gy+((i/3)|0)*cell+cell*.54)});
      }else{
        const c=document.createElement('canvas');c.style.cssText=`position:absolute;left:${size*pad}px;top:${size*pad}px;width:${inner}px;height:${inner}px`;wrap.appendChild(c);
        window.devicePixelRatio=1;
        const v=drawMini(c,a.kind,'meadow',{W:a.W,H:a.H,mines:a.mines,open:a.open,flags:a.flags,marks:a.marks,s:999});
      }
      return true;
    },{a,size,bg,pad,round});
    fs.mkdirSync(path.dirname(file),{recursive:true});
    await pg.screenshot({path:file,omitBackground:!bg||!!round,clip:{x:0,y:0,width:size,height:size}});
  }
  await shot('app',512,path.join(root,'icon-512.png'),{pad:.1});
  await shot('app',192,path.join(root,'icon-192.png'),{pad:.1});
  await shot('app',180,path.join(root,'apple-touch-icon.png'),{pad:.1});
  await shot('app',512,path.join(root,'icon-maskable-512.png'),{pad:.2});
  await shot('app',432,path.join(res,'drawable-nodpi/ic_fg.png'),{bg:false,pad:.2});
  for(const[d,s]of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192}))await shot('app',s,path.join(res,`mipmap-${d}/ic_launcher.png`),{pad:.14,round:s/2});
  for(const g of['daily','classic','hex','wrap','knight']){
    await shot(g,128,path.join(root,`icons/${g}.png`),{pad:.1});
    await shot(g,192,path.join(res,`drawable-nodpi/sc_${g}.png`),{pad:.16,round:96});
  }
  await b.close();console.log('icons done');
})();
