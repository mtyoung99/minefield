/* Small helpers and saved settings shared by every screen. */
const $=id=>document.getElementById(id);
const fmt=t=>{t=Math.max(0,Math.floor(t));const h=(t/3600)|0,m=((t%3600)/60)|0,s=t%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')};
const gid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>Number(x).toLocaleString('en-US');
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const today=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

/* ---------- options ---------- */
let OPT=Object.assign({theme:'meadow',nums:'color',bg:'',bgmove:true},store.get('mf-style-v1',{}));
let SO=Object.assign({sfx:true,music:true,vol:.4,mute:false},store.get('mf-sound-v1',{}));
let PLAY=Object.assign({coach:true,chord:true,vib:true,ng:true,size:{},cust:{},zoom:{}},store.get('mf-play-v1',{}));
const saveOPT=()=>store.set('mf-style-v1',OPT),saveSO=()=>store.set('mf-sound-v1',SO),savePLAY=()=>store.set('mf-play-v1',PLAY);
const SND_STYLE='calm';
