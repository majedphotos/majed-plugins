// أشعة حقيقية ليد بشرية (CC0، ويكيميديا: Mikael Häggström) تنلبس على يد المتحدث وتمشي مع كل مفصل.
// الطريقة: شبكة فوق صورة الأشعة، كل نقطة فيها مربوطة بعظامها، والعظام تتحرك مع نقاط MediaPipe الـ21.
const IW=733, IH=1041;   // إحداثيات القياس على الصورة
const REST=[[272,840],[428,771],[547,661],[620,553],[682,477],[419,475],[464,307],[484,206],[495,122],[317,452],[326,261],[330,142],[326,47],[228,466],[208,289],[197,175],[186,88],[153,508],[106,379],[75,294],[53,223]].map(([x,y])=>({x,y}));
const CH=[[0,1,2,3,4],[0,5,6,7,8],[0,9,10,11,12],[0,13,14,15,16],[0,17,18,19,20]];
const SEG=[]; CH.forEach((c,f)=>{ for(let i=0;i<c.length-1;i++) SEG.push({a:c[i],b:c[i+1],f,lvl:i}); });
const FORE=SEG.length; SEG.push({a:0,b:-1,f:5,lvl:0});          // الساعد
const FR={x:258,y:1041};
const NX=64, NY=90;
function segDist(px,py,A,B){ const dx=B.x-A.x,dy=B.y-A.y,t=Math.max(0,Math.min(1,((px-A.x)*dx+(py-A.y)*dy)/(dx*dx+dy*dy))); return Math.hypot(px-A.x-dx*t,py-A.y-dy*t); }
const V=[], UV=[], IDX=[], WT=[], RAW=[], TAG=[];
const rA=s=>REST[s.a], rB=s=>s.b<0?FR:REST[s.b];
for(let j=0;j<=NY;j++) for(let i=0;i<=NX;i++){
  const x=i/NX*IW, y=j/NY*IH; V.push({x,y}); UV.push(i/NX,j/NY);
  const d=SEG.map(s=>segDist(x,y,rA(s),rB(s)));
  let best=0; d.forEach((v,k)=>{ if(v<d[best]) best=k; });
  const B=SEG[best], palm=B.lvl===0||B.f===5;
  const w=SEG.map((s,k)=>{ const ok=palm?(s.lvl===0||s.f===5):(s.f===B.f); return ok?1/Math.pow(d[k]+14,3):0; });
  const t=w.reduce((a,b)=>a+b,0); RAW.push(w.map(v=>v/t)); TAG.push(palm?-1:B.f);
}
// تنعيم الأوزان بين الجيران (بس مو بين إصبعين) عشان العظم ما يتعرّج
for(let it=0;it<14;it++){ const prev=RAW.map(r=>r);
  for(let j=0;j<=NY;j++) for(let i=0;i<=NX;i++){ const k=j*(NX+1)+i, n=[]; if(i)n.push(k-1); if(i<NX)n.push(k+1); if(j)n.push(k-NX-1); if(j<NY)n.push(k+NX+1);
    const ok=n.filter(q=>TAG[q]===TAG[k]||TAG[q]<0||TAG[k]<0); RAW[k]=prev[k].map((v,c)=>(v+ok.reduce((t,q)=>t+prev[q][c],0))/(1+ok.length)); } }
RAW.forEach(r=>{ const top=r.map((v,k)=>[v,k]).sort((a,b)=>b[0]-a[0]).slice(0,8).filter(q=>q[0]>.002), t=top.reduce((x,q)=>x+q[0],0); WT.push(top.map(q=>[q[0]/t,q[1]])); });
for(let j=0;j<NY;j++) for(let i=0;i<NX;i++){ const a=j*(NX+1)+i; IDX.push(a,a+1,a+NX+1,a+1,a+NX+2,a+NX+1); }
// إحداثيات كل نقطة بالنسبة لعظمها
const LOC=WT.map((ws,vi)=>ws.map(([w,k])=>{ const A=rA(SEG[k]),B=rB(SEG[k]),L=Math.hypot(B.x-A.x,B.y-A.y),ux=(B.x-A.x)/L,uy=(B.y-A.y)/L,dx=V[vi].x-A.x,dy=V[vi].y-A.y; return {w,k,t:(dx*ux+dy*uy)/L,d:-dx*uy+dy*ux}; }));
const restPalm=Math.hypot(REST[9].x-REST[0].x,REST[9].y-REST[0].y);

const cv=document.createElement('canvas'); const gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true});
export const LAYERS=['bones','muscle','tendon','vessel'];
const TEX={}; let prog,U={},posB;
const VS='attribute vec2 p;attribute vec2 uv;uniform vec2 R;varying vec2 v;varying vec2 sp;void main(){v=uv;sp=p;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0.,1.);}';
const FS=`precision highp float;varying vec2 v;varying vec2 sp;uniform sampler2D A,B;uniform float kA,kB,wipe,scan,alpha;uniform vec2 px;
vec4 look(sampler2D T,float k){
  vec4 c=texture2D(T,v); float a=c.a; vec3 q=c.rgb/max(a,.004); float o=smoothstep(.02,.6,a); vec3 col;
  float rim=smoothstep(.98,.45,a)*smoothstep(.02,.3,a)*(1.-smoothstep(.84,.9,v.y));
  if(k<.5){
    float l=clamp(q.r,0.,1.), gx=texture2D(T,v+vec2(px.x,0.)).r-texture2D(T,v-vec2(px.x,0.)).r, gy=texture2D(T,v+vec2(0.,px.y)).r-texture2D(T,v-vec2(0.,px.y)).r;
    float bone=smoothstep(.30,.62,l), e=clamp(length(vec2(gx,gy))*1.6,0.,1.);
    col=mix(vec3(.012,.05,.13),vec3(.05,.24,.44),smoothstep(.05,.36,l));
    col=mix(col,mix(vec3(.30,.62,.86),vec3(.93,.99,1.),smoothstep(.34,.86,l)),bone)+vec3(.3,.7,1.)*e*.22;
  }else{ col=q*(k>2.5?1.18:1.04)+vec3(.012,.03,.07)*(1.-smoothstep(.0,.25,max(q.r,max(q.g,q.b)))); }
  col+=vec3(.2,.75,1.)*rim*.8; return vec4(col,o);
}
void main(){
  float w=sp.y-wipe; vec4 c=w<0.?look(B,kB):look(A,kA); if(c.a<.02) discard;
  float s=exp(-pow((sp.y-scan)/16.,2.))*step(kA,.5)*step(kB,.5), g=exp(-pow(w/10.,2.));
  vec3 col=c.rgb+vec3(.25,.7,1.)*s*.35+vec3(.45,.9,1.)*g*1.3;
  float o=c.a*alpha; gl_FragColor=vec4(col*o,o);
}`;
const sh=(t,src)=>{ const o=gl.createShader(t); gl.shaderSource(o,src); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
prog=gl.createProgram(); gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS)); gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS)); gl.linkProgram(prog); gl.useProgram(prog);
['R','A','B','kA','kB','wipe','scan','alpha','px'].forEach(n=>U[n]=gl.getUniformLocation(prog,n));
posB=gl.createBuffer(); const uvB=gl.createBuffer(), ib=gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,uvB); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(UV),gl.STATIC_DRAW); const lu=gl.getAttribLocation(prog,'uv'); gl.enableVertexAttribArray(lu); gl.vertexAttribPointer(lu,2,gl.FLOAT,false,0,0);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(IDX),gl.STATIC_DRAW);
gl.bindBuffer(gl.ARRAY_BUFFER,posB); const lp=gl.getAttribLocation(prog,'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(U.A,0); gl.uniform1i(U.B,1); gl.uniform2f(U.px,1.4/1024,1.4/1454);
export const loaded=Promise.all(LAYERS.map(n=>new Promise((ok,no)=>{ const im=new Image(); im.onload=()=>{ const t=gl.createTexture(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,q,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); TEX[n]=t; ok(); }; im.onerror=no; im.src=new URL('./l-'+n+'.webp',import.meta.url).href; })));
const pos=new Float32Array(V.length*2);
export function begin(W,H,dpr,from,to,wipe){ const w=Math.round(W*dpr),h=Math.round(H*dpr); if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;} gl.viewport(0,0,w,h); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(U.R,W,H);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,TEX[from]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,TEX[to]); gl.uniform1f(U.kA,LAYERS.indexOf(from)); gl.uniform1f(U.kB,LAYERS.indexOf(to)); gl.uniform1f(U.wipe,wipe); return cv; }
export function draw(P,scan,alpha,elbow){
  const chirS=(P[5].x-P[0].x)*(P[17].y-P[0].y)-(P[5].y-P[0].y)*(P[17].x-P[0].x), chirR=(REST[5].x-REST[0].x)*(REST[17].y-REST[0].y)-(REST[5].y-REST[0].y)*(REST[17].x-REST[0].x);
  const flip=Math.sign(chirS)===Math.sign(chirR)?1:-1;
  // العرض من أكبر قياس للكف، فما تنحف العظام لما تميل الإيد
  const len=Math.hypot(P[9].x-P[0].x,P[9].y-P[0].y), wid=Math.hypot(P[5].x-P[17].x,P[5].y-P[17].y), g=Math.max(len/restPalm,wid/Math.hypot(REST[5].x-REST[17].x,REST[5].y-REST[17].y)*.9);
  let ux=P[0].x-P[9].x, uy=P[0].y-P[9].y; if(elbow){ const ex=elbow.x-P[0].x,ey=elbow.y-P[0].y,m=Math.hypot(ex,ey)||1; if(m>len*.8){ ux=ex;uy=ey; } }
  const um=Math.hypot(ux,uy)||1, FS_={x:P[0].x+ux/um*Math.hypot(FR.x-REST[0].x,FR.y-REST[0].y)*g,y:P[0].y+uy/um*Math.hypot(FR.x-REST[0].x,FR.y-REST[0].y)*g};
  const T=SEG.map((s,k)=>{ const A=P[s.a],B=k===FORE?FS_:P[s.b],dx=B.x-A.x,dy=B.y-A.y,L=Math.hypot(dx,dy)||1; return {A,dx,dy,nx:-dy/L,ny:dx/L,w:g*flip}; });
  for(let i=0;i<LOC.length;i++){ let x=0,y=0; for(const q of LOC[i]){ const t=T[q.k]; x+=q.w*(t.A.x+t.dx*q.t+t.nx*q.d*t.w); y+=q.w*(t.A.y+t.dy*q.t+t.ny*q.d*t.w); } pos[i*2]=x; pos[i*2+1]=y; }
  gl.bindBuffer(gl.ARRAY_BUFFER,posB); gl.bufferData(gl.ARRAY_BUFFER,pos,gl.DYNAMIC_DRAW);
  gl.uniform1f(U.scan,scan); gl.uniform1f(U.alpha,alpha);
  gl.drawElements(gl.TRIANGLES,IDX.length,gl.UNSIGNED_SHORT,0);
}
