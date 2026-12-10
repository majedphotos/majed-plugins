// طبقة الكاميرا للعرض الحي: تتبع اليد والجسم (MediaPipe محلي) وتربطه بالمشاهد.
//  - المساعد: شخصية تطالعك وتتفاعل
//  - الأصابع: في مشهد القائمة، ١/٢/٣ أصابع تكشف النقاط. قبضة مرفوعة = المشهد التالي. إبهام فوق = احتفال
//  - المسك: قرصة (إبهام+سبابة) تمسك أي بطاقة أو رسمة، يدين تكبّر، ورمية سريعة تطيّرها
//  - المرآة: مشهد فيه "cam":"mirror" يرسم أفاتار يقلد حركتك
//  - تصويت القاعة: مشهد فيه "cam":"crowd" يقيس حركة يسار القاعة ضد يمينها
//  - الجزيئات: مشهد فيه "cam":"particles" — كف مفتوح يبعثرها، وقبضة تجمعها كلمة
//  - الستيك مان: صف شخصيات تحت، ينطون إذا نطيت، ويسمعون الأوامر: ناموا، اصحوا، نطوا، ارقصوا، صفقوا، سلموا، اقعدوا، اختفوا، ارجعوا، وقفوا
//  - التشريح (X أو مشهد "cam":"anatomy"): دائرة بالنص تبين العظام والأوتار والعضلات
//  - خلفية الكاميرا (V): المتحدث يطلع ورا الرسوم
import {FilesetResolver, GestureRecognizer, PoseLandmarker} from './mp/vision_bundle.mjs';

const BASE = new URL('./mp/', import.meta.url).href;
const q = s => document.querySelector(s);
const LS = {get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}}, set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const ACC = '#3E63DD';
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const lerp = (a,b,t)=>a+(b-a)*t;

const S = {on:false, loading:false, ar:false, buddy:LS.get('cam_buddy')!=='0', mode:'', hands:new Map(), pose:null, poseT:0, lastSeen:0, fps:0, err:''};
let video, cv, ctx, W=0, H=0, dpr=1, gest=null, pose=null, stream=null, lastVT=-1, frameN=0, fpsT=0, fpsN=0;
let nextCool=0, thumbCool=0;

/* ---------- الواجهة ---------- */
const css = document.createElement('style');
css.textContent = `
#camVid{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1);z-index:-1;opacity:0;transition:opacity .6s;filter:brightness(.45) saturate(.9);pointer-events:none}
body.cam-ar #camVid{opacity:1}
body.cam-ar{--ink:#ffffff;--mute:#dfe1ec;--dim:#a9adc2;--line:rgba(255,255,255,.28);--land:rgba(255,255,255,.16);background:#000}
body.cam-ar .hero{background:rgba(0,0,0,.6)}
body.cam-ar .dock button,body.cam-ar .dock input,body.cam-ar .dock textarea,body.cam-ar .dock select,body.cam-ar .dock .panel{color:#14141a}
#camCv{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:8}
#camMsg{position:fixed;inset-block-start:80px;inset-inline:0;margin:auto;width:fit-content;max-width:90vw;padding:8px 16px;border-radius:999px;background:#fff;border:1px solid #f0b4ae;color:#b42318;font-size:14px;z-index:9}
.dock select#camSel{font:inherit;font-size:14px;padding:8px 10px;border-radius:999px;border:1px solid var(--line);background:#fff;max-width:220px}
body.cam-xr .zone{opacity:0;transition:opacity .4s}
body.cam-xr #camVid{filter:none}
body.cam-px .zone{opacity:0;transition:opacity .4s}
.cam-held{filter:drop-shadow(0 18px 30px rgba(62,99,221,.45))}
.wg.crowd{flex-basis:80vw;gap:2.4vh;direction:ltr}
.crowd h3{font-family:var(--display);font-size:clamp(24px,3.4vw,58px);margin:0;direction:rtl;text-align:center;font-weight:600}
.crowd .cols{display:flex;gap:6vw;align-items:flex-end;justify-content:center;flex:1;min-height:0;width:100%}
.crowd .col{display:flex;flex-direction:column;align-items:center;gap:1.2vh;width:26vw;height:100%}
.crowd .tube{flex:1;min-height:12vh;width:100%;border-radius:28px;background:var(--land);overflow:hidden;display:flex;align-items:flex-end;border:2px solid var(--line)}
.crowd .fill{width:100%;height:0%;border-radius:26px 26px 0 0;transition:height .25s ease-out,box-shadow .15s}
.crowd .col b{font-family:var(--display);font-size:clamp(22px,2.8vw,48px);direction:rtl}
.crowd .col small{font-size:clamp(13px,1.2vw,20px);color:var(--mute);direction:rtl}
.crowd .col.win .tube{border-color:#30A46C;box-shadow:0 0 0 6px rgba(48,164,108,.25)}
.crowd .clock{font-family:var(--display);font-size:clamp(20px,2.4vw,40px);color:var(--accent);direction:rtl;min-height:1.4em}
`;
document.head.append(css);

video = document.createElement('video'); video.id='camVid'; video.muted=true; video.playsInline=true; video.autoplay=true;
cv = document.createElement('canvas'); cv.id='camCv';
const msgEl = document.createElement('div'); msgEl.id='camMsg'; msgEl.hidden=true;
document.body.append(video, cv, msgEl);
ctx = cv.getContext('2d');
function resize(){ dpr=Math.min(2,window.devicePixelRatio||1); W=innerWidth; H=innerHeight; cv.width=W*dpr; cv.height=H*dpr; }
addEventListener('resize',resize); resize();
function msg(t){ S.err=t||''; msgEl.textContent=t||''; msgEl.hidden=!t; }

const dock = q('#dock');
const camBtn = document.createElement('button'); camBtn.type='button'; camBtn.id='camBtn'; camBtn.textContent='تشغيل الكاميرا';
const arBtn = document.createElement('button'); arBtn.type='button'; arBtn.id='arBtn'; arBtn.textContent='خلفية الكاميرا'; arBtn.hidden=true;
const camSel = document.createElement('select'); camSel.id='camSel'; camSel.hidden=true;
if(dock) dock.insertBefore(camSel, dock.firstChild), dock.insertBefore(arBtn, dock.firstChild), dock.insertBefore(camBtn, dock.firstChild);
camBtn.onclick = ()=> S.on ? stop() : start();
arBtn.onclick = ()=> setAR(!S.ar);
camSel.onchange = ()=>{ LS.set('cam_dev',camSel.value); if(S.on) openStream(camSel.value); };
document.addEventListener('keydown',e=>{
  if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  const k=e.key.toLowerCase();
  if(k==='k') camBtn.click();
  if(k==='v') setAR(!S.ar);
  if(k==='n'){ men.on=!men.on; LS.set('cam_men',men.on?'1':'0'); }
  if(k==='x'){ S.xray=!S.xray; if(S.xray&&!S.ar) setAR(true); }
  if(k==='b'){ S.buddy=!S.buddy; LS.set('cam_buddy',S.buddy?'1':'0'); }
});
function setAR(on){ S.ar=!!on; document.body.classList.toggle('cam-ar',S.ar&&S.on); arBtn.textContent=S.ar?'إخفاء الخلفية':'خلفية الكاميرا'; }

/* ---------- الكاميرا والنماذج ---------- */
async function loadModels(){
  if(gest&&pose) return;
  const fs = await FilesetResolver.forVisionTasks(BASE+'wasm');
  const mkG = d=>GestureRecognizer.createFromOptions(fs,{baseOptions:{modelAssetPath:BASE+'gesture_recognizer.task',delegate:d},runningMode:'VIDEO',numHands:2,minHandPresenceConfidence:.4,minTrackingConfidence:.4});
  const mkP = d=>PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:BASE+'pose_landmarker_lite.task',delegate:d},runningMode:'VIDEO',numPoses:1});
  try{ gest=await mkG('GPU'); }catch(e){ gest=await mkG('CPU'); }
  try{ pose=await mkP('GPU'); }catch(e){ pose=await mkP('CPU'); }
}
async function openStream(deviceId){
  if(stream) stream.getTracks().forEach(t=>t.stop());
  const v={width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}};
  if(deviceId) v.deviceId={exact:deviceId};
  stream = await navigator.mediaDevices.getUserMedia({video:v,audio:false});
  video.srcObject=stream; await video.play().catch(()=>{});
  return stream.getVideoTracks()[0];
}
async function listCams(cur){
  const devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
  camSel.innerHTML='';
  devs.forEach(d=>{ const o=document.createElement('option'); o.value=d.deviceId; o.textContent=d.label||'كاميرا'; camSel.append(o); });
  if(cur) camSel.value=cur;
  camSel.hidden=devs.length<2;
  return devs;
}
async function start(){
  if(S.on||S.loading) return;
  S.loading=true; camBtn.textContent='جاري التحميل…'; msg('');
  try{
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia) throw new Error('المتصفح ما يدعم الكاميرا. افتح الصفحة في كروم على localhost');
    let track = await openStream(LS.get('cam_dev')||undefined).catch(()=>openStream());
    let cur = track.getSettings().deviceId;
    const devs = await listCams(cur);
    // لو ما اختار المستخدم كاميرا من قبل، الأوزمو له الأولوية
    if(!LS.get('cam_dev')){
      const osmo = devs.find(d=>/osmo|pocket/i.test(d.label));
      if(osmo && osmo.deviceId!==cur){ track=await openStream(osmo.deviceId); cur=osmo.deviceId; camSel.value=cur; }
    }
    await loadModels();
    S.on=true; camBtn.textContent='إيقاف الكاميرا'; arBtn.hidden=false; setAR(S.ar);
    S.lastSeen=performance.now(); buddy.say('جاهز!',1800);
  }catch(e){
    const n=e&&e.name;
    msg(n==='NotAllowedError'?'الكاميرا مرفوضة: اسمح لها من أيقونة القفل جنب العنوان':n==='NotFoundError'?'ما لقيت كاميرا موصولة':'الكاميرا ما اشتغلت: '+(e&&e.message||e));
    camBtn.textContent='تشغيل الكاميرا';
  }
  S.loading=false;
}
function stop(){
  S.on=false; if(stream) stream.getTracks().forEach(t=>t.stop()); stream=null; video.srcObject=null;
  S.hands.clear(); S.pose=null; releaseAll(); document.body.classList.remove('cam-ar','cam-px','cam-xr');
  camBtn.textContent='تشغيل الكاميرا'; arBtn.hidden=true; camSel.hidden=true; ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cv.width,cv.height);
}

/* ---------- القياسات ---------- */
function aspect(){ return (video.videoWidth||16)/(video.videoHeight||9); }
function toScreen(l){
  const vw=video.videoWidth||16, vh=video.videoHeight||9, sc=Math.max(W/vw,H/vh), dw=vw*sc, dh=vh*sc;
  return {x:(W-dw)/2+(1-l.x)*dw, y:(H-dh)/2+l.y*dh};
}
function dist(a,b){ return Math.hypot((a.x-b.x)*aspect(), a.y-b.y); }
const dist2=dist, dist3=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
function countFingers(l,D){
  const dist=D||dist2; let n=0;
  [[8,6],[12,10],[16,14],[20,18]].forEach(([t,p])=>{ if(dist(l[t],l[0])>dist(l[p],l[0])*1.12) n++; });
  if(dist(l[4],l[17])>dist(l[2],l[17])*1.18) n++;
  return n;
}
function shoulderY(){ const p=S.pose; if(p&&p[11]&&p[12]&&(p[11].visibility||0)>.4) return (p[11].y+p[12].y)/2; return 0.52; }

function ingest(g,p,now){
  if(p&&p.landmarks){ S.pose=p.landmarks[0]||null; S.poseT=now; menPose(now); }
  else if(now-S.poseT>600) S.pose=null;
  const seen=new Set();
  const L=(g&&g.landmarks)||[];
  L.forEach((lm,i)=>{
    let key=((g.handedness&&g.handedness[i]&&g.handedness[i][0]&&g.handedness[i][0].categoryName)||'H');
    if(seen.has(key)) key+=i; seen.add(key);
    let h=S.hands.get(key);
    if(!h){ h={key,x:0,y:0,pinch:false,intent:'',t0:now,fired:false,trail:[],vx:0,vy:0,born:now}; S.hands.set(key,h); h.fresh=true; }
    const ge=g.gestures&&g.gestures[i]&&g.gestures[i][0];
    h.name=ge&&ge.score>.5?ge.categoryName:''; h.lm=lm; h.seen=now;
    // القياس بالإحداثيات الثلاثية (بالمتر) إذا متوفرة: ما يتأثر بزاوية اليد ولا بعدها عن الكاميرا
    const wl=g.worldLandmarks&&g.worldLandmarks[i], M=wl||lm, DD=wl?dist3:dist;
    const ratio=DD(M[4],M[8])/Math.max(1e-6,DD(M[0],M[9]));
    // القبضة تقرّب الإبهام من السبابة مثل القرصة، فنشترط إن السبابة ممدودة قدام الكف وإنها مو قبضة
    const reach=DD(M[8],M[0])>DD(M[5],M[0])*1.12;
    const raw = reach && h.name!=='Closed_Fist' && (h.pinch ? ratio<(wl?.52:.45) : ratio<(wl?.3:.27));
    // المسكة ما تنفك من فريم واحد غلط: لازم ١٢٠ مللي ثانية متواصلة بدون قرصة
    if(raw){ h.pinch=true; h.offT=0; } else if(h.pinch){ if(!h.offT) h.offT=now; if(now-h.offT>120||h.name==='Closed_Fist') h.pinch=false; }
    h.count=countFingers(M,DD);
    h.raised = lm[0].y < shoulderY()+.04;
    const tip=toScreen(h.pinch?{x:(lm[4].x+lm[8].x)/2,y:(lm[4].y+lm[8].y)/2}:lm[8]);
    const px=h.x, py=h.y, k=h.fresh?1:clamp(Math.hypot(tip.x-h.x,tip.y-h.y)/45,.3,.9);   // هادي = ثابت، سريع = بدون تأخير
    h.x=lerp(h.x,tip.x,k); h.y=lerp(h.y,tip.y,k); h.fresh=false;
    const dt=Math.max(8,now-(h.pt||now-33)); h.vx=lerp(h.vx,(h.x-px)/dt,.5); h.vy=lerp(h.vy,(h.y-py)/dt,.5); h.pt=now;
    h.span=dist(lm[0],lm[9])*Math.max(W,H)*.9;
    h.trail.push({x:h.x,y:h.y,t:now}); if(h.trail.length>14) h.trail.shift();
  });
  for(const [k,h] of S.hands) if(now-h.seen>((h.grab||h.man)?450:260)){ release(h,false); menDrop(h,false); S.hands.delete(k); }
  if(S.pose||S.hands.size) S.lastSeen=now;
}

/* ---------- المسك والرمي ---------- */
const flying=new Set();
function gstate(el){ return el._g||(el._g={x:0,y:0,s:1,vx:0,vy:0}); }
function paint(el){ const g=el._g; el.style.translate=g.x.toFixed(1)+'px '+g.y.toFixed(1)+'px'; el.style.scale=g.s.toFixed(3); }
function grabTarget(x,y){
  // لو الإصبع مو فوق العنصر بالضبط، ندوّر حوله
  let t=grabAt(x,y); if(t) return t;
  for(const r of [36,72]) for(let a=0;a<8;a++){ t=grabAt(x+Math.cos(a*Math.PI/4)*r,y+Math.sin(a*Math.PI/4)*r); if(t) return t; }
  return null;
}
function grabAt(x,y){
  for(const e of document.elementsFromPoint(x,y)){
    if(!e.closest||e.closest('#dock')||e.closest('#hero')) continue;
    const t=e.closest('.card')||e.closest('.reel')||e.closest('.wg');
    if(t&&!t.classList.contains('poll')&&!t.classList.contains('crowd')) return t;
  }
  return null;
}
function release(h,canThrow){
  const el=h.grab; if(!el) return; h.grab=null;
  const stillHeld=[...S.hands.values()].some(o=>o!==h&&o.grab===el);
  if(stillHeld) return;
  el.classList.remove('cam-held');
  const g=el._g, sp=Math.hypot(h.vx,h.vy);
  if(canThrow&&sp>1.1){ g.vx=h.vx; g.vy=h.vy; flying.add(el); }
}
function releaseAll(){ for(const h of S.hands.values()) release(h,false); }
function grabStep(now,dt){
  const hs=[...S.hands.values()];
  hs.forEach(h=>{
    if(h.pinch&&!h.grab&&!h.man&&!h.wasPinch&&!S.xray){
      const mm=menPick(h.x,h.y);
      if(mm){ h.man=mm; mm.held=h; mm.surf=null; mm.srx=undefined; mm.air=false; mm.state='idle'; h.lastPinch=now; buddy.mood('wow',900); }
      const t=mm?null:grabTarget(h.x,h.y);
      if(t){ const g=gstate(t); flying.delete(t); h.grab=t; h.ox=h.x-g.x; h.oy=h.y-g.y; t.classList.add('cam-held'); t.style.zIndex=3; t.style.transition='none'; t.style.visibility=''; h.lastPinch=now; buddy.mood('wow',900); }
    }
    if(!h.pinch&&h.grab) release(h,true);
    if(!h.pinch&&h.man) menDrop(h,true);
    if(h.pinch) h.lastPinch=now;
    h.wasPinch=h.pinch;
  });
  const done=new Set();
  hs.forEach(h=>{
    const el=h.grab; if(!el||done.has(el)) return; done.add(el);
    const pair=hs.filter(o=>o.grab===el), g=el._g;
    if(pair.length===2){
      const [a,b]=pair, d=Math.hypot(a.x-b.x,a.y-b.y), mx=(a.x+b.x)/2, my=(a.y+b.y)/2;
      if(!el._two){ el._two={d,s:g.s,ox:mx-g.x,oy:my-g.y}; }
      g.s=clamp(el._two.s*d/Math.max(40,el._two.d),.4,3.2); g.x=mx-el._two.ox; g.y=my-el._two.oy;
    }else{
      if(el._two){ el._two=null; h.ox=h.x-g.x; h.oy=h.y-g.y; }
      g.x=h.x-h.ox; g.y=h.y-h.oy;
    }
    paint(el);
  });
  for(const el of flying){
    const g=el._g; if(!el.isConnected){ flying.delete(el); continue; }
    g.x+=g.vx*dt; g.y+=g.vy*dt; g.vy+=0.0012*dt; g.vx*=.995; paint(el);
    const r=el.getBoundingClientRect();
    if(r.right<-80||r.left>W+80||r.top>H+80||r.bottom<-200){ el.style.visibility='hidden'; flying.delete(el); }
  }
}

/* ---------- الإيماءات: أصابع، قبضة، إبهام ---------- */
const HOLD={n:480,fist:750,thumb:700};
function listRec(){ try{ const L=wgs.get('list'); return L&&L.deckItems&&L.deckItems.length?L:null; }catch(e){ return null; } }
function gestureStep(now){
  for(const h of S.hands.values()){
    let intent='';
    const busy=h.pinch||h.grab||now-(h.lastPinch||0)<700||now-h.born<350;
    if(h.raised&&!busy&&!S.xray){
      if(h.name==='Closed_Fist'){ if(S.mode!=='particles') intent='fist'; }
      else if(h.name==='Thumb_Up') intent='thumb';
      else if(listRec()&&h.count>=1&&h.count<=5) intent='n'+h.count;
    }
    if(intent!==h.intent){ h.intent=intent; h.t0=now; h.fired=false; }
    const dur=intent==='fist'?HOLD.fist:intent==='thumb'?HOLD.thumb:HOLD.n;
    h.prog=intent&&!h.fired?clamp((now-h.t0)/dur,0,1):0;
    if(intent&&!h.fired&&now-h.t0>=dur){ h.fired=true; fire(intent,now); }
  }
}
function fire(intent,now){
  if(intent==='fist'){
    if(now<nextCool||typeof DECK==='undefined'||!DECK) return; nextCool=now+1800;
    const hero=q('#hero'); if(hero) hero.classList.add('gone');
    window.fireScene(Math.min(cursor+1,DECK.scenes.length-1));
  }else if(intent==='thumb'){
    if(now<thumbCool) return; thumbCool=now+5000;
    try{ confetti(); }catch(e){} buddy.mood('wow',1500); buddy.say('كفو!',1500);
  }else if(intent[0]==='n'){
    const L=listRec(); if(!L) return; const n=Math.min(+intent.slice(1),L.deckItems.length);
    for(let i=1;i<=n;i++) fillSlot(i,L.deckItems[i-1]);
    buddy.say(String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]),1200);
  }
}

/* ---------- المساعد ---------- */
const buddy={ex:0,ey:0,jump:0,jv:0,moodName:'idle',moodT:0,wave:0,blinkT:0,bubble:'',bubbleT:0,greetT:0,
  mood(m,ms){ this.moodName=m; this.moodT=performance.now()+ms; },
  say(t,ms){ this.bubble=t; this.bubbleT=performance.now()+ms; },
  hop(){ if(this.jump===0) this.jv=-0.9; }
};
function buddyStep(now,dt){
  const R=Math.min(W,H)*.075, bx=R*1.9, by=H-R*1.7;
  let tx=W/2, ty=H*.4, has=false;
  const hs=[...S.hands.values()]; const up=hs.find(h=>h.raised)||hs[0];
  if(up){ tx=up.x; ty=up.y; has=true; }
  else if(S.pose&&S.pose[0]){ const n=toScreen(S.pose[0]); tx=n.x; ty=n.y; has=true; }
  const asleep=S.on&&now-S.lastSeen>4000;
  if(!has&&!asleep){ tx=W/2+Math.sin(now/1700)*W*.2; ty=H*.45; }
  const a=Math.atan2(ty-by,tx-bx), m=clamp(Math.hypot(tx-bx,ty-by)/(W*.5),0,1);
  buddy.ex=lerp(buddy.ex,Math.cos(a)*m,.18); buddy.ey=lerp(buddy.ey,Math.sin(a)*m,.18);
  buddy.jv+=0.004*dt; buddy.jump=Math.min(0,buddy.jump+buddy.jv*dt); if(buddy.jump===0) buddy.jv=0;
  const waving=hs.some(h=>h.raised&&h.name==='Open_Palm'&&!h.pinch);
  buddy.wave=lerp(buddy.wave,waving?1:0,.15);
  if(waving&&now>buddy.greetT){ buddy.greetT=now+9000; buddy.say('هلا والله!',1600); buddy.hop(); }
  if(now>buddy.moodT) buddy.moodName=asleep?'sleep':'idle';
  return {R,bx,by,asleep};
}
function drawBuddy(now,b){
  const {R,bx}=b, by=b.by+buddy.jump*R*1.4, sq=1+Math.min(0,buddy.jump)*-.12;
  ctx.save(); ctx.translate(bx,by); ctx.rotate(buddy.ex*.12);
  // ظل
  ctx.fillStyle='rgba(20,20,26,.12)'; ctx.beginPath(); ctx.ellipse(0,R*1.02-buddy.jump*R*1.4,R*.8,R*.14,0,0,7); ctx.fill();
  // ذراع
  const wv=buddy.wave, sw=Math.sin(now/110)*.5*wv;
  ctx.strokeStyle=ACC; ctx.lineWidth=R*.2; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(R*.7,R*.1); const hx=R*(1.05+.35*wv)*Math.cos(-.2-1.1*wv+sw), hy=R*(1.05+.35*wv)*Math.sin(-.2-1.1*wv+sw)+R*.3; ctx.lineTo(hx,hy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-R*.7,R*.1); ctx.lineTo(-R*1.05,R*.45); ctx.stroke();
  // الجسم
  ctx.fillStyle=ACC; ctx.beginPath(); ctx.ellipse(0,0,R/sq,R*sq,0,0,7); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.16)'; ctx.beginPath(); ctx.ellipse(-R*.3,-R*.45,R*.4,R*.22,-.5,0,7); ctx.fill();
  // العيون
  const blink=(now%4200)<130, sleep=buddy.moodName==='sleep', wow=buddy.moodName==='wow';
  [-1,1].forEach(s=>{
    const cx=s*R*.34+buddy.ex*R*.1, cy=-R*.12+buddy.ey*R*.08, er=R*(wow?.27:.23);
    if(sleep||blink){ ctx.strokeStyle='#fff'; ctx.lineWidth=R*.07; ctx.beginPath(); ctx.arc(cx,cy,er*.7,.15*Math.PI,.85*Math.PI); ctx.stroke(); return; }
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.ellipse(cx,cy,er,er*1.12,0,0,7); ctx.fill();
    ctx.fillStyle='#14141a'; ctx.beginPath(); ctx.arc(cx+buddy.ex*er*.5,cy+buddy.ey*er*.55,er*.48,0,7); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(cx+buddy.ex*er*.5-er*.15,cy+buddy.ey*er*.55-er*.18,er*.14,0,7); ctx.fill();
  });
  // الفم
  ctx.strokeStyle='#fff'; ctx.fillStyle='#14141a'; ctx.lineWidth=R*.07;
  if(wow){ ctx.beginPath(); ctx.ellipse(buddy.ex*R*.1,R*.42,R*.13,R*.17,0,0,7); ctx.fill(); }
  else if(!sleep){ ctx.beginPath(); ctx.arc(buddy.ex*R*.1,R*.28,R*.24,.18*Math.PI,.82*Math.PI); ctx.stroke(); }
  ctx.restore();
  // الفقاعة
  const txt=sleep?'z z z':(now<buddy.bubbleT?buddy.bubble:'');
  if(txt){
    ctx.save(); ctx.font='600 '+Math.round(R*.42)+'px "Readex Pro","IBM Plex Sans Arabic",sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.direction='rtl';
    const tw=ctx.measureText(txt).width+R*.7, th=R*.8, x=bx+R*1.5, y=by-R*1.35;
    ctx.fillStyle='#fff'; ctx.strokeStyle='#e3e4ea'; ctx.lineWidth=2; ctx.beginPath(); ctx.roundRect(x-tw/2,y-th/2,tw,th,th/2); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#14141a'; ctx.fillText(txt,x,y+1); ctx.restore();
  }
}

/* ---------- الأفاتار (المرآة) ---------- */
function drawAvatar(){
  const p=S.pose; if(!p) return;
  const P=i=>(p[i]&&(p[i].visibility===undefined||p[i].visibility>.35))?toScreen(p[i]):null;
  const ls=P(11), rs=P(12); if(!ls||!rs) return;
  const sw=Math.hypot(ls.x-rs.x,ls.y-rs.y), lw=sw*.3;
  const colA=S.ar?'rgba(62,99,221,.92)':ACC, colB=S.ar?'rgba(18,165,148,.92)':'#12A594';
  ctx.save(); ctx.lineCap='round'; ctx.lineJoin='round';
  if(S.ar){ ctx.shadowColor='rgba(120,160,255,.9)'; ctx.shadowBlur=30; }
  const seg=(a,b,c,w)=>{ const A=P(a),B=P(b); if(!A||!B) return; ctx.strokeStyle=c; ctx.lineWidth=w||lw; ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke(); };
  seg(23,25,colB); seg(25,27,colB); seg(24,26,colB); seg(26,28,colB);
  const lh=P(23), rh=P(24);
  ctx.fillStyle=colA; ctx.strokeStyle=colA; ctx.lineWidth=lw;
  ctx.beginPath(); ctx.moveTo(ls.x,ls.y); ctx.lineTo(rs.x,rs.y);
  if(lh&&rh){ ctx.lineTo(rh.x,rh.y); ctx.lineTo(lh.x,lh.y); } else { ctx.lineTo(rs.x,rs.y+sw*1.4); ctx.lineTo(ls.x,ls.y+sw*1.4); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  seg(11,13,colA); seg(13,15,colA); seg(12,14,colA); seg(14,16,colA);
  [15,16].forEach(i=>{ const h=P(i); if(h){ ctx.fillStyle='#F5C518'; ctx.beginPath(); ctx.arc(h.x,h.y,lw*.75,0,7); ctx.fill(); } });
  const n=P(0);
  if(n){
    const hr=sw*.48, hy=n.y-hr*.1;
    ctx.fillStyle=colA; ctx.beginPath(); ctx.arc(n.x,hy,hr,0,7); ctx.fill();
    ctx.shadowBlur=0;
    const le=P(2), re=P(5), tilt=le&&re?Math.atan2(le.y-re.y,le.x-re.x):0;
    ctx.translate(n.x,hy); ctx.rotate(tilt);
    [-1,1].forEach(s=>{ ctx.fillStyle='#fff'; ctx.beginPath(); ctx.ellipse(s*hr*.36,-hr*.12,hr*.2,hr*.26,0,0,7); ctx.fill(); ctx.fillStyle='#14141a'; ctx.beginPath(); ctx.arc(s*hr*.36,-hr*.08,hr*.1,0,7); ctx.fill(); });
    const lm=p[9], rm=p[10]; const open=lm&&rm?clamp((dist(p[0],{x:(lm.x+rm.x)/2,y:(lm.y+rm.y)/2})-.02)*8,0,1):0;
    ctx.strokeStyle='#fff'; ctx.lineWidth=hr*.09; ctx.beginPath(); ctx.arc(0,hr*.22,hr*.34,.15*Math.PI,.85*Math.PI); ctx.stroke();
  }
  ctx.restore();
}

/* ---------- تصويت القاعة بالحركة ---------- */
const mc=document.createElement('canvas'); mc.width=64; mc.height=36; const mctx=mc.getContext('2d',{willReadFrequently:true});
let prevGray=null; const crowd={node:null,phase:'',t0:0,secs:8,lvl:[0,0],score:[0,0],last:0,test:null};
function motion(now){
  let l0,l1;
  if(crowd.test){ [l0,l1]=crowd.test; }
  else{
    if(!video.videoWidth) return;
    mctx.drawImage(video,0,0,64,36); const d=mctx.getImageData(0,0,64,36).data, g=new Uint8Array(64*36);
    let a=0,b=0;
    for(let i=0,j=0;i<d.length;i+=4,j++){ g[j]=(d[i]*3+d[i+1]*6+d[i+2])/10; if(prevGray&&Math.abs(g[j]-prevGray[j])>24){ if((j%64)<32) b++; else a++; } }
    prevGray=g; l0=a/(32*36); l1=b/(32*36);   // الصورة معكوسة: يسار الشاشة = يمين الصورة
  }
  crowd.lvl[0]=lerp(crowd.lvl[0],l0,.35); crowd.lvl[1]=lerp(crowd.lvl[1],l1,.35);
  const dt=Math.min(100,now-(crowd.last||now)); crowd.last=now;
  if(crowd.phase==='run'){ crowd.score[0]+=l0*dt; crowd.score[1]+=l1*dt; }
}
function startCrowd(cfg){
  cfg=cfg||{}; const opts=(Array.isArray(cfg.options)&&cfg.options.length>=2?cfg.options:['يسار القاعة','يمين القاعة']).slice(0,2).map(x=>String(x).slice(0,40));
  const node=el('div','wg crowd'); node.append(el('h3','',String(cfg.question||'أي جهة أقوى؟').slice(0,120)));
  const clock=el('div','clock',''); node.append(clock);
  const cols=el('div','cols'); const colors=['#3E63DD','#F76B15'];
  const parts=opts.map((o,i)=>{ const c=el('div','col'); const tube=el('div','tube'), fill=el('div','fill'); fill.style.background=colors[i]; tube.append(fill); c.append(tube,el('b','',o),el('small','',i===0?'← يسار القاعة':'يمين القاعة →')); cols.append(c); return {c,fill}; });
  node.append(cols);
  const rec=mount('crowd','crowd',node,{summary:'تصويت القاعة'});
  Object.assign(crowd,{node,phase:'ready',t0:performance.now(),secs:clamp(+cfg.seconds||8,3,30),score:[0,0],lvl:[0,0],last:0,parts,clock,doneT:0});
  rec.cleanup=()=>{ if(crowd.node===node){ crowd.node=null; crowd.phase=''; } };
}
function crowdStep(now){
  if(!crowd.node) return;
  const t=(now-crowd.t0)/1000, ar=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
  if(crowd.phase==='ready'){
    crowd.clock.textContent=S.on||crowd.test?'استعدوا… '+ar(Math.max(1,3-Math.floor(t))):'شغّل الكاميرا (K) ووجّهها للجمهور';
    if((S.on||crowd.test)&&t>=3){ crowd.phase='run'; crowd.t0=now; crowd.score=[0,0]; }
    if(!S.on&&!crowd.test) crowd.t0=now;
  }else if(crowd.phase==='run'){
    crowd.clock.textContent='لوّحوا! '+ar(Math.max(0,Math.ceil(crowd.secs-t)));
    if(t>=crowd.secs){
      crowd.phase='done'; const [a,b]=crowd.score, tie=Math.abs(a-b)<=Math.max(a,b)*.04;
      crowd.clock.textContent=tie?'تعادل!':'الفايز: '+crowd.parts[a>b?0:1].c.querySelector('b').textContent;
      if(!tie){ crowd.parts[a>b?0:1].c.classList.add('win'); try{ confetti(); }catch(e){} buddy.hop(); }
    }
  }
  const tot=crowd.score[0]+crowd.score[1];
  crowd.parts.forEach((p,i)=>{
    const share=tot>0?crowd.score[i]/tot:0, live=clamp(crowd.lvl[i]*6,0,1);
    p.fill.style.height=(crowd.phase==='ready'?live*35:8+share*92).toFixed(1)+'%';
    p.fill.style.boxShadow=crowd.phase==='run'?'0 0 '+(live*60).toFixed(0)+'px '+p.fill.style.background:'none';
  });
}

/* ---------- وضع التشريح: دائرة بالنص، اللي يدخلها تبين عظامه وأوتاره وعضلاته (رسم توضيحي) ---------- */
const XL=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function xbone(a,b,w){
  const A=XL(a,b,.09), B=XL(a,b,.91);
  ctx.strokeStyle='rgba(232,244,255,.96)'; ctx.fillStyle='rgba(232,244,255,.96)'; ctx.lineWidth=w; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke();
  ctx.beginPath(); ctx.arc(A.x,A.y,w*.72,0,6.29); ctx.arc(B.x,B.y,w*.66,0,6.29); ctx.fill();
  ctx.strokeStyle='rgba(120,170,210,.55)'; ctx.lineWidth=Math.max(1,w*.22); ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke();
}
const XLAB=[];
function xlabel(pt,text,dx,dy,fs){ XLAB.push([pt,text,dx,dy,fs]); }
function xlabelDraw(pt,text,dx,dy,fs){
  const ex=pt.x+dx, ey=pt.y+dy; ctx.save();
  ctx.strokeStyle='rgba(120,220,255,.9)'; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(pt.x,pt.y); ctx.lineTo(ex,ey); ctx.stroke();
  ctx.fillStyle='#7fe0ff'; ctx.beginPath(); ctx.arc(pt.x,pt.y,3.5,0,6.29); ctx.fill();
  ctx.font='600 '+fs+'px "Readex Pro","IBM Plex Sans Arabic",sans-serif'; ctx.direction='rtl'; ctx.textBaseline='middle'; ctx.textAlign=dx<0?'right':'left';
  const tw=ctx.measureText(text).width, px=fs*.45, x0=dx<0?ex-tw-px*2:ex;
  ctx.fillStyle='rgba(3,14,34,.85)'; ctx.beginPath(); ctx.roundRect(x0,ey-fs*.8,tw+px*2,fs*1.6,fs*.5); ctx.fill();
  ctx.fillStyle='#eaf6ff'; ctx.fillText(text,dx<0?ex-px:ex+px,ey+1); ctx.restore();
}
function xrayHand(P,label){
  const s=Math.hypot(P[0].x-P[9].x,P[0].y-P[9].y)||1, bw=s*.085;
  const u={x:(P[0].x-P[9].x)/s,y:(P[0].y-P[9].y)/s}; let n={x:P[5].x-P[17].x,y:P[5].y-P[17].y}; const nl=Math.hypot(n.x,n.y)||1; n={x:n.x/nl,y:n.y/nl};
  const off=(p,a,b)=>({x:p.x+u.x*a*s+n.x*b*s,y:p.y+u.y*a*s+n.y*b*s});
  const CH=[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
  // ظل اللحم: يغمّق اليد عشان العظام تبرز
  ctx.save(); ctx.shadowBlur=0; ctx.strokeStyle='rgba(5,20,46,.62)'; ctx.fillStyle='rgba(5,20,46,.62)'; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.lineWidth=s*.62; ctx.beginPath(); ctx.moveTo(P[0].x,P[0].y); ctx.lineTo(off(P[0],1.95,0).x,off(P[0],1.95,0).y); ctx.stroke();
  ctx.lineWidth=s*.25; ctx.beginPath(); CH.forEach(ch=>{ ctx.moveTo(P[0].x,P[0].y); ch.forEach(i=>ctx.lineTo(P[i].x,P[i].y)); }); ctx.stroke();
  ctx.beginPath(); [0,1,5,9,13,17].forEach((i,j)=>j?ctx.lineTo(P[i].x,P[i].y):ctx.moveTo(P[i].x,P[i].y)); ctx.closePath(); ctx.fill(); ctx.restore();
  // الساعد: الكعبرة (جهة الإبهام) والزند
  const fa=[off(P[0],.14,.17),off(P[0],1.9,.2),off(P[0],.14,-.17),off(P[0],1.9,-.2)];
  // عضلات الساعد
  ctx.strokeStyle='rgba(205,60,70,.38)'; ctx.lineWidth=s*.2; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(off(P[0],.5,.3).x,off(P[0],.5,.3).y); ctx.lineTo(off(P[0],1.8,.38).x,off(P[0],1.8,.38).y); ctx.moveTo(off(P[0],.5,-.3).x,off(P[0],.5,-.3).y); ctx.lineTo(off(P[0],1.8,-.38).x,off(P[0],1.8,-.38).y); ctx.stroke();
  xbone(fa[0],fa[1],bw*1.25); xbone(fa[2],fa[3],bw*1.05);
  // عضلات الكف: الإبهام، الخنصر، وما بين عظام المشط
  ctx.fillStyle='rgba(205,60,70,.5)';
  const th=[P[0],P[1],P[2],XL(P[2],P[5],.55),XL(P[0],P[5],.5)]; ctx.beginPath(); th.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.closePath(); ctx.fill();
  const hy=[P[0],XL(P[0],P[17],.95),XL(P[17],P[13],.35),XL(P[0],P[13],.45)]; ctx.beginPath(); hy.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(205,60,70,.42)'; ctx.lineWidth=s*.075; ctx.beginPath();
  [[5,9],[9,13],[13,17]].forEach(([a,b])=>{ const p1=XL(XL(P[0],P[a],.5),XL(P[0],P[b],.5),.5), p2=XL(XL(P[0],P[a],.9),XL(P[0],P[b],.9),.5); ctx.moveTo(p1.x,p1.y); ctx.lineTo(p2.x,p2.y); }); ctx.stroke();
  // عظام الرسغ: صفين من أربع
  ctx.fillStyle='rgba(232,244,255,.94)';
  [[.07,.1],[.21,.105]].forEach(([t,r],row)=>[-.27,-.09,.09,.27].forEach((o,j)=>{ const c=XL(P[0],P[9],t); ctx.beginPath(); ctx.ellipse(c.x+n.x*o*s,c.y+n.y*o*s,s*r*.95,s*r*.75,Math.atan2(n.y,n.x)+(j+row)*.4,0,6.29); ctx.fill(); }));
  // المشط والسلاميات
  [5,9,13,17].forEach(m=>xbone(XL(P[0],P[m],.32),P[m],bw));
  xbone(P[1],P[2],bw); xbone(P[2],P[3],bw*.95); xbone(P[3],P[4],bw*.8);
  [5,9,13,17].forEach(m=>{ xbone(P[m],P[m+1],bw*.95); xbone(P[m+1],P[m+2],bw*.82); xbone(P[m+2],P[m+3],bw*.68); });
  // الأوتار: من الساعد لطرف كل إصبع
  ctx.strokeStyle='rgba(255,214,102,.8)'; ctx.lineWidth=Math.max(1.5,s*.022); ctx.lineJoin='round';
  [[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]].forEach((ch,f)=>{ const st=off(P[0],.9,(f-2)*.07); ctx.beginPath(); ctx.moveTo(st.x,st.y); const w0=off(P[0],.05,(f-2)*.1); ctx.lineTo(w0.x,w0.y); ch.forEach(i=>ctx.lineTo(P[i].x+n.x*s*.012,P[i].y+n.y*s*.012)); ctx.stroke(); });
  // الأوعية: شريان أحمر ووريد أزرق على جنبي كل إصبع
  ctx.save(); ctx.shadowBlur=0; ctx.lineWidth=Math.max(1.2,s*.016); ctx.lineJoin='round';
  [['rgba(255,90,90,.85)',.05],['rgba(90,150,255,.85)',-.05]].forEach(([c,o])=>{ ctx.strokeStyle=c; CH.forEach((ch,f)=>{ const st=off(P[0],1.2,(f-2)*.09+o); ctx.beginPath(); ctx.moveTo(st.x,st.y); const w0=off(P[0],.1,(f-2)*.13+o); ctx.lineTo(w0.x,w0.y); ch.forEach(i=>ctx.lineTo(P[i].x+n.x*s*o,P[i].y+n.y*s*o)); ctx.stroke(); }); });
  ctx.restore();
  // المفاصل
  ctx.fillStyle='rgba(110,220,255,.95)'; for(let i=1;i<21;i++){ ctx.beginPath(); ctx.arc(P[i].x,P[i].y,Math.max(2,s*.028),0,6.29); ctx.fill(); }
  if(label){
    const fs=clamp(Math.round(s*.15),13,26), sd=n.x>=0?1:-1, d=s*.95;
    xlabel(XL(P[6],P[7],.5),'السلاميات',sd*d,-s*.25,fs);
    xlabel(XL(P[0],P[9],.68),'عظام المشط',-sd*d*1.15,-s*.1,fs);
    xlabel(XL(P[0],P[9],.14),'عظام الرسغ',-sd*d*1.1,s*.2,fs);
    xlabel(XL(XL(P[1],P[2],.5),P[5],.3),'عضلات الإبهام',sd*d,s*.2,fs);
    xlabel(XL(P[13],P[14],.5),'الأوتار',-sd*d,-s*.45,fs);
    xlabel(XL(fa[0],fa[1],.55),'الكعبرة والزند',sd*d,s*.25,fs);
  }
}
function xrayBody(p){
  const P=i=>(p[i]&&(p[i].visibility===undefined||p[i].visibility>.45))?toScreen(p[i]):null;
  const ls=P(11), rs=P(12); if(!ls||!rs) return false;
  const w=Math.hypot(ls.x-rs.x,ls.y-rs.y), neck=XL(ls,rs,.5), lh=P(23), rh=P(24), hip=lh&&rh?XL(lh,rh,.5):{x:neck.x,y:neck.y+w*1.5}, bw=w*.085;
  // الجمجمة
  const nz=P(0); if(nz){ const r=w*.4, cy=nz.y-r*.15; ctx.strokeStyle='rgba(232,244,255,.95)'; ctx.lineWidth=bw*.7; ctx.fillStyle='rgba(232,244,255,.16)'; ctx.beginPath(); ctx.ellipse(nz.x,cy,r*.82,r,0,0,6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle='rgba(3,14,34,.9)'; [-1,1].forEach(sd=>{ ctx.beginPath(); ctx.ellipse(nz.x+sd*r*.34,cy-r*.08,r*.2,r*.17,0,0,6.29); ctx.fill(); }); ctx.beginPath(); ctx.moveTo(nz.x,cy+r*.12); ctx.lineTo(nz.x-r*.1,cy+r*.38); ctx.lineTo(nz.x+r*.1,cy+r*.38); ctx.fill();
    ctx.strokeStyle='rgba(232,244,255,.9)'; ctx.lineWidth=bw*.35; ctx.beginPath(); for(let t=-3;t<=3;t++){ ctx.moveTo(nz.x+t*r*.11,cy+r*.58); ctx.lineTo(nz.x+t*r*.11,cy+r*.76); } ctx.stroke(); }
  // العمود الفقري
  ctx.strokeStyle='rgba(232,244,255,.95)'; ctx.lineWidth=bw*1.5; ctx.lineCap='butt'; ctx.setLineDash([bw*.9,bw*.45]); ctx.beginPath(); ctx.moveTo(neck.x,neck.y-w*.18); ctx.lineTo(hip.x,hip.y); ctx.stroke(); ctx.setLineDash([]);
  // الأضلاع
  ctx.lineWidth=bw*.55; ctx.lineCap='round';
  for(let k=0;k<7;k++){ const c=XL(neck,hip,.08+k*.085), rw=w*(.36+.1*Math.sin((k+1)/7*Math.PI)); [-1,1].forEach(sd=>{ ctx.beginPath(); ctx.moveTo(c.x,c.y); ctx.quadraticCurveTo(c.x+sd*rw*1.15,c.y-w*.02,c.x+sd*rw*.75,c.y+w*.16); ctx.stroke(); }); }
  xbone(neck,ls,bw*.8); xbone(neck,rs,bw*.8);
  [[11,13],[12,14]].forEach(([a,b])=>{ const A=P(a),B=P(b); if(A&&B) xbone(A,B,bw*1.2); });
  [[13,15],[14,16]].forEach(([a,b])=>{ const A=P(a),B=P(b); if(!A||!B) return; const d=Math.hypot(B.x-A.x,B.y-A.y)||1, nx=-(B.y-A.y)/d*bw*.8, ny=(B.x-A.x)/d*bw*.8; xbone({x:A.x+nx,y:A.y+ny},{x:B.x+nx,y:B.y+ny},bw*.75); xbone({x:A.x-nx,y:A.y-ny},{x:B.x-nx,y:B.y-ny},bw*.7); });
  if(lh&&rh){ ctx.fillStyle='rgba(232,244,255,.85)'; ctx.beginPath(); ctx.moveTo(lh.x+w*.08,lh.y-w*.22); ctx.quadraticCurveTo(hip.x,hip.y+w*.05,rh.x-w*.08,rh.y-w*.22); ctx.lineTo(rh.x,rh.y+w*.1); ctx.quadraticCurveTo(hip.x,hip.y+w*.32,lh.x,lh.y+w*.1); ctx.closePath(); ctx.fill(); }
  [[23,25],[24,26],[25,27],[26,28]].forEach(([a,b])=>{ const A=P(a),B=P(b); if(A&&B) xbone(A,B,bw*1.3); });
  return true;
}
const xr={a:0};
function drawXray(now){
  const cx=W/2, cy=H*.46, R=Math.min(W,H)*.3, inC=(p,k)=>Math.hypot(p.x-cx,p.y-cy)<R*(k||1);
  // المؤثر يشتغل بس لما يد تدخل الدائرة (أو الوجه إذا ما فيه يد)
  const hands=[]; for(const h of S.hands.values()){ if(!h.lm) continue; const P=h.lm.map(toScreen); if(inC(P[9],.95)||[4,8,12,16,20].filter(i=>inC(P[i],.9)).length>=2) hands.push(P); }
  let face=false; if(!hands.length&&S.pose&&S.pose[0]&&(S.pose[0].visibility===undefined||S.pose[0].visibility>.5)) face=inC(toScreen(S.pose[0]),.8);
  const active=hands.length>0||face;
  xr.a=lerp(xr.a,active?1:0,active?.25:.12); const A=xr.a; XLAB.length=0;
  if(A>.02){
    ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,R,0,6.29); ctx.clip(); ctx.globalAlpha=A;
    // صورة الكاميرا نفسها داخل الدائرة بشكل أشعة: رمادي معكوس بصبغة زرقا
    if(video.videoWidth){
      const vw=video.videoWidth, vh=video.videoHeight, sc=Math.max(W/vw,H/vh), dw=vw*sc, dh=vh*sc;
      ctx.save(); ctx.filter='grayscale(1) invert(1) contrast(1.35) brightness(.75)'; ctx.translate(W,0); ctx.scale(-1,1); ctx.drawImage(video,(W-dw)/2,(H-dh)/2,dw,dh); ctx.restore();
      ctx.fillStyle='rgba(6,34,84,.5)'; ctx.fillRect(cx-R,cy-R,2*R,2*R);
    }else{ ctx.fillStyle='rgba(3,14,34,.86)'; ctx.fillRect(cx-R,cy-R,2*R,2*R); }
    ctx.strokeStyle='rgba(90,200,255,.12)'; ctx.lineWidth=1; ctx.beginPath(); for(let g=-R;g<=R;g+=R/6){ ctx.moveTo(cx+g,cy-R); ctx.lineTo(cx+g,cy+R); ctx.moveTo(cx-R,cy+g); ctx.lineTo(cx+R,cy+g); } ctx.stroke();
    ctx.shadowColor='rgba(150,225,255,.95)'; ctx.shadowBlur=14;
    if(face){ try{ xrayBody(S.pose); }catch(e){} }
    hands.forEach((P,j)=>xrayHand(P,j===0&&inC(P[9],.8)));
    ctx.shadowBlur=0;
    const sy=cy-R+((now/6)%(2*R)), gr=ctx.createLinearGradient(0,sy-50,0,sy); gr.addColorStop(0,'rgba(110,220,255,0)'); gr.addColorStop(1,'rgba(110,220,255,.32)'); ctx.fillStyle=gr; ctx.fillRect(cx-R,sy-50,2*R,50);
    ctx.fillStyle='rgba(160,235,255,.8)'; ctx.fillRect(cx-R,sy,2*R,2);
    ctx.restore();
    ctx.save(); ctx.globalAlpha=A; XLAB.forEach(a=>xlabelDraw(...a)); ctx.restore();
  }
  // الحلقة: خفيفة وهي فاضية، وتتوهج لما تشتغل
  ctx.save(); ctx.shadowColor='rgba(110,220,255,.95)'; ctx.shadowBlur=8+26*A; ctx.strokeStyle='rgba(127,224,255,'+(.55+.45*A).toFixed(2)+')'; ctx.lineWidth=2.5+2.5*A;
  ctx.setLineDash(A>.5?[]:[14,10]); ctx.lineDashOffset=-now/40; ctx.beginPath(); ctx.arc(cx,cy,R,0,6.29); ctx.stroke(); ctx.setLineDash([]);
  if(A>.05){ ctx.globalAlpha=A; ctx.lineWidth=2; ctx.beginPath(); for(let a=0;a<24;a++){ const an=a*Math.PI/12+now/3000; ctx.moveTo(cx+Math.cos(an)*(R+8),cy+Math.sin(an)*(R+8)); ctx.lineTo(cx+Math.cos(an)*(R+(a%2?14:22)),cy+Math.sin(an)*(R+(a%2?14:22))); } ctx.stroke(); }
  ctx.shadowBlur=0; ctx.globalAlpha=1; ctx.textAlign='center'; ctx.direction='rtl';
  ctx.font='600 '+Math.round(R*.075)+'px "Readex Pro","IBM Plex Sans Arabic",sans-serif';
  if(A<.5){ ctx.shadowColor='rgba(0,0,0,.7)'; ctx.shadowBlur=8; ctx.fillStyle='rgba(234,246,255,'+(1-A*2).toFixed(2)+')'; ctx.fillText('دخّل يدك في الدائرة',cx,cy+R+R*.16); }
  else if(hands.length){ ctx.shadowColor='rgba(0,0,0,.7)'; ctx.shadowBlur=8; ctx.fillStyle='#eaf6ff'; ctx.fillText('اليد: ٢٧ عظمة',cx,cy-R-R*.1); ctx.font='400 '+Math.round(R*.05)+'px "IBM Plex Sans Arabic",sans-serif'; ctx.fillStyle='rgba(234,246,255,.8)'; ctx.fillText('رسم توضيحي، مو تصوير طبي',cx,cy+R+R*.14); }
  ctx.restore();
}

/* ---------- الجزيئات: كف مفتوح يبعثر، قبضة تجمع الكلمة ---------- */
const px={active:false,pts:[],gather:false,text:'',wasGather:false};
const PXCOL=['#3E63DD','#12A594','#F76B15','#8E4EC6'];
async function startParticles(text){
  text=String(text||'').slice(0,40); px.text=text; px.active=true; px.gather=false; px.wasGather=false;
  try{ await document.fonts.load('600 100px "Readex Pro"',text); }catch(e){}
  if(px.text!==text||!px.active||!text) return;
  const ow=Math.round(W), oh=Math.round(H*.5), oc=document.createElement('canvas'); oc.width=ow; oc.height=oh;
  const o=oc.getContext('2d',{willReadFrequently:true}), fam='"Readex Pro","IBM Plex Sans Arabic",sans-serif';
  let fs=oh*.62; o.font='600 '+fs+'px '+fam; fs=Math.min(fs,fs*ow*.84/Math.max(1,o.measureText(text).width));
  o.font='600 '+fs+'px '+fam; o.textAlign='center'; o.textBaseline='middle'; o.direction='rtl'; o.fillText(text,ow/2,oh/2);
  const d=o.getImageData(0,0,ow,oh).data, cand=[];
  for(let y=0;y<oh;y+=3) for(let x=0;x<ow;x+=3) if(d[(y*ow+x)*4+3]>128) cand.push(x,y);
  const N=Math.min(4200,cand.length/2), stride=(cand.length/2)/Math.max(1,N), old=px.pts, pts=[];
  for(let i=0;i<N;i++){
    const k=Math.floor(i*stride)*2, prev=old[i];
    pts.push({x:prev?prev.x:Math.random()*W,y:prev?prev.y:Math.random()*H,vx:0,vy:0,tx:cand[k],ty:cand[k+1]+H*.2,hx:Math.random()*W,hy:H*.1+Math.random()*H*.7,c:i%PXCOL.length,ph:Math.random()*6.28});
  }
  px.pts=pts;
}
function particleStep(now,dt){
  const live=px.active&&(S.on||S.sim);
  document.body.classList.toggle('cam-px',!!live);
  if(!live||!px.pts.length) return;
  const hs=[...S.hands.values()];
  if(hs.some(h=>h.name==='Closed_Fist')) px.gather=true;
  else if(hs.some(h=>h.name==='Open_Palm'&&!h.pinch)) px.gather=false;
  const burst=px.wasGather&&!px.gather, formed=!px.wasGather&&px.gather; px.wasGather=px.gather;
  if(formed){ buddy.mood('wow',1200); }
  const k=dt/16, bh=hs[0], RR=Math.min(W,H)*.22;
  for(const p of px.pts){
    if(px.gather){
      p.vx+=(p.tx-p.x)*.03*k; p.vy+=(p.ty-p.y)*.03*k; p.vx*=.8; p.vy*=.8;
    }else{
      if(burst){ const cx=bh?bh.x:W/2, cy=bh?bh.y:H/2, a=Math.atan2(p.y-cy,p.x-cx)+(Math.random()-.5)*.8, f=6+Math.random()*16; p.vx+=Math.cos(a)*f; p.vy+=Math.sin(a)*f; }
      const a=Math.sin(p.x*.004+now*.0005+p.ph)*Math.cos(p.y*.004-now*.0003)*6.28;
      p.vx+=(Math.cos(a)*.12+(p.hx-p.x)*.0008)*k; p.vy+=(Math.sin(a)*.12+(p.hy-p.y)*.0008)*k;
      for(const h of hs){ const dx=p.x-h.x, dy=p.y-h.y, d2=dx*dx+dy*dy; if(d2<RR*RR){ const d=Math.sqrt(d2)||1, f=(1-d/RR)*2.2*k; p.vx+=dx/d*f; p.vy+=dy/d*f; } }
      p.vx*=.95; p.vy*=.95;
    }
    p.x+=p.vx*k; p.y+=p.vy*k;
  }
  ctx.save(); if(S.ar) ctx.globalCompositeOperation='lighter';
  const sz=Math.max(2.4,Math.min(W,H)*.0042);
  for(let c=0;c<PXCOL.length;c++){
    ctx.fillStyle=PXCOL[c]; ctx.beginPath();
    for(const p of px.pts) if(p.c===c){ ctx.moveTo(p.x+sz,p.y); ctx.arc(p.x,p.y,sz,0,6.29); }
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- ربط المشاهد ---------- */
function sceneModes(){ try{ const sc=DECK&&DECK.scenes[cursor]; return sc?[].concat(sc.cam||[]):[]; }catch(e){ return []; } }
let arByScene=false;
function onScene(){
  const m=sceneModes();
  S.mode=m.includes('mirror')?'mirror':m.includes('crowd')?'crowd':m.includes('particles')?'particles':'';
  S.xray=m.includes('anatomy');
  if(m.includes('ar')||S.xray){ if(!S.ar){ arByScene=true; setAR(true); } }
  else if(arByScene){ arByScene=false; setAR(false); }
  flying.clear(); prevGray=null;
  if(S.mode==='crowd'){ let sc=null; try{ sc=DECK.scenes[cursor]; }catch(e){} startCrowd(sc&&sc.crowd); }
  if(S.mode==='mirror') buddy.say('سوّ مثلي!',1800);
  if(S.mode==='particles'){ let sc=null; try{ sc=DECK.scenes[cursor]; }catch(e){} const sh=sc&&[].concat(sc.show||[])[0]; startParticles((sc&&sc.particles&&sc.particles.text)||(sh&&sh.text)||(sc&&sc.note)||''); }
  else px.active=false;
  buddy.hop();
}
const origFire=window.fireScene;
if(typeof origFire==='function'){
  window.fireScene=function(i){ const before=(typeof cursor!=='undefined')?cursor:-2; origFire(i); if(typeof cursor!=='undefined'&&(cursor!==before||cursor===i)) onScene(); };
}

/* ---------- الستيك مان: فيزيا، مشي، تسلق، ومسك باليد، وأوامر جماعية بالصوت ---------- */
let clock=0;
const PSEL='.card,.card h2,.card p,.reel,.wg h2,.wg h3,.wg .kwtext,.wg img,.crowd .tube,.wg li.on,.wg .big,.wg .num,.wg svg';
const men={on:LS.get('cam_men')!=='0',list:[],cmd:'',cmdT0:0,cmdUntil:0,plats:[],platsT:0,baseY:null,jumpCool:0,lineCmds:[],ball:null,score:[0,0],fx:[],sayText:'',sayT:0,L:100,ground:0,lookX:null,armsUp:false};
for(let i=0;i<5;i++) men.list.push({i,x:0,y:0,vx:0,vy:0,air:false,surf:null,srx:undefined,dir:i%2?1:-1,state:'idle',idle:'',next:0,tx:0,walkPh:Math.random()*6,cr:0,rot:0,spin:0,held:null,plat:null,side:1,how:'',ph:Math.random()*6.28,speed:.75+Math.random()*.5,p:null,init:false});
function menSet(cmd,ms){ men.cmd=cmd; men.cmdT0=clock; men.cmdUntil=ms?clock+ms:0; }
function manLeap(m,vx,vy,spin,drop){ m.noLand=!!drop; m.air=true; m.surf=null; m.srx=undefined; m.vx=vx; m.vy=vy; m.spin=spin||0; m.state='idle'; }
function manClimb(m,el){
  const r=el.getBoundingClientRect(), L=men.L; m.plat=el; m.side=(m.x<(r.left+r.right)/2)?-1:1;
  if(r.bottom>men.ground-L*.7){ m.how='side'; m.tx=m.side<0?r.left-L*.08:r.right+L*.08; }
  else{ m.how='leap'; m.landX=clamp(m.x,r.left+L*.25,r.right-L*.25); m.tx=m.landX+m.side*L*.8; }
  m.tx=clamp(m.tx,L*.3,W-L*.3); m.state='toClimb';
}
const CMDS=[['sleep',['نامو']],['wake',['اصحو','قومو','صحصحو']],['jump',['نطو','نطه','اقفزو']],['dance',['ارقصو']],['clap',['صفقو','صفقه','تصفيق']],['wave',['سلمو','لوحو']],['sit',['اقعدو','اجلسو']],['hide',['اختفو']],['show',['ارجعو']],['come',['تعالو']],['up',['اصعدو','اطلعو','تسلقو']],['down',['انزلو']],['run',['اركضو']],['go',['تحركو','امشو','كملو']],['stand',['وقفو','اثبتو']],['fight',['تهاوشو','تضاربو','تعاركو','هوشه']],['hug',['تسامحو','تصالحو','احضنو','تحاضنو']],['chase',['طاردو','الحقو','تلاحقو']],['ball',['العبو','لعبو','كوره']]];
const CMDNAME={sleep:'ناموا',wake:'اصحوا',jump:'نطوا',dance:'ارقصوا',clap:'صفقوا',wave:'سلموا',sit:'اقعدوا',hide:'اختفوا',show:'ارجعوا',come:'تعالوا',up:'اصعدوا',down:'انزلوا',run:'اركضوا',go:'تحركوا',stand:'وقفوا',fight:'تهاوشوا',hug:'تسامحوا',chase:'ورا بعض',ball:'العبوا كورة'};
// يزوّج كل اثنين متجاورين، والفردي ينضم لأقرب زوج
function menPair(gap){
  const L=men.L, order=[...men.list].sort((a,b)=>a.x-b.x);
  for(let j=0;j+1<order.length;j+=2){
    const a=order[j], b=order[j+1], mid=clamp((a.x+b.x)/2,L*1.2,W-L*1.2);
    a.mate=b; b.mate=a; a.meet=mid-gap/2; b.meet=mid+gap/2; a.lead=true; b.lead=false;
  }
  if(order.length%2){ const o=order[order.length-1], nb=order[order.length-2]; o.mate=nb; o.meet=nb.meet+gap; o.lead=false; }
  men.list.forEach((m,i)=>{ m.punchAt=clock+500+i*170; m.punchT=0; });
}
function menCmd(c){
  const L=men.L, grounded=men.list.filter(m=>!m.air&&!m.held);
  men.sayText=CMDNAME[c]||''; men.sayT=clock+1500;
  switch(c){
    case 'sleep': menSet('sleep'); break;
    case 'wake': case 'jump': menSet('jump',900); grounded.forEach(m=>{ m.air=true; m.vx=0; m.vy=-L*.006; m.spin=0; }); break;
    case 'dance': menSet('dance'); break;
    case 'clap': menSet('clap',3400); break;
    case 'wave': menSet('wave',3000); break;
    case 'sit': menSet('sit'); break;
    case 'stand': menSet('stand'); break;
    case 'fight': menPair(L*.52); menSet('fight'); break;
    case 'chase': { const order=[...men.list].sort((a,b)=>a.x-b.x); if(Math.random()<.5) order.reverse(); order.forEach((m,j)=>{ m.chasePrev=j?order[j-1]:null; m.chaseTx=undefined; }); menSet('chase'); break; }
    case 'ball': { men.ball={x:W/2,y:men.ground-L*2.6,vx:(Math.random()-.5)*L*.002,vy:0,rot:0}; men.score=[0,0]; const home=[.2,.8,.36,.64,.46]; men.list.forEach(m=>{ m.team=m.i%2; m.home=W*home[m.i]; m.kickAt=0; m.kickT=0; m.ballTx=m.home; }); menSet('ball'); break; }
    case 'hug': menPair(L*.2); menSet('hug',7000); break;
    case 'come': menSet('come'); break;
    case 'hide': menSet('hide'); break;
    case 'run': menSet('run',5000); grounded.forEach(m=>{ m.next=0; }); break;
    case 'show': case 'go': menSet(''); men.list.forEach(m=>{ m.next=0; m.state='idle'; }); break;
    case 'up': menSet(''); men.plats.length&&grounded.forEach(m=>{ if(m.surf) return; let best=null,bd=1e9; men.plats.forEach(p=>{ const r=p.el.getBoundingClientRect(), d=Math.abs((r.left+r.right)/2-m.x); if(d<bd){ bd=d; best=p.el; } }); if(best) manClimb(m,best); }); break;
    case 'down': menSet(''); grounded.forEach(m=>{ if(m.surf) manLeap(m,m.dir*L*.0022,-L*.0045,0,true); }); break;
  }
}
// الأوامر تنفذ بترتيب الكلام، وكل أمر مرة وحدة في الجملة. ترجع true إذا الجملة فيها أمر
function menHear(text,isFinal){
  if(!men.on) return false;
  let toks; try{ toks=tokenize(text); }catch(e){ toks=String(text||'').split(/\s+/); }
  const found=[];
  toks.forEach(t=>{ for(const [c,stems] of CMDS){ if(stems.some(st=>t.startsWith(st)||('و'+t).startsWith(st))){ found.push(c); break; } } });
  // «اركضوا ورا بعض» مطاردة، و«اركضوا» لحالها ركض
  const tail=toks.some(t=>t==='بعض'||t==='ورا'||t==='وراء'||t==='وراهم');
  found.forEach((c,j)=>{ if(c==='run'&&tail) found[j]='chase'; });
  found.forEach((c,j)=>{ if(men.lineCmds[j]!==c){ men.lineCmds[j]=c; menCmd(c); } });
  if(isFinal) men.lineCmds=[];
  return found.length>0;
}
function menPose(now){
  const p=S.pose; if(!p||!p[11]||!p[12]) return;
  if(p[11].visibility!==undefined&&p[11].visibility<.5) return;
  const y=(p[11].y+p[12].y)/2, sw=Math.abs(p[11].x-p[12].x)*aspect();
  if(men.baseY==null) men.baseY=y;
  if(men.baseY-y>Math.max(.025,sw*.22)&&now>men.jumpCool&&men.cmd!=='sleep'&&men.cmd!=='hide'){
    men.jumpCool=now+900; const L=men.L;
    men.list.forEach(m=>{ if(!m.air&&!m.held){ m.air=true; m.vx=0; m.vy=-L*.0062; m.spin=0; } });
  }
  men.baseY=lerp(men.baseY,y,.05);
}
function menPick(x,y){
  if(!men.on) return null; const L=men.L; let best=null,bd=L*.65;
  for(const m of men.list){ if(m.held) continue; const d=Math.hypot(x-m.x,y-(m.y-L*.5)); if(d<bd){ bd=d; best=m; } }
  return best;
}
function menDrop(h,thr){
  const m=h.man; if(!m) return; h.man=null; m.held=null; const L=men.L, v=L*.03;
  m.air=true; m.surf=null; m.srx=undefined; m.vx=thr?clamp(h.vx,-v,v):0; m.vy=thr?clamp(h.vy,-v,v):0; m.spin=thr?clamp(m.vx/L*.9,-.02,.02):0; m.state='idle';
}
function menThink(m,now,sl,sr){
  const L=men.L, r=Math.random(), lx=men.lookX;
  if(m.surf){
    if(r<.45){ m.tx=sl+Math.random()*(sr-sl); m.state='walk'; }
    else if(r<.72){ m.state='idle'; m.next=now+700+Math.random()*1800; m.idle=Math.random()<.45?'sit':(Math.random()<.5?'wave':''); }
    else{ const r0=m.surf.getBoundingClientRect(); m.dir=(m.x<(r0.left+r0.right)/2)?-1:1; manLeap(m,m.dir*L*.0022,-L*.0045); }
  }else{
    if(r<.5||(!men.plats.length&&r<.82)){ m.tx=(lx!=null&&Math.random()<.35)?clamp(lx+(Math.random()-.5)*L*3,sl,sr):sl+Math.random()*(sr-sl); m.state='walk'; }
    else if(r<.66){ m.state='idle'; m.next=now+500+Math.random()*1500; m.idle=Math.random()<.35?'wave':''; }
    else if(r<.76||!men.plats.length){ m.air=true; m.vx=0; m.vy=-L*.0055; m.spin=Math.random()<.25?(Math.random()<.5?-1:1)*.0105:0; }
    else manClimb(m,men.plats[Math.floor(Math.random()*men.plats.length)].el);
  }
}
function manMove(m,now,dt){
  const L=men.L, ground=men.ground, gL=L*2.4e-5;
  if(m.held){ const h=m.held; m.x=lerp(m.x,h.x,.6); m.y=lerp(m.y,h.y+L*.95,.6); m.rot=lerp(m.rot,clamp(-h.vx*.35,-.9,.9),.2); return; }
  let sy=ground, sl=L*.35, sr=W-L*.35;
  if(m.surf){
    const el=m.surf;
    if(!el.isConnected||el.style.visibility==='hidden'){ m.surf=null; m.srx=undefined; m.air=true; m.vx=0; m.vy=0; }
    else{ const r=el.getBoundingClientRect(); if(m.srx!==undefined) m.x+=r.left-m.srx; m.srx=r.left; sy=r.top; sl=r.left+L*.14; sr=r.right-L*.14;
      if(m.x<r.left-6||m.x>r.right+6){ m.surf=null; m.srx=undefined; m.air=true; m.vx=0; m.vy=0; } }
  }
  if(m.state==='climb2'){
    const el=m.plat; if(!el||!el.isConnected||el.style.visibility==='hidden'){ m.state='idle'; m.air=true; m.vx=0; m.vy=0; return; }
    const r=el.getBoundingClientRect(); m.x=m.side<0?r.left-L*.08:r.right+L*.08; m.y-=dt*L*.0013; m.dir=-m.side;
    if(m.y<=r.top){ m.y=r.top; m.x=m.side<0?r.left+L*.2:r.right-L*.2; m.surf=el; m.srx=r.left; m.state='idle'; m.next=now+500; m.cr=.5; }
    return;
  }
  if(m.air){
    const py=m.y; m.vy+=gL*dt; m.x+=m.vx*dt; m.y+=m.vy*dt; m.rot+=m.spin*dt;
    if(men.cmd!=='hide'){ if(m.x<L*.25){ m.x=L*.25; m.vx=Math.abs(m.vx)*.6; } if(m.x>W-L*.25){ m.x=W-L*.25; m.vx=-Math.abs(m.vx)*.6; } }
    if(m.y<L){ m.y=L; m.vy=Math.abs(m.vy)*.4; }
    let ly=ground, land=null;
    if(m.vy>0&&!m.noLand) for(const p of men.plats){ if(!p.el.isConnected) continue; const r=p.el.getBoundingClientRect(); if(m.x>r.left&&m.x<r.right&&py<=r.top+3&&m.y>=r.top&&r.top<ly){ ly=r.top; land=p.el; } }
    if(m.vy>0&&m.y>=ly){
      m.y=ly;
      if(m.vy>L*.0095){ m.vy*=-.36; m.vx*=.6; m.spin*=.5; }
      else{ m.air=false; m.noLand=false; m.vy=0; m.vx=0; m.spin=0; m.rot=((m.rot+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI; m.surf=land; m.srx=land?land.getBoundingClientRect().left:undefined; m.cr=.75; m.state='idle'; m.next=now+350+Math.random()*500; }
    }
    return;
  }
  m.y=sy;
  const cmd=men.cmd, run=cmd==='run';
  const duo=cmd==='fight'||cmd==='hug', moveCmd=cmd==='come'||cmd==='hide'||duo||cmd==='chase'||cmd==='ball';
  if(moveCmd){
    if(m.surf){ manLeap(m,m.dir*L*.0022,-L*.0045,0,true); return; }
    const cx=men.lookX!=null?clamp(men.lookX,L*3,W-L*3):W/2;
    if(cmd==='chase'){
      if(!m.chasePrev){ if(m.chaseTx===undefined||Math.abs(m.x-m.chaseTx)<8){ let nx,tries=0; do{ nx=L*.6+Math.random()*(W-L*1.2); }while(Math.abs(nx-m.x)<W*.3&&++tries<20); m.chaseTx=nx; } m.tx=m.chaseTx; }
      else{ const d=m.chasePrev.x-m.x; m.tx=Math.abs(d)>L*.62?m.chasePrev.x-Math.sign(d)*L*.55:m.x; }
      if(Math.random()<.007&&Math.abs(m.tx-m.x)>L){ m.air=true; m.vx=(m.tx>m.x?1:-1)*L*.0045; m.vy=-L*.0046; m.spin=0; return; }
    }else if(cmd==='ball'){
      const b=men.ball, kd=m.team?-1:1; m.tx=clamp(m.ballTx,L*.5,W-L*.5);
      if(b&&now>m.kickAt&&Math.abs(b.x-m.x)<L*.34&&b.y>ground-L*.6){ m.kickAt=now+480; m.kickT=now; m.dir=kd; b.vx=kd*L*(.005+Math.random()*.006); b.vy=-L*(.003+Math.random()*.007); }
      else if(b&&now>m.kickAt&&Math.abs(b.x-m.x)<L*.4&&b.vy>0&&b.y<ground-L*1&&b.y>ground-L*2.1){ m.kickAt=now+800; m.air=true; m.vx=0; m.vy=-L*.006; m.spin=0; return; }
    }else m.tx=duo?m.meet:cmd==='come'?cx+(m.i-2)*L*.85:(m.x<W/2?-L*1.2:W+L*1.2);
    m.state='walk';
    if(duo&&m.mate&&Math.abs(m.x-m.tx)<3){
      const o=m.mate; m.dir=o.x>=m.x?1:-1;
      // لكمة: المقابل يرتد، ومرات يطير
      if(cmd==='fight'&&now>m.punchAt&&!o.air&&!o.held&&Math.abs(o.x-m.x)<L*.9){
        m.punchAt=now+520+Math.random()*380; m.punchT=now;
        const big=Math.random()<.16;
        o.air=true; o.surf=null; o.srx=undefined; o.vx=m.dir*L*(big?.0055:.0011); o.vy=-L*(big?.0075:.0022); o.spin=big?m.dir*.012:0;
        men.fx.push({x:(m.x+o.x)/2,y:m.y-L*.72,t:now,big});
      }
    }
  }else if(cmd&&!run){ m.state='idle'; m.next=now+300; return; }
  if(m.state==='idle'&&now>m.next){ m.idle=''; menThink(m,now,sl,sr); if(m.air) return; }
  if(m.state==='walk'||m.state==='toClimb'){
    const dx=m.tx-m.x, sp=L*.0022*m.speed*(run?2.6:cmd==='chase'?(m.chasePrev?2.5:2.2):cmd==='ball'?2.3:moveCmd?2:1)*dt;
    if(Math.abs(dx)<=sp){
      m.x=m.tx;
      if(m.state==='toClimb'){
        const el=m.plat, ok=el&&el.isConnected&&el.style.visibility!=='hidden';
        if(!ok){ m.state='idle'; m.next=now+300; }
        else if(m.how==='side'){ m.state='climb2'; }
        else{ const r=el.getBoundingClientRect(), hh=Math.max(L*.3,m.y-r.top)+L*.35, vy=-Math.sqrt(2*gL*hh), T=-vy/gL+Math.sqrt(2*L*.35/gL); m.landX=clamp(m.landX,r.left+L*.25,r.right-L*.25); manLeap(m,(m.landX-m.x)/T,vy); }
      }else if(moveCmd){ m.state='idle'; }
      else{ m.state='idle'; m.next=now+(run?0:300+Math.random()*1400); }
    }else{ m.dir=dx>0?1:-1; m.x+=m.dir*sp; m.walkPh+=sp/(L*.16); }
  }
}
function menBall(now,dt){
  const b=men.ball; if(!b) return; const L=men.L, ground=men.ground, r=L*.16, gL=L*2.4e-5, vmax=L*.03;
  b.vy+=gL*dt; b.x+=b.vx*dt; b.y+=b.vy*dt; b.rot+=b.vx/r*dt;
  if(b.y>ground-r){ b.y=ground-r; b.vy=Math.abs(b.vy)>L*.0009?-b.vy*.62:0; b.vx*=Math.pow(.986,dt/16); }
  if(b.y<r){ b.y=r; b.vy=Math.abs(b.vy)*.6; }
  const low=b.y>ground-L*1.15;
  if(low&&(b.x<L*.3||b.x>W-L*.3)){
    const t=b.x<W/2?1:0; men.score[t]++; men.sayText='قوووول!'; men.sayT=clock+2000;
    men.list.forEach(m=>{ if(m.team===t&&!m.air&&!m.held){ m.air=true; m.vx=0; m.vy=-L*.0062; m.spin=Math.random()<.4?.0105:0; } });
    try{ confetti(); }catch(e){}
    b.x=W/2; b.y=ground-L*2.8; b.vx=(Math.random()-.5)*L*.002; b.vy=0;
  }else{ if(b.x<r){ b.x=r; b.vx=Math.abs(b.vx)*.7; } if(b.x>W-r){ b.x=W-r; b.vx=-Math.abs(b.vx)*.7; } }
  // يدك تضرب الكورة
  for(const h of S.hands.values()){ const dx=b.x-h.x, dy=b.y-h.y, d=Math.hypot(dx,dy)||1; if(d<r+30){ b.vx=clamp(h.vx*1.1+dx/d*L*.003,-vmax,vmax); b.vy=clamp(h.vy*1.1+dy/d*L*.003-L*.002,-vmax,vmax); } }
  // ضربة راس
  men.list.forEach(m=>{ if(!m.air||m.held) return; const dx=b.x-m.x, dy=b.y-(m.y-L*.95); if(Math.hypot(dx,dy)<r+L*.16&&b.vy>-L*.003){ b.vy=-L*.0062; b.vx=(m.team?-1:1)*L*.0045; } });
  // أقرب لاعب من كل فريق يروح للكورة، والباقي يتمركزون
  [0,1].forEach(t=>{ const team=men.list.filter(m=>m.team===t), kd=t?-1:1; let best=null,bd=1e9; team.forEach(m=>{ const d=Math.abs(m.x-b.x); if(d<bd){ bd=d; best=m; } });
    team.forEach(m=>{ m.ballTx=m===best?b.x-kd*L*.2:m.home+(b.x-W/2)*.28; }); });
}
function limb(ax,ay,bx,by,len,bend){
  const dx=bx-ax, dy=by-ay, d=Math.hypot(dx,dy)||1; ctx.moveTo(ax,ay);
  if(d<len){ const hh=Math.sqrt(len*len/4-d*d/4)*bend; ctx.lineTo((ax+bx)/2-dy/d*hh,(ay+by)/2+dx/d*hh); }
  ctx.lineTo(bx,by);
}
function menStep(now,dt){
  if(!men.on) return;
  const L=men.L=Math.min(W,H)*.13, ground=men.ground=H-8, col=S.ar?'#ffffff':'#14141a', eye=S.ar?'#14141a':'#ffffff';
  if(men.cmdUntil&&now>men.cmdUntil){ men.cmd=''; men.cmdUntil=0; }
  if(now-men.platsT>350||now<men.platsT){
    men.platsT=now; const out=[];
    if(!document.body.classList.contains('cam-px')) document.querySelectorAll(PSEL).forEach(el=>{ if(el.style.visibility==='hidden') return; const r=el.getBoundingClientRect(); if(r.width<L*.7||r.top<L*1.15||r.top>ground-L*.7||r.left>W||r.right<0) return; out.push({el}); });
    men.plats=out;
  }
  const p=S.pose; men.lookX=null; men.armsUp=false;
  if(p&&p[0]){ men.lookX=toScreen(p[0]).x; men.armsUp=!!(p[15]&&p[16]&&p[11]&&p[12]&&p[15].y<p[11].y-.03&&p[16].y<p[12].y-.03&&(p[15].visibility===undefined||p[15].visibility>.5)&&(p[16].visibility===undefined||p[16].visibility>.5)); }
  if(men.cmd==='ball') menBall(now,dt); else men.ball=null;
  const k=clamp(dt/16*.28,0,1), ct=now-men.cmdT0, leg=.42*L, torso=.33*L, hr=.11*L, arm=.3*L;
  men.list.forEach(m=>{
    if(!m.init){ m.init=true; m.x=W*(.24+.68*m.i/4); m.y=ground; m.next=now+400+m.i*350; }
    manMove(m,now,dt);
    // الوضعية المطلوبة (بوحدة L، والأصل عند القدمين)
    const cmd=men.cmd, grounded=!m.air&&!m.held&&m.state!=='climb2', walking=grounded&&(m.state==='walk'||m.state==='toClimb');
    let cr=0, rotT=0, sway=0, clap=false, T; const SY=-.42-.3;      // ارتفاع الكتف التقريبي
    const stand=[-.1,SY+.28,.1,SY+.28,-.12,0,.12,0];
    if(m.held){ T=[-.06,SY-.3,.06,SY-.3,-.1+Math.sin(now/130+m.ph)*.08,0,.1+Math.sin(now/130+m.ph+2)*.08,0]; }
    else if(m.state==='climb2'){ const s=Math.sin(now/110+m.ph); T=[m.dir*.12,SY-.22+s*.09,m.dir*.14,SY-.22-s*.09,m.dir*.1,-.08-s*.07,m.dir*.12,-.08+s*.07]; cr=.2; }
    else if(m.air){ T=Math.abs(m.spin)>.004?[-.28,SY-.05+Math.sin(now/70)*.1,.28,SY-.05-Math.sin(now/70)*.1,-.2,-.06,.2,-.06]:(m.vy<0?[-.14,SY-.28,.14,SY-.28,-.08,-.08,.08,-.08]:[-.26,SY-.12,.26,SY-.12,-.14,-.02,.14,-.02]); }
    else if(cmd==='ball'&&now-m.kickT<210&&now>=m.kickT){ const d=m.team?-1:1; T=[-d*.16,SY+.2,d*.12,SY+.22,d*.32,-.16,-d*.08,0]; }
    else if(walking){ const s=Math.sin(m.walkPh), c=Math.cos(m.walkPh), d=m.dir; T=[-d*s*.15,SY+.27,d*s*.15,SY+.27,d*s*.17,-Math.max(0,c)*.07,-d*s*.17,-Math.max(0,-c)*.07]; }
    else if(cmd==='fight'){ const d=m.dir, e=Math.sin(clamp(1-(now-m.punchT)/230,0,1)*Math.PI), g=Math.sin(now/90+m.ph)*.02; T=[d*(.13+.24*e),SY+.05,d*.09,SY+.1+g,-.17,0,.17,0]; rotT=d*(.1+.12*e); cr=.12; }
    else if(cmd==='hug'){ const d=m.dir; T=[d*.2,SY+.07,d*.17,SY+.2,-.1,0,.1,0]; rotT=d*.13; sway=Math.sin(ct/420)*.05; }
    else if(cmd==='clap'){ const g=Math.abs(Math.sin(ct/120))*.13; clap=g<.03; T=[-.015-g,SY+.06,.015+g,SY+.06,-.12,0,.12,0]; }
    else if(cmd==='dance'){ const s=Math.sin(ct/170); T=[-.26,SY-.08+s*.2,.26,SY-.08-s*.2,-.13+s*.05,0,.13+s*.05,0]; cr=.25+Math.sin(ct/85)*.18; sway=Math.sin(ct/340)*.17; }
    else if(cmd==='wave'){ T=[-.1,SY+.28,.2+Math.sin(ct/95)*.09,SY-.26,-.12,0,.12,0]; }
    else if(cmd==='sit'||(!cmd&&m.idle==='sit')){ cr=1; T=[-.16,-.2,.16,-.2,-.24,0,.24,0]; }
    else if(cmd==='sleep'){ rotT=(m.i%2?1:-1)*1.52; T=[-.06,SY+.28,.06,SY+.28,-.1,0,.1,0]; }
    else if(!cmd&&m.idle==='wave'){ T=[-.1,SY+.28,.2+Math.sin(now/95+m.ph)*.09,SY-.26,-.12,0,.12,0]; }
    else if(men.armsUp&&!cmd){ T=[-.14,SY-.28,.14,SY-.28,-.12,0,.12,0]; }
    else T=stand;
    if(!m.p) m.p=T.slice();
    for(let j=0;j<8;j++) m.p[j]=lerp(m.p[j],T[j],k);
    m.cr=lerp(m.cr,cr,k*.7); if(!m.air&&!m.held) m.rot=lerp(m.rot,rotT,k*.6); m.sway=lerp(m.sway||0,sway,k);
    if(m.x<-L||m.x>W+L) return;
    const bob=(grounded&&cmd!=='sleep')?Math.sin(now/520+m.ph)*.014*L:0;
    const hipY=-leg*(1-.55*m.cr)+bob, sy=hipY-torso*.9, P=m.p, lying=Math.abs(m.rot)>.3&&grounded;
    ctx.save(); ctx.translate(m.x,m.y-(lying?hr*.6:0));
    if(m.air&&Math.abs(m.spin)>.004){ ctx.translate(0,-L*.45); ctx.rotate(m.rot); ctx.translate(0,L*.45); } else ctx.rotate(m.rot+m.sway);
    ctx.strokeStyle=col; ctx.fillStyle=col; ctx.lineWidth=L*.055; ctx.lineCap='round'; ctx.lineJoin='round';
    ctx.beginPath();
    limb(0,hipY,P[4]*L,P[5]*L,leg,-m.dir); limb(0,hipY,P[6]*L,P[7]*L,leg,-m.dir);
    ctx.moveTo(0,hipY); ctx.lineTo(0,hipY-torso);
    const sh=hipY-torso*.9-(-.72*L); // فرق الكتف الفعلي عن التقريبي
    limb(0,sy,P[0]*L,P[1]*L+sh,arm,-1); limb(0,sy,P[2]*L,P[3]*L+sh,arm,1);
    ctx.stroke();
    if(clap){ ctx.save(); ctx.strokeStyle='#F5C518'; ctx.lineWidth=L*.03; ctx.beginPath(); for(let a=0;a<5;a++){ const an=-Math.PI/2+(a-2)*.5; ctx.moveTo(Math.cos(an)*L*.07,P[1]*L+sh+Math.sin(an)*L*.07); ctx.lineTo(Math.cos(an)*L*.15,P[1]*L+sh+Math.sin(an)*L*.15); } ctx.stroke(); ctx.restore(); }
    const hy=hipY-torso-hr; ctx.beginPath(); ctx.arc(0,hy,hr,0,6.29); ctx.fill();
    if(cmd!=='sleep'||!grounded){
      const lk=walking||m.state==='climb2'?m.dir*.8:(men.lookX==null?0:clamp((men.lookX-m.x)/(W*.35),-1,1));
      ctx.fillStyle=eye; [-1,1].forEach(sd=>{ ctx.beginPath(); ctx.arc(sd*hr*.36+lk*hr*.3,hy-hr*.08,hr*.17,0,6.29); ctx.fill(); });
    }
    ctx.restore();
    if(cmd==='sleep'&&lying&&Math.abs(m.rot)>1.2){
      ctx.save(); ctx.fillStyle=col; ctx.globalAlpha=.55+.4*Math.sin(now/500+m.ph); ctx.font='600 '+Math.round(L*.2)+'px "Readex Pro",sans-serif'; ctx.textAlign='center';
      ctx.fillText('z z',m.x+(m.i%2?1:-1)*L*.75,m.y-L*.42-((now/40+m.ph*30)%(L*.25))); ctx.restore();
    }
  });
  // الكورة والمرميين والنتيجة
  if(men.ball){
    const b=men.ball, r=L*.16, ar=v=>String(v).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
    ctx.save(); ctx.strokeStyle=col; ctx.lineWidth=L*.035; ctx.lineCap='round';
    [0,1].forEach(sd=>{ const gx=sd?W-L*.42:L*.42, ex=sd?W-3:3; ctx.beginPath(); ctx.moveTo(gx,ground); ctx.lineTo(gx,ground-L*1.15); ctx.lineTo(ex,ground-L*1.15); ctx.stroke(); ctx.globalAlpha=.35; ctx.lineWidth=1.5; ctx.beginPath(); for(let q=1;q<5;q++){ ctx.moveTo(gx,ground-L*1.15*q/5); ctx.lineTo(ex,ground-L*1.15*q/5); ctx.moveTo(gx+(ex-gx)*q/5,ground); ctx.lineTo(gx+(ex-gx)*q/5,ground-L*1.15); } ctx.stroke(); ctx.globalAlpha=1; ctx.lineWidth=L*.035; });
    ctx.translate(b.x,b.y); ctx.rotate(b.rot); ctx.fillStyle='#ffffff'; ctx.strokeStyle='#14141a'; ctx.lineWidth=L*.03; ctx.beginPath(); ctx.arc(0,0,r,0,6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#14141a'; ctx.beginPath(); for(let q=0;q<5;q++){ const an=q*Math.PI*2/5-Math.PI/2; q?ctx.lineTo(Math.cos(an)*r*.38,Math.sin(an)*r*.38):ctx.moveTo(Math.cos(an)*r*.38,Math.sin(an)*r*.38); } ctx.fill();
    ctx.beginPath(); for(let q=0;q<5;q++){ const an=q*Math.PI*2/5-Math.PI/2; ctx.moveTo(Math.cos(an)*r*.38,Math.sin(an)*r*.38); ctx.lineTo(Math.cos(an)*r*.95,Math.sin(an)*r*.95); } ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.font='600 '+Math.round(L*.26)+'px "Readex Pro",sans-serif'; ctx.textAlign='center'; ctx.fillStyle=col; ctx.globalAlpha=.8; ctx.fillText(ar(men.score[0])+' - '+ar(men.score[1]),W/2,ground-L*2.25); ctx.restore();
  }
  // شرارة الضربة
  men.fx=men.fx.filter(f=>now-f.t<320&&now>=f.t);
  men.fx.forEach(f=>{ const a=(now-f.t)/320, R=L*(f.big?.42:.24)*(.4+a); ctx.save(); ctx.translate(f.x,f.y); ctx.globalAlpha=1-a; ctx.strokeStyle=f.big?'#E5484D':'#F5C518'; ctx.lineWidth=L*.045; ctx.lineCap='round'; ctx.beginPath(); for(let j=0;j<8;j++){ const an=j*Math.PI/4+.3; ctx.moveTo(Math.cos(an)*R*.45,Math.sin(an)*R*.45); ctx.lineTo(Math.cos(an)*R,Math.sin(an)*R); } ctx.stroke(); ctx.restore(); });
  // قلب فوق كل اثنين متحاضنين
  if(men.cmd==='hug') men.list.forEach(m=>{
    const o=m.mate; if(!m.lead||!o||m.air||o.air||Math.abs(m.x-m.meet)>4||Math.abs(o.x-o.meet)>4) return;
    const s=L*.16*(1+Math.sin(now/260)*.14), hx=(m.x+o.x)/2, hy=m.y-L*1.15-Math.sin(now/700)*L*.05;
    ctx.save(); ctx.translate(hx,hy); ctx.fillStyle='#E5484D'; ctx.beginPath(); ctx.moveTo(0,s*.9); ctx.bezierCurveTo(-s*1.6,-s*.2,-s*.7,-s*1.3,0,-s*.45); ctx.bezierCurveTo(s*.7,-s*1.3,s*1.6,-s*.2,0,s*.9); ctx.fill(); ctx.restore();
  });
  // لافتة صغيرة: شنو الأمر اللي انفهم
  if(men.sayText&&now<men.sayT&&now>=men.sayT-1500){
    ctx.save(); ctx.font='600 '+Math.round(L*.2)+'px "Readex Pro","IBM Plex Sans Arabic",sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.direction='rtl';
    const tw=ctx.measureText(men.sayText).width+L*.4, th=L*.36, x=W/2, y=ground-L*1.75; ctx.globalAlpha=clamp((men.sayT-now)/300,0,1);
    ctx.fillStyle=ACC; ctx.beginPath(); ctx.roundRect(x-tw/2,y-th/2,tw,th,th/2); ctx.fill(); ctx.fillStyle='#fff'; ctx.fillText(men.sayText,x,y+1); ctx.restore();
  }
}
const origHear=window.handleText;
if(typeof origHear==='function'){
  window.handleText=function(text,isFinal){
    let isCmd=false; try{ isCmd=menHear(text,isFinal); }catch(e){}
    if(!isCmd) return origHear.apply(this,arguments);
    // الكلام ينكتب عادي، بس بدون رسوم ولا انتقال مشهد ولا هايكو لهالجملة
    let was=true; try{ was=visualsOn; visualsOn=false; }catch(e){}
    try{ origHear.apply(this,arguments); }finally{
      try{ visualsOn=was; }catch(e){}
      try{ clearTimeout(aiTimer); }catch(e){}
      if(isFinal){ try{ if(recent[recent.length-1]===curText) recent.pop(); }catch(e){} }
    }
  };
}

/* ---------- الحلقة والرسم ---------- */
let lastT=0;
function tick(){
  requestAnimationFrame(tick);
  const now=performance.now();
  if(S.on&&video.readyState>=2&&video.currentTime!==lastVT){
    lastVT=video.currentTime; frameN++; fpsN++;
    let g=null,p=null;
    try{ g=gest.recognizeForVideo(video,now); }catch(e){}
    if(frameN%2===0||S.mode==='mirror'){ try{ p=pose.detectForVideo(video,now); }catch(e){} }
    ingest(g,p,now);
    if(S.mode==='crowd') motion(now);
    if(now-fpsT>1000){ S.fps=fpsN; fpsN=0; fpsT=now; }
  }
  if(!S.sim) frame(now);
}
function frame(now){
  const dt=clamp(now-(lastT||now),0,60); lastT=now; clock=now;
  if(S.sim&&S.mode==='crowd'&&crowd.test) motion(now);
  grabStep(now,dt); gestureStep(now); crowdStep(now);
  const b=buddyStep(now,dt);
  ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,W,H);
  if(S.mode==='mirror') drawAvatar();
  document.body.classList.toggle('cam-xr',!!S.xray&&(S.on||!!S.sim));
  if(S.xray) drawXray(now);
  particleStep(now,dt);
  if(!S.xray) for(const h of S.hands.values()) drawHand(h,now);
  menStep(now,dt);
  if(S.buddy&&(S.on||S.sim)) drawBuddy(now,b);
}
function drawHand(h,now){
  ctx.save();
  h.trail.forEach((p,i)=>{ const a=i/h.trail.length; ctx.fillStyle='rgba(62,99,221,'+(a*.35).toFixed(3)+')'; ctx.beginPath(); ctx.arc(p.x,p.y,4+a*9,0,7); ctx.fill(); });
  const r=h.pinch?13:20;
  ctx.shadowColor='rgba(62,99,221,.8)'; ctx.shadowBlur=18;
  ctx.lineWidth=4; ctx.strokeStyle=h.grab?'#30A46C':ACC; ctx.fillStyle=h.pinch?(h.grab?'#30A46C':ACC):'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(h.x,h.y,r,0,7); ctx.fill(); ctx.stroke();
  if(h.prog>0){ ctx.shadowBlur=0; ctx.strokeStyle='#F76B15'; ctx.lineWidth=6; ctx.lineCap='round'; ctx.beginPath(); ctx.arc(h.x,h.y,r+13,-Math.PI/2,-Math.PI/2+h.prog*2*Math.PI); ctx.stroke(); }
  ctx.restore();
}

/* ---------- للفحص والتجربة بدون كاميرا ---------- */
window.CAM={S,crowd,buddy,px,xr,men,menCmd,menHear,start,stop,setAR,onScene,
  // feed: يحقن نتيجة تتبع وهمية ويشغّل فريم واحد. hands=[{lm:[21 نقطة],name,hand}]
  feed(hands,poseLm,now){
    now=now||performance.now(); S.sim=true;
    const g={landmarks:(hands||[]).map(h=>h.lm),gestures:(hands||[]).map(h=>[{categoryName:h.name||'None',score:.9}]),handedness:(hands||[]).map((h,i)=>[{categoryName:h.hand||('H'+i)}])};
    ingest(g,poseLm?{landmarks:[poseLm]}:null,now); frame(now);
  }
};
requestAnimationFrame(tick);
// رابط مباشر: ‎#xray يفتح وضع التشريح ويشغّل الكاميرا، و‎#cam يشغّل الكاميرا بس
if(/xray|cam/.test(location.hash)){
  const hero=q('#hero'); if(hero) hero.classList.add('gone');
  if(/xray/.test(location.hash)){ S.xray=true; S.ar=true; }
  start();
}
