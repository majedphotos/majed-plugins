// مراية الأشعة: الكاميرا تتبع اليد، وطبقة تشريح تنلبس عليها وتمشي مع كل مفصل. كل شي على جهازك.
import {FilesetResolver, GestureRecognizer} from './mp/vision_bundle.mjs';
import {begin, draw, loaded, LAYERS} from './hand-warp.js';
const $=s=>document.querySelector(s), BASE=new URL('./mp/',import.meta.url).href;
const v=$('#v'), c=$('#c'), ctx=c.getContext('2d'), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), XL=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const NAMES={bones:'العظام',muscle:'العضلات',tendon:'الأوتار',vessel:'الأوعية'};
const NOTE={bones:'أشعة حقيقية ليد ثانية، مو إيدك',muscle:'رسم توضيحي',tendon:'رسم توضيحي',vessel:'رسم توضيحي'};
let layer='bones', from='bones', wipeT=-1e9, circle=true, labels=true, want=true, a=0, W,H,dpr, gest, stream, lastVT=-1, sim=false;
let hid=0; const hands=new Map(); const cap=document.createElement('canvas'), capx=cap.getContext('2d'); v.style.opacity=0;
function size(){ dpr=Math.min(2,devicePixelRatio||1); W=innerWidth; H=innerHeight; c.width=W*dpr; c.height=H*dpr; } addEventListener('resize',size); size();
const msg=t=>{ $('#msg').textContent=t; $('#msg').hidden=!t; };

/* ---------- الواجهة ---------- */
const bar=$('#bar');
LAYERS.forEach(n=>{ const b=document.createElement('button'); b.textContent=NAMES[n]; b.dataset.l=n; b.onclick=()=>setLayer(n); bar.append(b); });
const mk=(t,f)=>{ const b=document.createElement('button'); b.className='sm'; b.textContent=t; b.onclick=()=>f(b); bar.append(b); return b; };
const cBtn=mk('بدون دائرة',()=>setCircle(!circle)); const lBtn=mk('إخفاء الأسماء',()=>setLabels(!labels));
const sel=document.createElement('select'); sel.className='sm'; sel.title='الكاميرا'; sel.hidden=true; sel.onchange=()=>{ try{localStorage.cam=sel.value}catch(e){} open(sel.value); }; bar.append(sel);
function setLayer(n){ if(n===layer) return; from=layer; layer=n; wipeT=performance.now(); ui(); }
function setCircle(x){ circle=x; cBtn.textContent=x?'بدون دائرة':'بالدائرة'; }
function setLabels(x){ labels=x; lBtn.textContent=x?'إخفاء الأسماء':'إظهار الأسماء'; }
function ui(){ bar.querySelectorAll('[data-l]').forEach(b=>b.classList.toggle('on',b.dataset.l===layer)); } ui();
let cleanT; function poke(){ document.body.classList.remove('clean'); clearTimeout(cleanT); cleanT=setTimeout(()=>document.body.classList.add('clean'),4000); }
addEventListener('mousemove',poke); addEventListener('touchstart',poke);
addEventListener('keydown',e=>{ const i='1234'.indexOf(e.key); if(i>=0) setLayer(LAYERS[i]); const k=e.key.toLowerCase(); if(k==='c') setCircle(!circle); if(k==='l') setLabels(!labels); if(k==='f') document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen(); if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' ') setLayer(LAYERS[(LAYERS.indexOf(layer)+1)%4]); if(e.key==='ArrowLeft'||e.key==='PageUp') setLayer(LAYERS[(LAYERS.indexOf(layer)+3)%4]); });

/* ---------- الصوت ---------- */
const WORDS=[['bones',/عظام|عظم|هيكل|اشعه/],['muscle',/عضل|لحم/],['tendon',/اوتار|وتر|اربطه/],['vessel',/اوعيه|شراي|شريان|عروق|اورده|دم\b|الدم/]];
function hear(t){ t=t.replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/[ًٌٍَُِّْ]/g,''); let best=-1,n=null; for(const [k,re] of WORDS){ const m=[...t.matchAll(new RegExp(re.source,'g'))].pop(); if(m&&m.index>best){best=m.index;n=k;} } if(n){ setLayer(n); return; }
  if(/بدون دايره|بدون دائره|شيل الدايره|شيل الدائره/.test(t)) setCircle(false); else if(/الدايره|الدائره/.test(t)) setCircle(true); }
const SR=window.SpeechRecognition||window.webkitSpeechRecognition; let rec, heard=0;
function listen(){ if(!SR) return; const r=rec=new SR(); r.lang='ar-KW'; r.continuous=r.interimResults=true; heard=Date.now(); r.onresult=e=>{ heard=Date.now(); for(let i=e.resultIndex;i<e.results.length;i++) hear(e.results[i][0].transcript); };
  r.onerror=e=>{ if(e.error==='not-allowed'||e.error==='service-not-allowed') want=false; }; r.onend=()=>{ if(r===rec&&want) setTimeout(listen,400); }; try{ r.start(); }catch(e){ setTimeout(listen,1500); } }
setInterval(()=>{ if(rec&&want&&Date.now()-heard>20000){ const r=rec; rec=null; r.onend=null; try{r.abort()}catch(e){} setTimeout(listen,200); } },2000);   // كروم أحياناً يوقف يسمع بصمت

/* ---------- الكاميرا ---------- */
async function open(id){ if(stream) stream.getTracks().forEach(t=>t.stop()); const q={width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30}}; if(id) q.deviceId={exact:id}; stream=await navigator.mediaDevices.getUserMedia({video:q}); v.srcObject=stream; await v.play().catch(()=>{}); return stream.getVideoTracks()[0].getSettings().deviceId; }
$('#go').onclick=async()=>{ const b=$('#go'); b.textContent='جاري التحميل…'; b.disabled=true; msg('');
  try{
    let saved=''; try{ saved=localStorage.cam||''; }catch(e){}
    let id=await open(saved).catch(e=>{ if(e.name==='NotAllowedError') throw e; return open(); });
    const devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'); const osmo=devs.find(d=>/osmo|pocket/i.test(d.label)); if(!saved&&osmo&&osmo.deviceId!==id) id=await open(osmo.deviceId).catch(()=>id);
    devs.forEach(d=>sel.append(new Option(d.label||'كاميرا',d.deviceId))); sel.value=id; sel.hidden=devs.length<2;
    const fs=await FilesetResolver.forVisionTasks(BASE+'wasm'), mkG=d=>GestureRecognizer.createFromOptions(fs,{baseOptions:{modelAssetPath:BASE+'gesture_recognizer.task',delegate:d},runningMode:'VIDEO',numHands:2,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
    [gest]=await Promise.all([mkG('GPU').catch(()=>mkG('CPU')),loaded]);
    $('#start').hidden=true; bar.hidden=false; poke(); listen();
  }catch(e){ msg(e.name==='NotAllowedError'?'اسمح للكاميرا من أيقونة القفل جنب العنوان':e.name==='NotFoundError'?'ما لقيت كاميرا':'ما اشتغلت: '+(e.message||e)); b.textContent='ابدأ'; b.disabled=false; } };

/* ---------- التتبع ---------- */
function toScreen(l){ const vw=v.videoWidth||16, vh=v.videoHeight||9, s=Math.max(W/vw,H/vh), dw=vw*s, dh=vh*s; return {x:(W-dw)/2+(1-l.x)*dw,y:(H-dh)/2+l.y*dh}; }
function ingest(res,now){ const seen=new Set(); (res.landmarks||[]).forEach((lm,i)=>{ const P=lm.map(toScreen), u0=Math.hypot(P[0].x-P[9].x,P[0].y-P[9].y)||100;
    // نفس الإيد تنعرف بمكانها، مو بيمين ويسار (التتبع يتلخبط فيها أحياناً ويطلّع إيدين فوق بعض)
    let k=null,bd=u0*.8; for(const [q,h] of hands){ const d=Math.hypot(h.P[9].x-P[9].x,h.P[9].y-P[9].y); if(d<bd){bd=d;k=q;} } if(k&&seen.has(k)) return; if(!k) k='h'+(++hid); seen.add(k); const o=hands.get(k);
    // تنعيم: هادي = ثابت، سريع = بلا تأخير
    if(o&&now-o.t<400){ const u=Math.hypot(P[0].x-P[9].x,P[0].y-P[9].y)||100; o.P=o.P.map((q,j)=>{ const d=Math.hypot(P[j].x-q.x,P[j].y-q.y)/u, g=clamp(.3+d*9,.3,1); return XL(q,P[j],g); }); o.t=now; } else hands.set(k,{P,t:now,a:0}); });
  for(const [k,o] of hands) if(now-o.t>180) hands.delete(k); }

/* ---------- الرسم ---------- */
function label(p,t,dx,dy,fs){ const ex=p.x+dx, ey=p.y+dy; ctx.save(); ctx.strokeStyle='rgba(127,224,255,.9)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(ex,ey); ctx.stroke(); ctx.fillStyle='#7fe0ff'; ctx.beginPath(); ctx.arc(p.x,p.y,4,0,7); ctx.fill();
  ctx.font='600 '+fs+'px "Readex Pro",sans-serif'; ctx.direction='rtl'; ctx.textBaseline='middle'; ctx.textAlign=dx<0?'right':'left'; const w=ctx.measureText(t).width+fs, x=clamp(dx<0?ex-w:ex,10,W-w-10); ctx.fillStyle='rgba(3,14,34,.86)'; ctx.beginPath(); ctx.roundRect(x,ey-fs*.85,w,fs*1.7,fs*.5); ctx.fill(); ctx.fillStyle='#eaf6ff'; ctx.textAlign='center'; ctx.fillText(t,x+w/2,ey+1); ctx.restore(); }
// كل اسم: [النقطة، النص، الجهة (1 جهة الإبهام، -1 جهة الخنصر)، الارتفاع]
const LAB={bones:P=>[[XL(P[10],P[11],.5),'السلاميات',-1.15,-.1],[XL(P[0],P[13],.62),'عظام المشط',-.95,0],[XL(P[0],P[9],.12),'عظام الرسغ',-.95,.2],[P[6],'المفصل',.8,-.3]],
 muscle:P=>[[XL(XL(P[1],P[2],.4),P[5],.2),'عضلات الإبهام',.75,.25],[XL(P[0],P[17],.5),'عضلات الخنصر',-.8,.1],[XL(XL(P[9],P[13],.5),P[0],.35),'العضلات بين العظام',-1.2,-.25]],
 tendon:P=>[[XL(P[9],P[10],.4),'الأوتار القابضة',-1.2,-.25],[P[6],'بكرة تثبّت الوتر',.75,-.3],[XL(P[0],P[9],.14),'النفق الرسغي',-1,.2]],
 vessel:P=>[[XL(P[0],P[9],.42),'القوس الشرياني',-1.15,-.05],[XL(P[5],P[6],.5),'شريان الإصبع',.8,-.3],[XL(P[0],P[17],.55),'الأوردة',-.85,.25]]};
function drawLabels(P){ const s=Math.hypot(P[0].x-P[9].x,P[0].y-P[9].y)||1, sd=P[5].x>=P[17].x?1:-1, fs=clamp(Math.round(s*.13),15,30); LAB[layer](P).forEach(([p,t,x,y])=>label(p,t,sd*x*s*1.1,y*s,fs)); }
function frame(now){
  ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,W,H); if(cap.width>300){ const s=Math.max(W/cap.width,H/cap.height), dw=cap.width*s, dh=cap.height*s; ctx.save(); ctx.translate(W,0); ctx.scale(-1,1); ctx.drawImage(cap,(W-dw)/2,(H-dh)/2,dw,dh); ctx.restore(); } const cx=W/2, cy=H*.47, R=Math.min(W,H)*.41;
  const inC=(p,k)=>Math.hypot(p.x-cx,p.y-cy)<R*k;
  const list=[...hands.values()].filter(h=>!circle||inC(h.P[9],.98)||[4,8,12,16,20].filter(i=>inC(h.P[i],.92)).length>=2);
  a+=((list.length?1:0)-a)*(list.length?.22:.12);
  const t=(now-wipeT)/700, top=list.length?Math.min(...list.flatMap(h=>h.P.map(p=>p.y)))-60:0, bot=list.length?Math.max(...list.map(h=>h.P[0].y))+260:H, wipe=t<1?top+(bot-top)*(t*t*(3-2*t)):1e6, shown=t<1?from:layer;
  if(a>.02){
    ctx.save(); if(circle){ ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.clip(); ctx.globalAlpha=a;
      if(v.videoWidth){ const s=Math.max(W/v.videoWidth,H/v.videoHeight), dw=v.videoWidth*s, dh=v.videoHeight*s; ctx.save(); ctx.filter='grayscale(1) brightness(.28)'; ctx.translate(W,0); ctx.scale(-1,1); ctx.drawImage(cap,(W-dw)/2,(H-dh)/2,dw,dh); ctx.restore(); ctx.fillStyle='rgba(4,24,60,.62)'; } else ctx.fillStyle='#04101f';
      ctx.fillRect(cx-R,cy-R,2*R,2*R); ctx.strokeStyle='rgba(90,200,255,.1)'; ctx.lineWidth=1; ctx.beginPath(); for(let g=-R;g<=R;g+=R/6){ ctx.moveTo(cx+g,cy-R); ctx.lineTo(cx+g,cy+R); ctx.moveTo(cx-R,cy+g); ctx.lineTo(cx+R,cy+g); } ctx.stroke(); }
    const gc=begin(W,H,dpr,shown,layer,wipe), scan=circle?cy-R+(now/6)%(2*R):(now/5)%H; list.forEach(h=>draw(h.P,scan,1));
    ctx.globalAlpha=a; ctx.shadowColor='rgba(90,200,255,.55)'; ctx.shadowBlur=22; ctx.drawImage(gc,0,0,W,H); ctx.restore();
    if(labels&&list[0]&&a>.6&&t>1) drawLabels(list[0].P);
  }
  if(circle){ ctx.save(); ctx.shadowColor='rgba(110,220,255,.95)'; ctx.shadowBlur=8+26*a; ctx.strokeStyle='rgba(127,224,255,'+(.55+.45*a)+')'; ctx.lineWidth=2.5+2.5*a; ctx.setLineDash(a>.5?[]:[14,10]); ctx.lineDashOffset=-now/40; ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.stroke(); ctx.restore(); }
  ctx.save(); ctx.textAlign='center'; ctx.direction='rtl'; ctx.shadowColor='rgba(0,0,0,.8)'; ctx.shadowBlur=10; ctx.fillStyle='#eaf6ff';
  if(circle&&a<.5&&!$('#start').offsetParent){ ctx.globalAlpha=1-a*2; ctx.font='600 '+Math.round(R*.085)+'px "Readex Pro"'; ctx.fillText('حط إيدك في الدائرة',cx,cy); }
  else if(a>.5){ ctx.globalAlpha=a; ctx.font='600 '+Math.round(R*.09)+'px "Readex Pro"'; ctx.fillText(NAMES[layer],cx,circle?cy-R-R*.045:H*.9); ctx.font='400 '+Math.round(R*.042)+'px "Readex Pro"'; ctx.globalAlpha=a*.75; ctx.fillText(NOTE[layer],cx,circle?cy+R+R*.08:H*.9+R*.07); } ctx.restore();
}
function tick(){ requestAnimationFrame(tick); const now=performance.now(); if(sim) return; if(gest&&v.readyState>=2&&v.currentTime!==lastVT){ lastVT=v.currentTime; if(cap.width!==v.videoWidth){cap.width=v.videoWidth;cap.height=v.videoHeight;} capx.drawImage(v,0,0); try{ ingest(gest.recognizeForVideo(cap,now),now); }catch(e){} } frame(now); }
requestAnimationFrame(tick);
window.XR={hear,setLayer,setCircle,get layer(){return layer},hands,feed(list,now=performance.now()){ sim=true; ingest({landmarks:list,handedness:list.map((_,i)=>[{categoryName:'H'+i}])},now); frame(now); }};
