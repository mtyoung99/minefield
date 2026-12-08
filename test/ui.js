/* Drives the app in a phone-sized headless browser: plays every variety by following the hints,
   runs each practice field, and takes screenshots. Serve the folder on :8766 first.
   node test/ui.js [width] [height] [textScale]   (needs Playwright) */
const {chromium}=require(process.env.PW||'playwright');
const W=+(process.argv[2]||360),H=+(process.argv[3]||740),TS=+(process.argv[4]||100),OUT=process.env.OUT||'/tmp/shots';
require('fs').mkdirSync(OUT,{recursive:true});
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const pg=await ctx.newPage();const errs=[];
  pg.on('pageerror',e=>errs.push('pageerror: '+e.message));pg.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
  await pg.goto('http://localhost:8766/index.html');
  if(TS!==100)await pg.addStyleTag({content:`html{-webkit-text-size-adjust:${TS}%;text-size-adjust:${TS}%}`});
  await pg.waitForTimeout(500);
  const shot=async n=>{await pg.screenshot({path:`${OUT}/${W}x${H}-${TS}-${n}.png`})};
  await shot('home');
  const tapCell=async i=>{await pg.waitForTimeout(120);const[x,y]=await pg.evaluate(i=>__mf.vw.screenOf(i),i);const r=await pg.$eval('#cv',e=>{const b=e.getBoundingClientRect();return[b.x,b.y]});await pg.touchscreen.tap(r[0]+x,r[1]+y)};
  const visible=async i=>pg.evaluate(i=>{__mf.vw.focus([i]);const[x,y]=__mf.vw.screenOf(i);return x>0&&y>0&&x<__mf.vw.vw&&y<__mf.vw.vh},i);
  // play by hints: digs by tapping, flags by switching to Flag mode
  async function solve(label,maxSteps=400){
    for(let k=0;k<maxSteps;k++){
      const st=await pg.evaluate(()=>{const G=__mf.G;if(G.status==='won'||G.status==='lost')return{done:G.status};const s=__mf.COACH.next(G,-1);return{rule:s.rule,safe:s.safe,mines:s.mines,target:s.target,chord:s.chord,from:s.from}});
      if(st.done)return st.done;
      if(st.rule==='guess'){await visible(st.target);await pg.click('#mDig');await tapCell(st.target);continue}
      const todo=[];for(const m of st.mines)if(await pg.evaluate(m=>__mf.G.st[m],m)!==2)todo.push(m);
      if(todo.length){await pg.click('#mFlag');for(const m of todo){await visible(m);await tapCell(m)}await pg.click('#mDig');if(!st.safe.length)continue}
      for(const s of st.safe.slice(0,6)){await visible(s);const o=await pg.evaluate(s=>__mf.G.st[s],s);if(o===2){await pg.click('#mFlag');await tapCell(s);await pg.click('#mDig')}if(await pg.evaluate(s=>__mf.G.st[s],s)===0)await tapCell(s)}
    }
    console.log('STUCK',JSON.stringify(await pg.evaluate(()=>{const G=__mf.G,s=__mf.COACH.next(G,-1);return{rule:s.rule,safe:s.safe,mines:s.mines,st:s.safe.map(x=>G.st[x]),scr:s.safe.map(x=>__mf.vw.screenOf(x)),hit:s.safe.map(x=>{const[a,b]=__mf.vw.screenOf(x);return __mf.vw.hit(a,b)}),view:[__mf.vw.vw,__mf.vw.vh,__mf.vw.ox,__mf.vw.oy,__mf.vw.s]}})));
    return 'stuck';
  }
  const res={};
  const home=async()=>{if(await pg.isVisible('#endHome'))await pg.click('#endHome');else{await pg.evaluate(()=>{document.querySelectorAll('.modal').forEach(m=>m.hidden=true)});await pg.click('#gHome')}await pg.waitForTimeout(200)};
  for(const v of (process.env.GAMES==null?'classic,hex,wrap,knight':process.env.GAMES).split(',').filter(Boolean)){
    for(const size of (process.env.SIZES||'easy,medium').split(',')){
      await pg.click(`.gcard[data-v=${v}]`);await pg.waitForTimeout(150);
      await pg.click(`#suSize button[data-k=${size}]`);
      if(size==='easy')await shot(v+'-setup');
      if(size==='hard'){await pg.evaluate(()=>{PLAY.zoom={}});}
      await pg.click('#suStart');await pg.waitForTimeout(300);
      const s0=await pg.evaluate(()=>{const v=__mf.vw;return v.hit(v.vw/2,v.vh/2)});
      await tapCell(s0<0?0:s0);await pg.waitForTimeout(700);
      if(size==='easy'||size==='hard'){await shot(v+'-'+size+'-start');await pg.click('#hint');await pg.waitForTimeout(300);await shot(v+'-hint');await pg.click('#tipOk')}
      const r=await solve(v+size);res[v+'-'+size]=r;
      await pg.waitForTimeout(1300);if(size==='easy'||r!=='won')await shot(v+'-'+size+'-end');console.log(v,size,r);
      await home();
    }
  }
  if(!process.env.SKIP_LOSS){
  // a loss: dig a known mine on a new classic field, then take it back
  await pg.click('.gcard[data-v=classic]');await pg.click('#suSize button[data-k=easy]');await pg.click('#suStart');await pg.waitForTimeout(300);
  await tapCell(await pg.evaluate(()=>{const v=__mf.vw;return v.hit(v.vw/2,v.vh/2)}));await pg.waitForTimeout(500);
  const mine=await pg.evaluate(()=>{const G=__mf.G;for(let i=0;i<G.g.n;i++)if(G.mine[i]&&G.st[i]===0)return i});
  await visible(mine);await tapCell(mine);await pg.waitForTimeout(1800);await shot('lost');
  await pg.click('#endBack');await pg.waitForTimeout(300);res.takeBack=await pg.evaluate(()=>__mf.G.status);
  res.solveAfterTakeBack=await solve('tb');await pg.waitForTimeout(1300);await home();}
  // practice fields
  for(const v of ['classic','hex','wrap','knight']){
    await pg.click(`.gcard[data-v=${v}]`);await pg.click('#suTut');await pg.waitForTimeout(300);
    await shot('lesson-'+v+'-1');await pg.click('#tipNext');
    const st=await pg.evaluate(()=>__mf.G.start);await tapCell(st);await pg.waitForTimeout(500);await shot('lesson-'+v+'-2');await pg.click('#tipNext');await pg.waitForTimeout(200);
    if(v==='classic')await shot('lesson-'+v+'-3');
    // follow the lesson by holding on mines and tapping safe plots / chords
    let n=0;
    while(n++<200){
      const cur=await pg.evaluate(()=>{const L=__mf.L,G=__mf.G;if(G.status==='won')return null;const s=L.cur;return{safe:s.safe,mines:s.mines.filter(m=>G.st[m]!==2),chord:s.chord,from:s.from}});
      if(!cur)break;
      if(cur.chord&&n%2){await visible(cur.from[0]);await tapCell(cur.from[0]);continue}
      if(cur.mines.length){const m=cur.mines[0];await visible(m);const[x,y]=await pg.evaluate(i=>__mf.vw.screenOf(i),m);const r=await pg.$eval('#cv',e=>{const b=e.getBoundingClientRect();return[b.x,b.y]});
        // long press with a real touch
        const cdp=await ctx.newCDPSession(pg);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r[0]+x,y:r[1]+y}]});await pg.waitForTimeout(500);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await pg.waitForTimeout(80);continue}
      const s=cur.safe[0];await visible(s);await tapCell(s);await pg.waitForTimeout(40);
    }
    await pg.waitForTimeout(1200);res['lesson-'+v]=await pg.evaluate(()=>__mf.G.status);
    if(v==='classic')await shot('lesson-end');
    await home();await pg.waitForTimeout(200);
  }
  // daily
  await pg.click('.gcard[data-v=daily]');await pg.waitForTimeout(150);await shot('daily-setup');await pg.click('#suStart');await pg.waitForTimeout(800);await shot('daily-start');
  await tapCell(await pg.evaluate(()=>__mf.G.start));await pg.waitForTimeout(500);res.daily=process.env.SKIP_DAILY?'skipped':await solve('daily');await pg.waitForTimeout(1300);await shot('daily-end');await home();
  await shot('home-after');
  await pg.click('#hStyle');await pg.waitForTimeout(300);await shot('style');await pg.click('#styDone');
  await pg.click('#hStats');await pg.waitForTimeout(200);await shot('stats');
  await pg.click('#tabs button[data-f=classic]');await pg.waitForTimeout(100);await shot('stats-classic');
  await pg.click('#closeStats');
  await pg.click('.gcard[data-v=knight]');await pg.click('#suRules');await pg.waitForTimeout(300);await shot('rules-knight');
  console.log(JSON.stringify(res));
  console.log(errs.length?errs.join('\n'):'no page errors');
  await b.close();
})();
