/* The coach: finds the next move logic allows and says why in plain words.
   Also the practice fields and the "How it works" text for each variety. */
const COACH=(()=>{
  const nb=n=>`<b>${n}</b>`;
  const plots=(k,w='plot')=>k===1?'1 '+w:k+' '+w+'s';
  const word=['no','one','two','three','four','five','six','seven','eight'];
  function cellXY(g,i){return[i%g.W,(i/g.W)|0]}
  function dist(g,a,b){if(a<0)return 0;let[x1,y1]=cellXY(g,a),[x2,y2]=cellXY(g,b);let dx=Math.abs(x1-x2),dy=Math.abs(y1-y2);if(g.kind==='wrap'){dx=Math.min(dx,g.W-dx);dy=Math.min(dy,g.H-dy)}return dx*dx+dy*dy}

  /* the next useful step for this game, or a guess / start note */
  function next(G,last=-1){
    if(!G.mine||G.status==='ready')return{rule:'start'};
    const g=G.g,open=new Uint8Array(g.n);for(let i=0;i<g.n;i++)open[i]=G.st[i]===1?1:0;
    const K={g,M:G.M,open,num:G.num,mine:new Uint8Array(g.n),safe:new Uint8Array(g.n)};
    const done=st=>!st.safe.length&&st.mines.every(x=>G.st[x]===2);
    const near=st=>Math.min(...st.safe.concat(st.mines).map(x=>dist(g,last,x)));
    const pref=list=>list.sort((a,b)=>(done(a)?0:a.safe.length?1:2)-(done(b)?0:b.safe.length?1:2)||near(a)-near(b));
    for(let k=0;k<2000;k++){
      const st=MF.deduce(K,pref);
      if(st.rule==='guess')return guess(G,K,st,last);
      if(done(st)){st.mines.forEach(x=>K.mine[x]=1);continue}
      st.wrongFlags=st.safe.filter(x=>G.st[x]===2);
      st.need=st.from.map(a=>G.num[a]-g.nb[a].filter(j=>K.mine[j]).length);
      st.chord=st.rule==='single-safe'&&st.from.length===1&&g.nb[st.from[0]].filter(j=>G.mine[j]).every(j=>G.st[j]===2)&&!st.wrongFlags.length;
      return st;
    }
    return{rule:'none'};
  }
  function guess(G,K,st,last){
    const g=G.g,E=st.E;let best=-1,bp=2;
    const hidden=i=>G.st[i]!==1&&!K.mine[i];
    if(E){
      for(const[x,p]of E.prob)if(G.st[x]!==2&&(p<bp-1e-9||(Math.abs(p-bp)<1e-9&&dist(g,last,x)<dist(g,last,best)))){bp=p;best=x}
      if(E.interior&&E.pInt<bp-1e-9){// a plot away from the numbers is safer: prefer corners, they open up more
        let bi=-1,bd=99;for(let i=0;i<g.n;i++)if(hidden(i)&&G.st[i]!==2&&!E.front.has(i)){const d=g.nb[i].length;if(d<bd){bd=d;bi=i}}
        if(bi>=0){best=bi;bp=E.pInt}
      }
    }
    if(best<0){for(let i=0;i<g.n;i++)if(hidden(i)&&G.st[i]!==2){best=i;break}bp=null}
    return{rule:'guess',safe:[],mines:[],from:[],also:[],target:best,p:bp};
  }

  /* words for a step */
  function say(G,st){
    const g=G.g;
    if(st.rule==='start')return G.start!=null?'Start with the glowing plot. It is safe and opens up an area.':'Tap any plot to start. Your first dig is always safe and opens up an area.';
    if(st.rule==='none')return 'Nothing left to work out.';
    if(st.rule==='guess'){
      const pc=st.p==null?'':` It has about a ${Math.max(1,Math.round(st.p*100))}% chance of hiding a mine.`;
      return `No plot is certain right now, so this needs a guess. The glowing plot is the least risky.${pc}`;
    }
    let pre=st.wrongFlags&&st.wrongFlags.length?`<b>${st.wrongFlags.length>1?'Those flags are':'That flag is'} on safe ground.</b> `:'';
    const S=st.safe.length,Mn=st.mines.length,a=st.from[0],na=G.num[a];
    const act=(S?`Dig the green ${S>1?'plots':'plot'}`:'')+(S&&Mn?' and ':'')+(Mn?`${S?'flag':'Flag'} the red ${Mn>1?'plots':'plot'}`:'')+'.';
    if(st.rule==='single-mine'){
      const k=st.mines.length,known=st.also.length;
      return pre+(known?`This ${nb(na)} already touches ${plots(known,'mine')}, and it has exactly ${word[k]} more hidden ${k>1?'plots':'plot'} around it, so ${k>1?'they are all mines':'that one is a mine'}. `
        :`This ${nb(na)} has exactly ${word[k]} hidden ${k>1?'plots':'plot'} around it, so ${k>1?'they are all mines':'it must be a mine'}. `)+act;
    }
    if(st.rule==='single-safe'){
      return pre+`This ${nb(na)} already has ${na===1?'its mine':'all '+word[na]+' of its mines'} (orange), so every other plot around it is safe. `+act+
        (st.chord&&PLAY.chord?' Shortcut: tap the gold number to dig them all at once.':'');
    }
    if(st.rule==='pair'){
      const b=st.from[1],nbv=G.num[b],A=st.need[0],B=st.need[1];
      const As=new Set(g.nb[b]);const onlyA=g.nb[a].filter(j=>G.st[j]!==1&&!As.has(j)&&!(st.also.includes(j))).length;
      const more=(n,know)=>know?`${n} more`:`${n}`;
      const ka=st.also.some(j=>g.nb[a].includes(j)),kb=st.also.some(j=>g.nb[b].includes(j));
      let why=onlyA===0
        ?`Every hidden plot around the gold ${nb(na)} also touches the other gold ${nb(nbv)}, so the ${more(A,ka)} ${A===1?'mine':'mines'} the ${nb(na)} needs ${A===1?'is':'are'} in the plots they share.`
        :`The gold ${nb(na)} needs ${more(A,ka)} ${A===1?'mine':'mines'} but only ${plots(onlyA)} around it ${onlyA===1?"isn't":"aren't"} shared with the other gold ${nb(nbv)}, so at least ${word[A-onlyA]} of its mines ${A-onlyA===1?'is':'are'} in the shared plots.`;
      why+=` That is all the ${nb(nbv)} ${kb?'still ':''}needs`+(st.safe.length&&st.mines.length?`, so its other plots are safe and the ${nb(na)}'s other plots are mines. `:st.safe.length?`, so its other plots are safe. `:`, so the ${nb(na)}'s other plots must be mines. `);
      return pre+why+act;
    }
    if(st.rule==='together')return pre+`Look at the gold numbers together. Try every way their mines could sit: in each one, ${S?`the green ${S>1?'plots stay':'plot stays'} empty`:''}${S&&Mn?' and ':''}${Mn?`the red ${Mn>1?'plots are':'plot is'} a mine`:''}. `+act;
    if(st.rule==='count'){const L=st.left;return pre+`Count the mines: only ${plots(L,'mine')} ${L===1?'is':'are'} left (the counter at the top). The gold numbers already need ${L===1?'it':'them'} in every possible layout, so ${S?`the green ${S>1?'plots are':'plot is'} safe`:`the red ${Mn>1?'plots are':'plot is'} mines`}. `+act}
    return pre+act;
  }
  /* highlight sets for the field */
  function marks(st,G){
    if(st.rule==='start')return G.start!=null?{safe:[G.start]}:{};
    if(st.rule==='guess')return st.target>=0?{from:[st.target]}:{};
    return{from:st.from,also:st.also,safe:st.safe,mines:st.mines};
  }

  /* practice fields: small, fair, and the same every time */
  const LESSON={classic:{W:7,H:9,M:11},hex:{W:7,H:9,M:11},wrap:{W:7,H:9,M:12},knight:{W:6,H:8,M:11}};
  /* pick the first practice field that teaches something: a modest first opening, flags to plant and several steps */
  const seedCache={};
  function lessonSeed(kind){
    if(seedCache[kind])return seedCache[kind];
    const c=LESSON[kind],start=((c.H/2)|0)*c.W+((c.W/2)|0);
    for(let k=0;k<200;k++){
      const seed='lesson-'+kind+'-'+k,r=MF.generateNow(kind,c.W,c.H,c.M,start,true,seed),g=r.g,num=MF.numbers(g,r.mine);
      const G={g,M:c.M,mine:r.mine,num,st:new Uint8Array(g.n),status:'play'};
      const o=new Uint8Array(g.n);MF.flood(g,num,r.mine,o,start);o.forEach((v,i)=>{if(v)G.st[i]=1});
      const first=o.reduce((a,b)=>a+b,0)/(g.n-c.M);if(first>.5||first<.15)continue;
      let steps=0,flags=0,chord=0,ok=false;
      for(;steps<200;steps++){let op=0;G.st.forEach(v=>op+=v===1);if(op===g.n-c.M){ok=true;break}
        const s=next(G,-1);if(s.rule==='guess'||s.rule==='none')break;if(!steps&&s.rule!=='single-mine')break;if(s.mines.length)flags++;if(s.chord)chord++;
        s.mines.forEach(x=>G.st[x]=2);for(const x of s.safe){const oo=G.st.map(v=>v===1?1:0);for(const[y]of MF.flood(g,num,r.mine,oo,x))if(G.st[y]!==2)G.st[y]=1}}
      if(ok&&steps>=6&&flags>=2&&chord>=1)return seedCache[kind]=seed;
    }
    return seedCache[kind]='lesson-'+kind+'-0';
  }
  const NUMS={
    classic:'Each number counts the mines in the 8 plots touching it, corners included.',
    hex:'Each number counts the mines in the 6 cells touching it.',
    wrap:'Each number counts the mines in the 8 plots around it, and the edges join up: a plot on the left edge touches the right edge, and the top touches the bottom. Drag the field to see it wrap around.',
    knight:"Each number counts the mines a chess knight's jump away: two plots in one direction, then one to the side. The plots right next to it don't count."
  };
  const RULES={
    classic:['Dig every plot that has no mine. Dig a mine and the game is over.','A number tells you how many of the 8 plots around it hide mines, diagonals included.','Flag plots you know are mines. A number with all its mines flagged can be tapped to dig the rest around it.'],
    hex:['Dig every cell that has no mine.','A number tells you how many of the 6 cells touching it hide mines.','With fewer neighbours, numbers are smaller and chains of logic run along the rows in three directions.'],
    wrap:['Dig every plot that has no mine.','Numbers count the 8 plots around them, and the field has no edges: the left side joins the right, the top joins the bottom.','Drag the field in any direction and it keeps going. The dashed line marks the real field; the darker copies are the same plots.'],
    knight:["Dig every plot that has no mine.","A number counts the mines on the plots a chess knight could jump to from it: up to 8 plots, two steps one way and one step sideways.","Plots right next to a number don't count. Hold a number to light up the plots it counts. A number on a light square and one on a dark square never count the same plots."]
  };
  const COMMON=['Tap to dig. Hold to plant a flag (or switch the bottom button to Flag, then tap).','Hold a dug number to light up the plots it counts.','Drag to move around the field. Pinch, or use + and −, to zoom.','With "No guessing", every field can be cleared by logic alone, and the Hint button can always show the next sure move.'];
  return{next,say,marks,LESSON,lessonSeed,NUMS,RULES,COMMON};
})();
