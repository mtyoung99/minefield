/* Plays whole fields by following the coach only: it must never point at a mine, never need a guess on
   a "no guessing" field, and its words must read cleanly. Also checks the practice fields.
   node test/coach.test.js */
const MF=require('../js/board.js');global.MF=MF;global.PLAY={chord:true};
eval(require('fs').readFileSync(require('path').join(__dirname,'../js/coach.js'),'utf8').replace('const COACH','global.COACH'));
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
const rules={};
function play(kind,W,H,M,seed,start){
  const r=MF.generateNow(kind,W,H,M,start,true,seed),g=r.g,num=MF.numbers(g,r.mine);
  const G={g,M,mine:r.mine,num,st:new Uint8Array(g.n),status:'play'};
  const o=new Uint8Array(g.n);MF.flood(g,num,r.mine,o,start);o.forEach((v,i)=>{if(v)G.st[i]=1});
  for(let steps=0;steps<4000;steps++){
    let open=0;G.st.forEach(v=>open+=v===1);if(open===g.n-M)return'won';
    const s=COACH.next(G,-1);rules[s.rule]=(rules[s.rule]||0)+1;if(s.rule==='guess'||s.rule==='none')return s.rule;
    const txt=COACH.say(G,s);if(/undefined|NaN|null/.test(txt))return'bad text: '+txt;
    // sometimes plant a wrong flag on a safe plot to check the coach notices
    if(steps===3&&s.safe.length){G.st[s.safe[0]]=2;const s2=COACH.next(G,-1);if(!s2.wrongFlags||!s2.wrongFlags.length)return'missed wrong flag';G.st[s.safe[0]]=0}
    for(const x of s.mines){if(!r.mine[x])return'flagged a safe plot';G.st[x]=2}
    for(const x of s.safe){if(r.mine[x])return'dug a mine';const oo=G.st.map(v=>v===1?1:0);for(const[y]of MF.flood(g,num,r.mine,oo,x))if(G.st[y]!==2)G.st[y]=1}
  }
  return'too long';
}
for(const kind of MF.ORDER)for(const sz of MF.SIZES)for(let t=0;t<(sz==='hard'?4:10);t++){
  const[W,H,M]=MF.V[kind].sizes[sz];const res=play(kind,W,H,M,'c'+t,((H/2)|0)*W+((W/2)|0));
  ok(res==='won',`${kind} ${sz} #${t}: ${res}`);
}
console.log('coach steps used:',JSON.stringify(rules));
for(const kind of MF.ORDER){const seed=COACH.lessonSeed(kind),c=COACH.LESSON[kind];ok(!/-0$/.test(seed)||kind==='hex',`lesson ${kind} fell back to ${seed}`);
  ok(play(kind,c.W,c.H,c.M,seed,((c.H/2)|0)*c.W+((c.W/2)|0))==='won',`lesson ${kind}`)}
console.log(fails?fails+' failures':'all coach tests passed');process.exit(fails?1:0);
