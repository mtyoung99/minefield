/* Screens: home, setup, the field, menu, rules, style, results. */
const V=MF.V,ORDER=MF.ORDER,GAMES=['daily',...ORDER];
const NAME=v=>v==='daily'?'Daily field':V[v].name;
let view='home',G=null,mode='dig',L=null,HINT=null,tickT=null,lastCell=-1;
const vw=View($('cv'));

/* ---------- the daily field: a different variety each day, same field for everyone ---------- */
function dailyKind(day=today()){const[y,m,d]=day.split('-').map(Number);const n=Math.round(Date.UTC(y,m-1,d)/864e5);return ORDER[((n%4)+4)%4]}
function dims(v,size,kind){
  kind=kind||v;
  if(v==='daily')return V[kind].sizes.medium;
  if(size==='custom'){const c=PLAY.cust[v]||{};const[w0,h0,m0]=V[kind].sizes.medium;const W=c.W||w0,H=c.H||h0;return[W,H,Math.min(c.M||m0,MF.maxMines(kind,W,H))]}
  return V[kind].sizes[size]||V[kind].sizes.easy;
}

/* ---------- games: create, save, load ---------- */
function blank(v,size,opt={}){
  const day=v==='daily'?(opt.day||today()):null,kind=v==='daily'?dailyKind(day):v;
  const[W,H,M]=opt.dims||dims(v,size,kind),g=MF.grid(kind,W,H);
  return{id:gid(),v,kind,size:v==='daily'?'medium':size,W,H,M,ng:v==='daily'||opt.lesson?true:!!opt.ng,g,st:new Uint8Array(g.n),mine:null,num:null,status:'ready',t:0,hints:0,undos:0,
    start:v==='daily'||opt.lesson?((H/2)|0)*W+((W/2)|0):null,lostAt:-1,moves:0,day,lesson:!!opt.lesson,seed:opt.seed||null,recorded:false};
}
const SKEY=v=>'mf-save-'+v;
function save(){
  if(!G||G.lesson)return;
  if(G.status==='won'||G.status==='lost'){store.del(SKEY(G.v));return}
  if(!G.mine||!G.moves)return;
  const mines=[];G.mine.forEach((m,i)=>{if(m)mines.push(i)});
  store.set(SKEY(G.v),{id:G.id,v:G.v,kind:G.kind,size:G.size,W:G.W,H:G.H,M:G.M,ng:G.ng,mines,st:[...G.st].join(''),status:G.status,t:G.t,hints:G.hints,undos:G.undos,start:G.start,moves:G.moves,day:G.day});
}
function load(v){
  const s=store.get(SKEY(v),null);if(!s||!s.mines||!s.st)return null;
  if(v==='daily'&&s.day!==today())return null;
  try{
    const g=MF.grid(s.kind,s.W,s.H);if(s.st.length!==g.n)return null;
    const mine=new Uint8Array(g.n);s.mines.forEach(i=>mine[i]=1);
    return{id:s.id,v:s.v,kind:s.kind,size:s.size,W:s.W,H:s.H,M:s.M,ng:!!s.ng,g,st:Uint8Array.from(s.st,c=>+c),mine,num:MF.numbers(g,mine),status:s.status==='ready'?'play':s.status,t:s.t||0,hints:s.hints||0,undos:s.undos||0,start:s.start,lostAt:-1,moves:s.moves||0,day:s.day,lesson:false,recorded:false};
  }catch(e){return null}
}
const hasSave=v=>!!load(v);

/* make the mines (spread over frames so the screen stays responsive) */
let genJob=0;
function prepare(G2,start,seed){
  return new Promise(res=>{
    const job=++genJob,it=MF.generate(G2.kind,G2.W,G2.H,G2.M,start,G2.ng,seed),t0=performance.now();
    const busy=setTimeout(()=>{if(job===genJob)$('busy').hidden=false},180);
    (function run(){
      if(job!==genJob){clearTimeout(busy);return}
      const end=performance.now()+24;let r;
      do r=it.next();while(!r.done&&performance.now()<end);
      if(!r.done){setTimeout(run,0);return}
      clearTimeout(busy);$('busy').hidden=true;
      G2.mine=r.value.mine;G2.num=MF.numbers(G2.g,G2.mine);G2.fallback=!!r.value.fallback;res(G2);
    })();
  });
}

/* ---------- home ---------- */
function drawHome(){
  const d=today(),dk=dailyKind(d),dr=[...RES.values()].filter(r=>r.game==='daily'&&r.day===d);
  const won=dr.filter(r=>r.status==='won').sort((a,b)=>a.t-b.t)[0];
  const card=(v,title,sub,badge,done)=>`<button class="gcard" data-v="${v}"><span class="gicon"><img src="icons/${v==='daily'?'daily':v}.png" alt=""></span><span><b>${title}</b><span>${sub}</span></span>${badge?`<span class="res${done?' done':''}">${badge}</span>`:'<span></span>'}</button>`;
  let h=card('daily','Daily field',`Today: ${V[dk].name}`,won?'Done '+fmt(won.t):hasSave('daily')?'Resume':'New',!!won);
  for(const v of ORDER)h+=card(v,V[v].name,V[v].tag,hasSave(v)?'Resume':'');
  $('games').innerHTML=h;
  heroArt();
}
function heroArt(){
  const cv=$('hero');if(!cv.offsetWidth)return;
  const W=Math.max(8,Math.round(cv.offsetWidth/30)),H=3;
  const mines=[2,W+5,2*W+W-2,W-1];const open=[];for(let i=0;i<W*H;i++){const x=i%W;if(x>=Math.floor(W*.3)&&x<=Math.floor(W*.7)&&!mines.includes(i))open.push(i)}
  // only show numbers where they make sense: open plots touching the opened area
  drawMini(cv,'classic',OPT.theme,{W,H,mines,open,flags:[W+5],s:30});
}
$('games').addEventListener('click',e=>{const b=e.target.closest('.gcard');if(b)openSetup(b.dataset.v)});

/* ---------- setup ---------- */
let su=null;
function openSetup(v){
  su={v,size:PLAY.size[v]||'easy',ng:PLAY.ng!==false};
  $('suTitle').textContent=NAME(v);
  const daily=v==='daily';
  $('suSub').textContent=daily?`Today: ${V[dailyKind()].name}, medium size. Everyone gets the same field today, and it never needs a guess.`:V[v].blurb;
  [...document.querySelectorAll('#setup .lbl')].forEach(x=>x.hidden=daily);
  $('suSize').hidden=$('suNg').hidden=daily;
  drawSetup();
  const sv=load(v);$('suResume').hidden=!sv;
  if(sv)$('suResume').textContent=`Resume saved game (${fmt(sv.t)})`;
  $('suTut').hidden=daily;
  $('suStart').textContent=daily?(sv?'Start today’s field over':'Play today’s field'):'New field';
  $('setup').hidden=false;
}
function drawSetup(){
  const v=su.v;if(v==='daily'){$('suCust').hidden=true;$('suWn').textContent=dailyNote();return}
  $('suSize').innerHTML=[...MF.SIZES,'custom'].map(k=>{const d=k==='custom'?null:V[v].sizes[k];return`<button data-k="${k}" aria-pressed="${su.size===k}">${MF.SNAME[k]}${d?`<small>${d[0]}×${d[1]}</small>`:''}</button>`}).join('');
  $('suNg').innerHTML=[[1,'Never needed'],[0,'Sometimes']].map(([k,n])=>`<button data-k="${k}" aria-pressed="${su.ng===!!k}">${n}</button>`).join('');
  $('suCust').hidden=su.size!=='custom';
  const[W,H,M]=dims(v,su.size);
  if(su.size==='custom'){
    $('cW').value=W;$('cH').value=H;$('cM').max=MF.maxMines(v,W,H);$('cM').value=M;
    $('cWo').textContent=W;$('cHo').textContent=H;$('cMo').textContent=M;
  }
  const dens=M/(W*H);
  $('suWn').textContent=`${W}×${H} field, ${M} mines.`+(su.ng?' Every field can be cleared by logic alone.':' Some fields need a lucky guess.')+(su.ng&&dens>.22?' Fields this crowded take a moment to make fair.':'');
}
function dailyNote(){const d=today(),list=[...RES.values()].filter(r=>r.game==='daily'&&r.day===d),w=list.filter(r=>r.status==='won').sort((a,b)=>a.t-b.t)[0];
  const st=dailyStreak();return(w?`You cleared today's field in ${fmtD(w.t)}. `:'')+(st?`Daily streak: ${plural(st,'day')}.`:'')}
$('suSize').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;su.size=b.dataset.k;PLAY.size[su.v]=su.size;savePLAY();drawSetup()});
$('suNg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;su.ng=b.dataset.k==='1';PLAY.ng=su.ng;savePLAY();drawSetup()});
for(const k of['cW','cH','cM'])$(k).addEventListener('input',()=>{
  const c=PLAY.cust[su.v]=PLAY.cust[su.v]||{};c.W=+$('cW').value;c.H=+$('cH').value;c.M=Math.min(+$('cM').value,MF.maxMines(su.v,c.W,c.H));savePLAY();drawSetup()});
$('suStart').addEventListener('click',()=>{$('setup').hidden=true;const v=su.v;
  const old=load(v);if(old&&old.moves>0&&v!=='daily')recordQuit(old);
  startGame(blank(v,su.size,{ng:su.ng}))});
$('suResume').addEventListener('click',()=>{$('setup').hidden=true;const g=load(su.v);if(g)startGame(g)});
$('suTut').addEventListener('click',()=>{$('setup').hidden=true;startLesson(su.v)});
$('suRules').addEventListener('click',()=>openRules(su.v==='daily'?dailyKind():su.v));
$('suCancel').addEventListener('click',()=>{$('setup').hidden=true});

/* ---------- the game screen ---------- */
function show(s){view=s;['home','game','stats'].forEach(x=>$(x).hidden=x!==s)}
function goHome(){if(G&&!G.lesson)save();stopTick();clearHint();show('home');L=null;drawHome()}
async function startGame(g){
  G=g;L=G.lesson?L:null;mode='dig';lastCell=-1;HINT=null;
  if(!G.lesson&&G.status==='ready')store.del(SKEY(G.v));
  show('game');$('endM').hidden=true;applyTheme();
  $('gTitle').textContent=G.lesson?'Practice':G.v==='daily'?'Daily field':V[G.kind].name;
  $('gSub').textContent=G.lesson?V[G.kind].name+' · learn to play':(G.v==='daily'?V[G.kind].name+' · '+niceDay(G.day):`${MF.SNAME[G.size]}${G.size==='custom'?` ${G.W}×${G.H}`:''} · ${G.ng?'No guessing':'Guessing allowed'}`);
  vw.set(G);vw.resize();vw.openAt.fill(-1e9);
  vw.home(G.lesson?vw.fitScale():PLAY.zoom[zkey()],G.start);
  if(G.mine&&G.status==='play'){/* resumed: focus the dug area */}
  setMode('dig');hud();clearHint();vw.draw();$('zoom').hidden=vw.fitScale()>=40;
  if(G.start!=null&&!G.mine){await prepare(G,G.start,G.seed||(G.v==='daily'?'daily-'+G.day:gid()));}
  if(G.start!=null&&G.status==='ready')vw.mark({safe:[G.start]});
  if(G.lesson)lessonStep();
  startTick();save();
}
const zkey=()=>G.kind+'|'+G.W+'x'+G.H;
function niceDay(d){const[y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd).toLocaleDateString([],{month:'short',day:'numeric'})}
function hud(){
  const flags=G.st.reduce((a,s)=>a+(s===2),0),left=G.M-flags;
  $('mLeftN').textContent=left;$('mLeft').classList.toggle('lo',left<0);
  $('clockN').textContent=fmt(G.t);
  $('hint').hidden=!PLAY.coach&&!G.lesson;
}
function setMode(m){mode=m;$('mDig').setAttribute('aria-pressed',m==='dig');$('mFlag').setAttribute('aria-pressed',m==='flag')}
$('mDig').addEventListener('click',()=>{setMode('dig');SND.tick()});
$('mFlag').addEventListener('click',()=>{setMode('flag');SND.tick()});
/* timer: runs while the field is on screen and the game is going */
let tPrev=0;
function startTick(){stopTick();tPrev=performance.now();tickT=setInterval(()=>{const n=performance.now(),dt=(n-tPrev)/1000;tPrev=n;
  if(G&&G.status==='play'&&view==='game'&&!document.hidden&&!G.lesson){const before=Math.floor(G.t);G.t+=Math.min(dt,1.5);if(Math.floor(G.t)!==before){$('clockN').textContent=fmt(G.t);if(Math.floor(G.t)%10===0)save()}}},250)}
function stopTick(){clearInterval(tickT);tickT=null}
document.addEventListener('visibilitychange',()=>{tPrev=performance.now();if(document.hidden)save()});

/* ---------- moves ---------- */
const buzz=ms=>{if(PLAY.vib&&navigator.vibrate)try{navigator.vibrate(ms)}catch(e){}};
function flash(txt,ms=1400){const f=$('flash');f.textContent=txt;f.classList.add('on');clearTimeout(flash.t);flash.t=setTimeout(()=>f.classList.remove('on'),ms)}
async function dig(i){
  if(G.status!=='play'&&G.status!=='ready')return;
  if(G.st[i]===2){SND.nope();flash(mode==='dig'?'Flagged. Switch to Flag to lift it.':'Flagged');return}
  if(G.st[i]===1){chord(i);return}
  if(!G.mine){
    if(G.start!=null&&i!==G.start){flash('Start with the glowing plot');vw.mark({safe:[G.start]});return}
    await prepare(G,i,G.seed||gid());
  }
  if(G.status==='ready')G.status='play';
  if(G.start!=null&&G.status==='play'&&!G.moves)vw.mark({});
  if(G.mine[i]){lose(i,[i]);return}
  const t=performance.now(),opened=MF.flood(G.g,G.num,G.mine,G.st.map(s=>s===1?1:0),i);
  const out=[];for(const[x,d]of opened){if(G.st[x]===2)continue;out.push([x,d])}
  for(const[x,d]of out){G.st[x]=1;vw.openAt[x]=t+Math.min(d*24,650)}
  G.moves++;lastCell=i;
  if(out.length>2)SND.spread(out.length);else SND.dig();
  afterMove();
}
function chord(i){
  const nbs=G.g.nb[i],flags=nbs.filter(j=>G.st[j]===2).length,todo=nbs.filter(j=>G.st[j]===0);
  if(!PLAY.chord||!G.num[i]||flags!==G.num[i]||!todo.length){peek(i,700);if(PLAY.chord&&G.num[i]&&todo.length&&flags!==G.num[i])flash(`Flag ${G.num[i]} ${G.num[i]===1?'mine':'mines'} around it first`);return}
  const boom=todo.filter(j=>G.mine[j]);
  if(boom.length){lose(boom[0],boom);return}
  const t=performance.now(),open=G.st.map(s=>s===1?1:0);let all=[];
  for(const j of todo){for(const[x,d]of MF.flood(G.g,G.num,G.mine,open,j)){if(G.st[x]===2)continue;all.push([x,d])}}
  for(const[x,d]of all){G.st[x]=1;vw.openAt[x]=t+Math.min(d*24,650)}
  G.moves++;lastCell=i;SND.chord();if(all.length>todo.length+2)SND.spread(all.length);
  afterMove();
}
function flag(i){
  if(G.status!=='play')return G.status==='ready'?flash('Dig a plot first'):undefined;
  if(G.st[i]===1){peek(i,900);return}
  G.st[i]=G.st[i]===2?0:2;G.moves++;lastCell=i;
  if(G.st[i]===2){SND.flag();buzz(15)}else SND.unflag();
  afterMove();
}
function afterMove(){
  clearHint();hud();
  const n=G.g.n-G.M;let o=0;for(let i=0;i<G.g.n;i++)if(G.st[i]===1)o++;
  if(o===n){win();return}
  vw.draw();save();
  if(G.lesson)lessonStep();
}
function win(){
  G.status='won';
  const t=performance.now();for(let i=0;i<G.g.n;i++)if(G.mine[i]&&G.st[i]!==2){G.st[i]=2}
  hud();vw.draw();SND.win();buzz([20,60,20]);
  store.del(SKEY(G.v));
  if(!G.lesson)record('won');
  setTimeout(()=>endModal(),900);
}
function lose(i,all){
  G.undo={st:G.st.slice(),t:G.t};
  G.status='lost';G.lostAt=i;lastCell=i;
  const t=performance.now(),g=G.g,[x0,y0]=[i%g.W,(i/g.W)|0];
  let k=0;const order=[];for(let j=0;j<g.n;j++)if(G.mine[j]&&G.st[j]!==2&&j!==i)order.push([j,Math.hypot((j%g.W)-x0,((j/g.W)|0)-y0)]);
  order.sort((a,b)=>a[1]-b[1]);vw.boomAt[i]=t;order.forEach(([j],n)=>vw.boomAt[j]=t+250+Math.min(n*45,1400));
  SND.boom();buzz([60,40,200]);$('field').classList.remove('shake');void $('field').offsetWidth;$('field').classList.add('shake');
  order.slice(0,12).forEach(([j],n)=>setTimeout(()=>{if(G&&G.status==='lost')SND.pop()},250+n*45));
  clearHint();hud();vw.draw();store.del(SKEY(G.v));
  if(!G.lesson)record('lost');
  setTimeout(()=>{if(G&&G.status==='lost'&&view==='game')endModal()},1300);
}
function takeBack(){
  if(!G||!G.undo)return;
  unrecord(G.id);
  G.st=G.undo.st;G.t=G.undo.t;G.undo=null;G.status='play';G.lostAt=-1;G.undos++;G.recorded=false;
  vw.boomAt.fill(0);$('endM').hidden=true;$('tip').hidden=true;hud();vw.draw();save();
  flash('Taken back. That plot hides a mine.',1800);
}
function cleared(){const n=G.g.n-G.M;let o=0;for(let i=0;i<G.g.n;i++)if(G.st[i]===1)o++;return Math.round(o/n*100)}

/* ---------- touch: tap digs, hold flags, drag moves, pinch zooms ---------- */
const P=new Map();let press=null,pinch=null,peekCell=-1;
function act(i,alt){
  if(i<0)return;
  if(L&&!lessonAllow(i,alt))return;
  const flagIt=(mode==='flag')!==!!alt;
  if(G.st[i]===1){if(alt){peek(i,0)}else dig(i);return}
  if(flagIt)flag(i);else dig(i);
}
function peek(i,ms){
  const nbs=G.g.nb[i];vw.mark(Object.assign({},HINT?HINT.marks:{},{peek:nbs,center:[i]}));peekCell=i;
  if(ms){clearTimeout(peek.t);peek.t=setTimeout(endPeek,ms)}
}
function endPeek(){if(peekCell<0)return;peekCell=-1;vw.mark(HINT?HINT.marks:(G&&G.status==='ready'&&G.start!=null?{safe:[G.start]}:{}))}
const cvEl=$('cv');
const pos=e=>{const r=cvEl.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
cvEl.addEventListener('pointerdown',e=>{
  if(!G)return;cvEl.setPointerCapture&&cvEl.setPointerCapture(e.pointerId);
  const[x,y]=pos(e);P.set(e.pointerId,{x,y});
  if(e.button===2){return}
  if(P.size===1){
    press={x,y,x0:x,y0:y,t:performance.now(),moved:false,held:false,id:e.pointerId};
    clearTimeout(press.tm);press.tm=setTimeout(()=>{if(!press||press.moved)return;press.held=true;const i=vw.hit(press.x0,press.y0);if(i<0)return;
      if(G.st[i]===1){peek(i,0);buzz(10)}else{act(i,true);buzz(25)}},380);
  }else if(P.size===2){
    if(press){clearTimeout(press.tm);press=null}
    const[a,b]=[...P.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),mx:(a.x+b.x)/2,my:(a.y+b.y)/2};
  }
});
cvEl.addEventListener('pointermove',e=>{
  const p=P.get(e.pointerId);if(!p)return;const[x,y]=pos(e);const dx=x-p.x,dy=y-p.y;p.x=x;p.y=y;
  if(pinch&&P.size>=2){const[a,b]=[...P.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    vw.pan(mx-pinch.mx,my-pinch.my);vw.zoom(d/pinch.d,mx,my);pinch={d,mx,my};return}
  if(press&&press.id===e.pointerId){
    if(!press.moved&&Math.hypot(x-press.x0,y-press.y0)>10){press.moved=true;clearTimeout(press.tm);if(peekCell>=0)endPeek()}
    if(press.moved)vw.pan(dx,dy);
  }
});
function ptrUp(e,cancel){
  const had=P.delete(e.pointerId);if(!had)return;
  if(pinch){if(P.size<2){pinch=null;PLAY.zoom[zkey()]=vw.s;savePLAY()}press=null;return}
  if(press&&press.id===e.pointerId){
    clearTimeout(press.tm);
    if(!cancel&&!press.moved&&!press.held&&e.button!==2){act(vw.hit(press.x0,press.y0),false)}
    if(press.held&&peekCell>=0)endPeek();
    press=null;
  }
}
cvEl.addEventListener('pointerup',e=>ptrUp(e));
cvEl.addEventListener('pointercancel',e=>ptrUp(e,true));
cvEl.addEventListener('contextmenu',e=>{e.preventDefault();if(!G)return;const[x,y]=pos(e);if(e.pointerType==='mouse'||!e.pointerType)act(vw.hit(x,y),true)});
cvEl.addEventListener('wheel',e=>{e.preventDefault();const[x,y]=pos(e);if(e.ctrlKey||Math.abs(e.deltaY)>Math.abs(e.deltaX)&&!e.shiftKey&&vw.canZoom()&&e.deltaMode===0&&Math.abs(e.deltaY)<40){vw.zoom(Math.exp(-e.deltaY*.004),x,y)}else vw.pan(-e.deltaX,-e.deltaY);PLAY.zoom[zkey()]=vw.s;savePLAY()},{passive:false});
$('zIn').addEventListener('click',()=>{if(vw.zoom(1.25)){PLAY.zoom[zkey()]=vw.s;savePLAY()}});
$('zOut').addEventListener('click',()=>{if(vw.zoom(.8)){PLAY.zoom[zkey()]=vw.s;savePLAY()}});
new ResizeObserver(()=>{if(view==='game'&&G){const s=vw.s;vw.resize();vw.home(G.lesson?vw.fitScale():s);vw.draw();$('zoom').hidden=vw.fitScale()>=40}}).observe($('field'));

/* ---------- hints ---------- */
function clearHint(){HINT=null;$('hint').classList.remove('on');if(!L)$('tip').hidden=true;if(G)vw.mark(G.status==='ready'&&G.start!=null?{safe:[G.start]}:{})}
function showTip(html,buttons=[]){
  $('tip').innerHTML=html+(buttons.length?`<div class="tb">${buttons.map(([id,t,pri])=>`<button id="${id}" class="${pri?'pri':''}">${t}</button>`).join('')}</div>`:'');$('tip').hidden=false;
}
$('hint').addEventListener('click',()=>{
  if(!G)return;if(L){lessonStep(true);return}
  if(G.status==='won'||G.status==='lost'){endModal();return}
  if(HINT){clearHint();return}
  const st=COACH.next(G,lastCell);const key=G.moves;
  if(st.rule!=='start'&&st.rule!=='none'&&G.hintAt!==key){G.hints++;G.hintAt=key;save()}
  HINT={st,marks:COACH.marks(st,G)};
  $('hint').classList.add('on');SND.hint();
  showTip(COACH.say(G,st),[['tipOk','Got it']]);
  vw.focus([].concat(HINT.marks.safe||[],HINT.marks.mines||[],HINT.marks.from||[]));vw.mark(HINT.marks);
});
$('tip').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='tipOk')clearHint();
  else if(b.id==='tipNext'){if(L)lessonNext()}
  else if(b.id==='tipNew'){$('tip').hidden=true;endGo()}
  else if(b.id==='tipBack'){takeBack()}
  else if(b.id==='tipEnd'){endModal()}
});

/* ---------- practice field ---------- */
function startLesson(kind){
  const c=COACH.LESSON[kind];L={kind,step:'intro',taught:{}};
  startGame(blank(kind,'custom',{dims:[c.W,c.H,c.M],lesson:true,seed:COACH.lessonSeed(kind)}));
}
function lessonNext(){if(L.step==='intro'){L.step='start'}else if(L.step==='nums'){L.step='play'}lessonStep()}
function lessonStep(){
  if(!L||!G)return;
  if(G.status==='won')return;
  if(L.step==='intro'){vw.mark({});showTip('Every plot hides bare soil or a mine. Dig up all the safe plots to clear the field, without digging up a mine.',[['tipNext','Next',1]]);return}
  if(L.step==='start'){if(G.moves){L.step='nums';return lessonStep()}vw.mark({safe:[G.start]});showTip('Tap the glowing plot to dig. Your first dig is always safe.');return}
  if(L.step==='nums'){vw.mark({});showTip(COACH.NUMS[G.kind]+' Hold your finger on a number to light up the plots it counts.',[['tipNext','Next',1]]);return}
  const st=COACH.next(G,lastCell);L.cur=st;
  let txt=COACH.say(G,st);
  if(st.mines.length&&!L.taught.flag)txt+=' <b>Hold your finger on a red plot</b> to plant a flag (or switch to Flag below, then tap).';
  if(st.chord&&!L.taught.chord&&PLAY.chord)txt=COACH.say(G,st).replace(' Shortcut: tap the gold number to dig them all at once.','')+' <b>Shortcut:</b> its mines are flagged, so tap the gold number to dig all the plots around it at once.';
  const m=COACH.marks(st,G);HINT={st,marks:m};vw.focus([].concat(m.safe||[],m.mines||[]));vw.mark(m);showTip(txt);
}
function lessonAllow(i,alt){
  if(L.step==='intro'||L.step==='nums'){flash('Tap Next below');return false}
  if(L.step==='start'){if(i===G.start&&!alt&&mode==='dig')return true;flash('Tap the glowing plot');return false}
  const st=L.cur;if(!st)return true;
  const flagIt=(mode==='flag')!==!!alt;
  if(G.st[i]===1){if(alt)return true;if(st.chord&&st.from[0]===i&&PLAY.chord){L.taught.chord=true;return true}peek(i,700);return false}
  if(st.mines.includes(i)&&flagIt&&G.st[i]!==2){L.taught.flag=true;return true}
  if(st.safe.includes(i)&&G.st[i]===2&&flagIt)return true;// lift a wrong flag
  if(st.safe.includes(i)&&!flagIt&&G.st[i]===0)return true;
  if(st.safe.includes(i)&&flagIt){flash('That one is safe: dig it');return false}
  if(st.mines.includes(i)&&!flagIt){flash('That one is a mine: flag it');return false}
  flash('Try a glowing plot');return false;
}

/* ---------- end of a game ---------- */
function endModal(){
  if(!G)return;const won=G.status==='won';
  if(G.lesson){
    $('endT').textContent='Practice done!';$('endSub').textContent='You cleared the field with logic alone. Real fields work the same way.';
    $('endRes').innerHTML='';$('endNote').textContent='';$('endGo').textContent='Play a real field';
    $('endBack').hidden=true;$('endSee').hidden=true;$('endAlt').hidden=true;$('endM').hidden=false;$('tip').hidden=true;return;
  }
  const same=sorted(G.v==='daily'?'daily':G.v).filter(r=>(G.v==='daily'||r.size===G.size&&r.W===G.W&&r.H===G.H&&r.M===G.M));
  const clean=same.filter(r=>r.status==='won'&&!r.hints&&!r.undos),best=clean.length?Math.min(...clean.map(r=>r.t)):null;
  const isBest=won&&!G.hints&&!G.undos&&best!=null&&Math.abs(best-G.t)<.05&&clean.length>1;
  $('endT').textContent=won?(G.v==='daily'?'Daily field cleared!':'Field cleared!'):'Boom!';
  $('endSub').textContent=won?(G.v==='daily'?V[G.kind].name+' · '+niceDay(G.day):`${V[G.kind].name} · ${MF.SNAME[G.size]}`):`You cleared ${cleared()}% of the field.`;
  const streak=streakOf(G.v==='daily'?'daily':G.v);
  $('endRes').innerHTML=`<div><b>${fmtD(G.t)}</b><span>Time</span></div><div><b>${best!=null?fmtD(best):'–'}</b><span>${isBest?'New best!':'Best'}</span></div><div><b>${G.v==='daily'?dailyStreak():streak}</b><span>${G.v==='daily'?'Day streak':'Win streak'}</span></div>`;
  const notes=[];if(G.hints)notes.push(plural(G.hints,'hint'));if(G.undos)notes.push(plural(G.undos,'take-back'));
  $('endNote').textContent=(notes.length?'Used '+notes.join(' and ')+'. Best times count fields cleared without help.':'')+(G.fallback?' This field may need a guess.':'');
  $('endGo').textContent=G.v==='daily'?(won?'Play a regular field':'Try today’s field again'):'New field';
  $('endBack').hidden=won||!G.undo;$('endSee').hidden=false;$('endAlt').hidden=false;
  $('endM').hidden=false;$('tip').hidden=true;
}
function endGo(){
  $('endM').hidden=true;
  if(G.lesson){openSetup(G.kind);return}
  if(G.v==='daily'){if(G.status==='won'){openSetup('classic');return}const g=blank('daily');g.mine=G.mine;g.num=G.num;startGame(g);return}
  startGame(blank(G.v,G.size,{ng:G.ng,dims:G.size==='custom'?[G.W,G.H,G.M]:null}));
}
$('endGo').addEventListener('click',endGo);
$('endBack').addEventListener('click',takeBack);
$('endSee').addEventListener('click',()=>{$('endM').hidden=true;showTip(G.status==='won'?'Field cleared.':'Boom. The red plot was the mine.',[...(G.status==='lost'&&G.undo?[['tipBack','Take it back']]:[]),['tipNew','New field',1],['tipEnd','Results']])});
$('endAlt').addEventListener('click',()=>{$('endM').hidden=true;openStats(G.v)});
$('endHome').addEventListener('click',()=>{$('endM').hidden=true;goHome()});
const fmtD=t=>fmt(t)+'.'+Math.floor((t*10)%10);

/* ---------- menu ---------- */
function drawMenu(){
  const yn=(id,val)=>{$(id).innerHTML=[['1','On'],['0','Off']].map(([v,n])=>`<button data-v="${v}" aria-pressed="${!!val===(v==='1')}">${n}</button>`).join('')};
  yn('mCoach',PLAY.coach);yn('mChord',PLAY.chord);yn('mVib',PLAY.vib);
  $('mReplay').hidden=!G||G.lesson||!G.mine;$('mTut').hidden=!G||G.v==='daily';
}
for(const[id,key]of[['mCoach','coach'],['mChord','chord'],['mVib','vib']])$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;PLAY[key]=b.dataset.v==='1';savePLAY();drawMenu();if(G)hud();if(key==='vib'&&PLAY.vib)buzz(20)});
$('gMenu').addEventListener('click',()=>{drawMenu();$('menu').hidden=false});
$('mClose').addEventListener('click',()=>{$('menu').hidden=true});
$('mNew').addEventListener('click',()=>{$('menu').hidden=true;if(G.lesson){startLesson(G.kind);return}if(G.status==='play'&&G.moves&&G.v!=='daily')recordQuit(G);if(G.v==='daily'){const g=blank('daily');startGame(g);return}startGame(blank(G.v,G.size,{ng:G.ng,dims:G.size==='custom'?[G.W,G.H,G.M]:null}))});
$('mReplay').addEventListener('click',()=>{$('menu').hidden=true;if(G.status==='play'&&G.moves&&G.v!=='daily')recordQuit(G);
  const g=blank(G.v,G.size,{ng:G.ng,dims:[G.W,G.H,G.M]});g.mine=G.mine;g.num=G.num;g.replay=true;startGame(g);flash('Same field, from the start')});
$('mRules').addEventListener('click',()=>{$('menu').hidden=true;openRules(G.kind)});
$('mTut').addEventListener('click',()=>{$('menu').hidden=true;if(G&&!G.lesson)save();startLesson(G.kind)});
$('mLeave').addEventListener('click',()=>{$('menu').hidden=true;goHome()});
$('gHome').addEventListener('click',goHome);

/* ---------- how it works ---------- */
function openRules(kind){
  $('hlTitle').textContent=V[kind].name;
  const W=kind==='hex'?5:5,H=5,c=2*W+2,g=MF.grid(kind,W,H),nbs=g.nb[c];
  $('hlBody').innerHTML=`<canvas class="demo" id="demo"></canvas><ul class="rules">${COACH.RULES[kind].map(r=>`<li>${esc(r)}</li>`).join('')}</ul><div class="lbl">Controls</div><ul class="rules">${COACH.COMMON.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`;
  $('help').hidden=false;
  const mines=[nbs[0],nbs[nbs.length-1]];
  requestAnimationFrame(()=>drawMini($('demo'),kind,OPT.theme,{W,H,mines,open:[c],marks:{peek:nbs,center:[c]},s:34}));
}
$('hlClose').addEventListener('click',()=>{$('help').hidden=true});

/* ---------- style and sound ---------- */
function applyTheme(){const T=THEMES[OPT.theme]||THEMES.meadow;document.documentElement.style.setProperty('--bg1',T.bg[0]);document.documentElement.style.setProperty('--bg2',T.bg[1]);
  // a chosen background (the same set as Solitaire's tables) sits behind every screen
  const edge=BACKDROP.set(OPT.bg,OPT.bgmove,OPT.theme==='night'),c=edge||T.bg[0];
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=c;BACKDROP.bars(c)}
function setSnd(){$('gSnd').innerHTML=SO.mute?'<svg class="i" viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>':'<svg class="i" viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';$('gSnd').setAttribute('aria-label',SO.mute?'Turn sound on':'Mute sound')}
$('gSnd').addEventListener('click',()=>{SO.mute=!SO.mute;saveSO();setSnd();SND.init();SND.music()});
function drawStyle(){
  $('themes').innerHTML=Object.entries(THEMES).map(([k,t])=>`<button class="sty" data-t="${k}" aria-pressed="${OPT.theme===k}"><canvas data-t="${k}" style="background:linear-gradient(${t.bg[0]},${t.bg[1]})"></canvas>${t.name}</button>`).join('');
  requestAnimationFrame(()=>document.querySelectorAll('#themes canvas').forEach(c=>drawMini(c,'classic',c.dataset.t,{W:6,H:2,mines:[0,11],open:[2,3,4,8,9,10],flags:[0],s:26})));
  BACKDROP.picker($('bgSet'),{value:OPT.bg,move:OPT.bgmove,night:OPT.theme==='night',orig:{name:'Original',bg:'radial-gradient(120% 80% at 50% 30%,var(--bg1),var(--bg2))'},accent:'var(--acc)',
    onChange:(v,mv)=>{OPT.bg=v;OPT.bgmove=mv;restyle()}});
  $('numSet').innerHTML=[['color','Colors'],['bold','One color']].map(([v,n])=>`<button data-n="${v}" aria-pressed="${OPT.nums===v}">${n}</button>`).join('');
  $('sfxSet').innerHTML=[['1','On'],['0','Off']].map(([v,n])=>`<button data-sfx="${v}" aria-pressed="${(SO.sfx!==false)===(v==='1')}">${n}</button>`).join('');
  $('musSet').innerHTML=[['1','On'],['0','Off']].map(([v,n])=>`<button data-mus="${v}" aria-pressed="${(SO.music!==false)===(v==='1')}">${n}</button>`).join('');
  $('musVol').value=SO.vol==null?.4:SO.vol;
}
const restyle=()=>{saveOPT();applyTheme();drawStyle();if(view==='game'){vw.set(G);vw.openAt.fill(-1e9);vw.draw()}else drawHome()};
$('themes').addEventListener('click',e=>{const b=e.target.closest('button');if(b){OPT.theme=b.dataset.t;restyle()}});
$('numSet').addEventListener('click',e=>{const b=e.target.closest('button');if(b){OPT.nums=b.dataset.n;restyle()}});
$('sfxSet').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;SO.sfx=b.dataset.sfx==='1';if(SO.sfx)SO.mute=false;saveSO();drawStyle();setSnd();SND.music();SND.dig()});
$('musSet').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;SO.music=b.dataset.mus==='1';if(SO.music)SO.mute=false;saveSO();drawStyle();setSnd();SND.init();SND.music()});
$('musVol').addEventListener('input',e=>{SO.vol=+e.target.value;saveSO();SND.music()});
$('hStyle').addEventListener('click',()=>{$('style').hidden=false;drawStyle()});
$('styDone').addEventListener('click',()=>{$('style').hidden=true});
addEventListener('resize',()=>{if(view==='home')heroArt()});

/* ---------- results ---------- */
const RKEY='mf-results-v1',RES=new Map(),deleting=new Set();
const nz=x=>Math.max(0,Math.round(Number(x)||0));
function clean(r){
  if(!r||typeof r!=='object')return null;const id=String(r.id||'');
  if(!/^[\w.-]{4,60}$/.test(id)||!GAMES.includes(r.game)||!ORDER.includes(r.kind)||!['easy','medium','hard','custom'].includes(r.size)||!['won','lost','quit'].includes(r.status))return null;
  return{id,game:r.game,kind:r.kind,size:r.size,W:nz(r.W),H:nz(r.H),M:nz(r.M),ng:r.ng?1:0,status:r.status,t:Math.max(0,Math.round((Number(r.t)||0)*10)/10),pct:Math.min(100,nz(r.pct)),hints:nz(r.hints),undos:nz(r.undos),at:nz(r.at),day:/^\d{4}-\d\d-\d\d$/.test(r.day||'')?r.day:'',synced:!!r.synced};
}
(store.get(RKEY,[])||[]).forEach(r=>{const c=clean(r);if(c)RES.set(c.id,c)});
function saveRes(){store.set(RKEY,[...RES.values()])}
function record(status){
  if(!G||G.lesson||G.recorded)return;
  if(status!=='won'&&!G.moves)return;
  G.recorded=true;
  const r=clean({id:G.id,game:G.v,kind:G.kind,size:G.size,W:G.W,H:G.H,M:G.M,ng:G.ng,status,t:G.t,pct:status==='won'?100:cleared(),hints:G.hints,undos:G.undos,at:Date.now(),day:G.day||''});
  if(!r)return;RES.set(r.id,r);saveRes();queueUp(r);
}
function recordQuit(g){
  if(!g||g.lesson||g.recorded||!g.moves||!g.mine)return;g.recorded=true;
  const n=g.g.n-g.M;let o=0;for(let i=0;i<g.g.n;i++)if(g.st[i]===1)o++;
  const r=clean({id:g.id,game:g.v,kind:g.kind,size:g.size,W:g.W,H:g.H,M:g.M,ng:g.ng,status:'quit',t:g.t,pct:Math.round(o/n*100),hints:g.hints,undos:g.undos,at:Date.now(),day:g.day||''});
  if(r){RES.set(r.id,r);saveRes();queueUp(r)}
  store.del(SKEY(g.v));
}
async function unrecord(id){if(!RES.has(id))return;RES.delete(id);saveRes();deleting.add(id);if(col){try{await col.doc(id).delete()}catch(e){}}}
const sorted=f=>[...RES.values()].filter(r=>f==='all'||r.game===f).sort((a,b)=>a.at-b.at);
function streakOf(f,best){let cur=0,top=0;for(const r of sorted(f)){if(r.status==='won'){cur++;top=Math.max(top,cur)}else cur=0}return best?top:cur}
function dailyDays(){return new Set(sorted('daily').filter(r=>r.status==='won').map(r=>r.day))}
function dailyStreak(best){
  const days=[...dailyDays()].sort();if(best){let top=0,cur=0,prev=null;for(const d of days){cur=prev&&dayDiff(prev,d)===1?cur+1:1;top=Math.max(top,cur);prev=d}return top}
  const set=new Set(days);let d=today(),n=0;if(!set.has(d))d=shiftDay(d,-1);while(set.has(d)){n++;d=shiftDay(d,-1)}return n;
}
function shiftDay(d,k){const[y,m,dd]=d.split('-').map(Number);return today(new Date(y,m-1,dd+k))}
function dayDiff(a,b){const p=x=>{const[y,m,d]=x.split('-').map(Number);return Date.UTC(y,m-1,d)};return Math.round((p(b)-p(a))/864e5)}
const when=ms=>new Date(ms).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const tile=(v,l,s='')=>`<div class="tile"><b>${v}</b><span>${l}</span>${s?`<small>${s}</small>`:''}</div>`;
function calc(list){
  const won=list.filter(r=>r.status==='won'),cleanW=won.filter(r=>!r.hints&&!r.undos);
  return{n:list.length,won:won.length,pct:list.length?Math.round(won.length/list.length*100):null,best:cleanW.length?Math.min(...cleanW.map(r=>r.t)):null,avg:won.length?won.reduce((a,r)=>a+r.t,0)/won.length:null,t:list.reduce((a,r)=>a+r.t,0)};
}
let filt='all',showN=25;
$('tabs').innerHTML=[['all','All'],['daily','Daily'],...ORDER.map(k=>[k,V[k].short])].map(([k,n])=>`<button data-f="${k}">${n}</button>`).join('');
const label=r=>r.game==='daily'?'Daily · '+V[r.kind].short:V[r.kind].short+' · '+MF.SNAME[r.size]+(r.size==='custom'?` ${r.W}×${r.H}`:'');
function renderStats(){
  if(view!=='stats')return;
  [...$('tabs').children].forEach(b=>b.classList.toggle('on',b.dataset.f===filt));
  const list=sorted(filt),st=calc(list);let h='';
  if(!list.length){$('statsBody').innerHTML=`<div class="ccard"><p class="emptyc">${filt==='all'?'No fields yet.':'No '+(filt==='daily'?'daily':V[filt].name)+' fields yet.'} Finish a field and your results show up here.</p></div>`;return}
  if(filt==='daily'){const days=dailyDays();h+=`<div class="tiles">${tile(days.size,'Days',(list.length===1?'1 try':list.length+' tries'))}${tile(dailyStreak(),'Streak','best '+dailyStreak(true))}${tile(st.best!=null?fmt(st.best):'–','Best')}</div>`}
  else h+=`<div class="tiles">${tile(st.won,'Cleared',`of ${st.n}`)}${tile(st.pct==null?'–':st.pct+'%','Win rate')}${tile(streakOf(filt),'Streak','best '+streakOf(filt,true))}</div>`;
  if(filt==='all'){
    h+=`<div class="ccard"><h3>By game</h3><table class="btab"><thead><tr><th>Game</th><th>Played</th><th>Won</th><th>Win %</th></tr></thead><tbody>`+GAMES.map(k=>{const s=calc(sorted(k));return`<tr><td>${k==='daily'?'Daily':V[k].short}</td><td>${s.n}</td><td>${s.won}</td><td>${s.pct==null?'–':s.pct+'%'}</td></tr>`}).join('')+`</tbody></table></div>`;
  }else if(filt!=='daily'){
    h+=`<div class="ccard"><h3>By size</h3><table class="btab"><thead><tr><th>Size</th><th>Played</th><th>Win %</th><th>Best</th><th>Avg</th></tr></thead><tbody>`+[...MF.SIZES,'custom'].map(z=>{const s=calc(list.filter(r=>r.size===z));return`<tr><td>${MF.SNAME[z]}</td><td>${s.n}</td><td>${s.pct==null?'–':s.pct+'%'}</td><td>${z!=='custom'&&s.best!=null?fmt(s.best):'–'}</td><td>${z!=='custom'&&s.avg!=null?fmt(s.avg):'–'}</td></tr>`}).join('')+`</tbody></table><p class="wn">Best times count fields cleared without hints or take-backs. Avg is the average time of all cleared fields.</p></div>`;
  }
  const rows=list.slice().reverse();
  h+=`<div class="ccard"><h3>Recent fields</h3><ul class="hist">`+rows.slice(0,showN).map(r=>{
    const res=r.status==='won'?fmtD(r.t):r.status==='lost'?r.pct+'% cleared':'Left at '+r.pct+'%';
    const extra=[r.ng?'no guessing':'guessing allowed'];if(r.hints)extra.push(plural(r.hints,'hint'));if(r.undos)extra.push(plural(r.undos,'take-back'));
    return`<li class="${r.status==='quit'?'q':''}"><div><b>${esc(label(r))}${r.status==='won'?'<span class="tag">Cleared</span>':''}</b><span>${when(r.at)} · ${extra.join(', ')}</span></div><div class="rt"><b class="${r.status==='lost'?'neg':''}">${res}</b><span>${r.status==='won'?r.M+' mines':fmt(r.t)}</span></div></li>`}).join('')+`</ul>${rows.length>showN?`<button class="more" id="moreBtn">Show more (${rows.length-showN} left)</button>`:''}</div>`;
  $('statsBody').innerHTML=h;
}
$('statsBody').addEventListener('click',e=>{if(e.target.closest('#moreBtn')){showN+=25;renderStats()}});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b){filt=b.dataset.f;showN=25;renderStats();b.scrollIntoView({inline:'nearest',block:'nearest'})}});
function openStats(f){if(G&&view==='game')save();if(f)filt=f;show('stats');$('stats').scrollTop=0;renderStats()}
$('hStats').addEventListener('click',()=>openStats());
$('closeStats').addEventListener('click',()=>{$('csvBox').innerHTML='';goHome()});
const CSVH='date,game,variety,size,width,height,mines,no guessing,result,cleared %,hints,take backs,seconds,time,day';
const GNAME={daily:'Daily',classic:'Classic',hex:'Honeycomb',wrap:'Wraparound',knight:'Knight'};
$('copyBtn').addEventListener('click',()=>{
  const csv=CSVH+'\n'+sorted('all').map(r=>{const d=new Date(r.at),p=x=>String(x).padStart(2,'0');
    return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())},${GNAME[r.game]},${GNAME[r.kind]},${MF.SNAME[r.size]},${r.W},${r.H},${r.M},${r.ng?'yes':'no'},${{won:'Cleared',lost:'Hit a mine',quit:'Left'}[r.status]},${r.pct},${r.hints},${r.undos},${r.t},${fmtD(r.t)},${r.day}`}).join('\n');
  const b=$('copyBtn'),fallback=()=>{$('csvBox').innerHTML='<textarea class="csv" readonly></textarea>';const t=$('csvBox').firstChild;t.value=csv;t.focus();t.select();b.textContent='Select all and copy'};
  try{navigator.clipboard.writeText(csv).then(()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy CSV',2000)},fallback)}catch(e){fallback()}
});
$('impBtn').addEventListener('click',()=>{
  $('csvBox').innerHTML='<div class="imp"><p>Paste results copied with Copy CSV from another copy of this app. Fields already here are skipped.</p><textarea class="csv" id="impTxt" placeholder="'+CSVH+'"></textarea><button class="lnk" id="impGo">Import these results</button><p id="impMsg"></p></div>';
  $('impGo').addEventListener('click',()=>{const n=importCsv($('impTxt').value);$('impMsg').textContent=n?`Imported ${plural(n,'field')}.`:'Nothing new to import. Check that you pasted the copied results.'});
});
function importCsv(txt){
  const key=r=>Math.floor(r.at/60000)+'|'+r.game+'|'+r.kind+'|'+r.status+'|'+Math.round(r.t),have=new Set([...RES.values()].map(key));let n=0;
  const rev=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[v,k]));const G2=rev(GNAME),S2=rev(MF.SNAME),R2={'Cleared':'won','Hit a mine':'lost','Left':'quit'};
  for(const line of String(txt).split(/\r?\n/)){
    const f=line.split(',').map(x=>x.trim());if(f.length<14)continue;
    const m=f[0].match(/^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/);if(!m)continue;
    const at=new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]).getTime();
    const r=clean({id:'imp-'+at.toString(36)+'-'+(G2[f[1]]||'x')+'-'+Math.round((+f[12]||0)*10),game:G2[f[1]],kind:G2[f[2]],size:S2[f[3]],W:f[4],H:f[5],M:f[6],ng:f[7]==='yes',status:R2[f[8]],pct:f[9],hints:f[10],undos:f[11],t:f[12],at,day:f[14]||''});
    if(!r||have.has(key(r))||RES.has(r.id))continue;have.add(key(r));RES.set(r.id,r);queueUp(r);n++;
  }
  saveRes();renderStats();return n;
}
let resetArm=null;
$('resetBtn').addEventListener('click',async()=>{
  const b=$('resetBtn');if(!RES.size)return;
  if(!resetArm){b.textContent='Clear all?';resetArm=setTimeout(()=>{resetArm=null;b.textContent='Clear'},4000);return}
  clearTimeout(resetArm);resetArm=null;b.textContent='Clear';
  const ids=[...RES.keys()];ids.forEach(id=>deleting.add(id));RES.clear();up.length=0;saveRes();renderStats();
  if(col)for(const id of ids){try{await col.doc(id).delete()}catch(e){}}
});
/* sync to the Claude account when this runs as a Claude artifact */
let col=null,upBusy=false;const up=[];
const SYNC={local:'Results are saved on this device.',loading:'Loading your saved results…',slow:"Can't reach your saved results yet. Showing this device's copy.",synced:'Results sync to your Claude account, so they follow you across devices.',error:'Syncing stopped. Results are still saved on this device.',full:'Your results storage is full. New results are saved on this device only.'};
const setSync=k=>{$('sync').textContent=SYNC[k]};
function queueUp(r){if(col&&!up.includes(r)){up.push(r);pump()}}
async function pump(){if(upBusy)return;upBusy=true;while(up.length){const r=up.shift();if(!RES.has(r.id))continue;const{synced,...body}=r;for(let k=0;k<2;k++){try{await col.doc(r.id).set(body);const c=RES.get(r.id);if(c){c.synced=true;saveRes()}break}catch(e){if(e&&e.code==='unavailable'&&!k){await new Promise(z=>setTimeout(z,800+Math.random()*1200));continue}setSync(e&&e.code==='quota_exceeded'?'full':'error');up.length=0;break}}}upBusy=false}
(async()=>{try{
  if(!window.claude||!window.claude.use)return;
  const db=await window.claude.use('db'),user=await window.claude.use('user');if(!db||!user)return;
  const uid=await user.id();if(!uid)return;col=db.collection('data/users/'+uid);/* private to each player */setSync('loading');
  const tm2=setTimeout(()=>setSync('slow'),10000);
  col.onSnapshot(snap=>{const ids=new Set();for(const d of snap.docs){if(deleting.has(d.id))continue;const c=clean({...d.data(),id:d.id});if(!c)continue;c.synced=true;ids.add(c.id);RES.set(c.id,c)}
    if(!snap.metadata.fromCache){clearTimeout(tm2);setSync('synced');for(const r of [...RES.values()]){if(ids.has(r.id))continue;if(r.synced&&!snap.metadata.hasPendingWrites)RES.delete(r.id);else if(!r.synced)queueUp(r)}}
    saveRes();renderStats();if(view==='home')drawHome()},()=>{clearTimeout(tm2);setSync('error')});
}catch(e){setSync('local')}})();

/* ---------- start ---------- */
applyTheme();setSnd();drawHome();
if(document.fonts&&document.fonts.load)document.fonts.load('700 20px Outfit').then(()=>{if(view==='game')vw.draw();else heroArt()}).catch(()=>{});
/* open a game straight from a link such as index.html#hex (the Android app's shortcuts use this) */
{const dl=location.hash.slice(1);if(GAMES.includes(dl))openSetup(dl)}
addEventListener('hashchange',()=>{const dl=location.hash.slice(1);if(GAMES.includes(dl)){if(view!=='home')goHome();openSetup(dl)}});
/* Android back button: close whatever is open, then step back towards the home screen. Returns false at home. */
window.__back=()=>{
  const open=[...document.querySelectorAll('.modal')].filter(m=>!m.hidden);
  if(open.length){open[open.length-1].hidden=true;return true}
  if(view==='game'&&HINT&&!L){clearHint();return true}
  if(view!=='home'){if(view==='stats')$('csvBox').innerHTML='';goHome();return true}
  return false;
};
window.__mf={get G(){return G},get L(){return L},vw,COACH,dig:i=>dig(i),flag:i=>flag(i),record};
