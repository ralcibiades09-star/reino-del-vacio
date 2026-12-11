/** Arena 1v1 - módulo principal (limpio, ESM) */
import { CONFIG, getPalette } from '../shared/config.js';
import { audio, SFX, MUSIC } from '../shared/audio.js';
import { screenEffects } from '../shared/fx.js';
import { loadSettings, showToast, startTutorial, shouldShowTutorial, createSettingsPanel } from '../shared/ui.js';
import { makeControls } from '../../controls.js';

// ---- Constantes base ----
const W=640,H=360,FY=322,GR=1050;
const cv=document.getElementById('c'),g=cv.getContext('2d');let DPR=1,Z=1,OX=0,OY=0;
const $=id=>document.getElementById(id),clamp=(v,a,b)=>v<a?a:v>b?b:v,rnd=(a,b)=>a+Math.random()*(b-a);
// ---------- audio (usa WebAudio interno, respeta ajustes compartidos) ----------
let ac,NB;
const ctxA=()=>{ if(!ac) ac = audio.ensure() || new (window.AudioContext||window.webkitAudioContext)(); return ac; };
function beep(f,f2,d,t,v){if(net&&net.host&&net.go)EV.push(['b',f,f2,d,t,v]);try{if(audio.muted) return; const A=ctxA(); if(!A) return; const o=A.createOscillator(),n=A.createGain(),T=A.currentTime;
 o.type=t;o.frequency.setValueAtTime(f,T);o.frequency.exponentialRampToValueAtTime(Math.max(1,f2),T+d);n.gain.setValueAtTime(v*(audio.sfxVolume??0.8),T);
 n.gain.exponentialRampToValueAtTime(.001,T+d);o.connect(n).connect(A.destination);o.start();o.stop(T+d)}catch(e){}}
function noise(d,v,fq){if(net&&net.host&&net.go)EV.push(['n',d,v,fq]);try{if(audio.muted) return; const A=ctxA(); if(!A) return;
 if(!NB){NB=A.createBuffer(1,A.sampleRate,A.sampleRate);const a=NB.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
 const s=A.createBufferSource(),f=A.createBiquadFilter(),n=A.createGain(),T=A.currentTime;s.buffer=NB;f.type='lowpass';f.frequency.setValueAtTime(fq,T);
 f.frequency.exponentialRampToValueAtTime(80,T+d);n.gain.setValueAtTime(v*(audio.sfxVolume??0.8),T);n.gain.exponentialRampToValueAtTime(.001,T+d);
 s.connect(f).connect(n).connect(A.destination);s.start();s.stop(T+d)}catch(e){}}

// ---------- fondo ----------
const BG=document.createElement('canvas');BG.width=W;BG.height=H;
(function(){const x=BG.getContext('2d');let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;
 let gr=x.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#0a0520');gr.addColorStop(.65,'#2a1458');gr.addColorStop(1,'#4a2a7a');
 x.fillStyle=gr;x.fillRect(0,0,W,H);
 x.fillStyle='#fff';for(let i=0;i<90;i++){x.globalAlpha=.3+R()*.7;x.fillRect(R()*W|0,R()*200|0,R()<.2?2:1,1)}x.globalAlpha=1;
 gr=x.createRadialGradient(470,95,10,470,95,110);gr.addColorStop(0,'#b79cff88');gr.addColorStop(1,'#b79cff00');x.fillStyle=gr;x.fillRect(340,0,260,230);
 x.fillStyle='#e9ddff';x.beginPath();x.arc(470,95,40,0,6.3);x.fill();x.fillStyle='#c9b6f0';x.beginPath();x.arc(458,88,9,0,6.3);x.arc(484,108,6,0,6.3);x.fill();
 [['#1a0f3a',250,.012,60],['#120a2a',285,.02,45]].forEach(([c,b,f,a],k)=>{x.fillStyle=c;x.beginPath();x.moveTo(0,H);
  for(let i=0;i<=W;i+=8)x.lineTo(i,b-Math.abs(Math.sin(i*f+k*2))*a-Math.sin(i*f*3.1)*10);x.lineTo(W,H);x.fill()});
 x.fillStyle='#0d0720';[60,150,490,585].forEach((px,i)=>{const h=90+i%2*40;x.fillRect(px,FY-h,22,h);x.fillRect(px-5,FY-h-8,32,8);x.fillRect(px-5,FY-8,32,8)});
 gr=x.createLinearGradient(0,FY-8,0,H);gr.addColorStop(0,'#2b1a55');gr.addColorStop(1,'#0e0820');x.fillStyle=gr;x.fillRect(0,FY-8,W,H);
 x.strokeStyle='#5b3fb0';x.lineWidth=1;x.beginPath();x.moveTo(0,FY-8);x.lineTo(W,FY-8);x.stroke();
 x.globalAlpha=.35;for(let i=-10;i<=W+10;i+=40){x.beginPath();x.moveTo(i,FY-8);x.lineTo(W/2+(i-W/2)*2.2,H);x.stroke()}
 for(let j=1;j<4;j++){x.beginPath();x.moveTo(0,FY-8+j*j*4);x.lineTo(W,FY-8+j*j*4);x.stroke()}
 x.strokeStyle='#b79cff';x.globalAlpha=.5;x.beginPath();x.ellipse(W/2,FY+14,150,12,0,0,6.3);x.stroke();x.beginPath();x.ellipse(W/2,FY+14,100,8,0,0,6.3);x.stroke();
})();

// fondo estilo 90s: mitad de resolución, colores reducidos y tramado (dithering) ordenado en los degradados
(function(){const x=BG.getContext('2d'),s=document.createElement('canvas'),w2=W/2,h2=H/2;s.width=w2;s.height=h2;const q=s.getContext('2d');q.imageSmoothingEnabled=true;q.drawImage(BG,0,0,w2,h2);
 const d=q.getImageData(0,0,w2,h2),p=d.data,B=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],L=14;
 for(let y=0;y<h2;y++)for(let u=0;u<w2;u++){const i=(y*w2+u)*4,t=(B[(y&3)*4+(u&3)]/16-.5)*L*1.6;for(let c=0;c<3;c++)p[i+c]=Math.max(0,Math.min(255,Math.round((p[i+c]+t)/L)*L))}
 q.putImageData(d,0,0);x.imageSmoothingEnabled=false;x.clearRect(0,0,W,H);x.drawImage(s,0,0,W,H)})();

// ---------- escenarios multicapa: 4 fondos seleccionables y rotativos ----------
// La imagen completa se muestra ajustada al área de juego (16:9) y se panea con
// parallax según la posición media de los jugadores; encima van partículas y clima.
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const LOW_W=480,LOW_H=270;
// Margen extra del fondo para poder paneharlo sin que se vean los bordes.
const BG_OVX=16,BG_OVY=9;
const STAGES=[
 {key:'eclipse-volcan',file:'fondos/eclipse-volcan.jpg',name:'ECLIPSE DE VOLCÁN',col:'#ff7a2a',col2:'#ffd86b',flash:'#ffcf7a',
  tint:'#1a0a16',ambCount:56,
  ambCols:['#ffb21a','#ff6a2a','#ffe9a0','#ff4a1a'],ambVy:[-30,-10],ambVx:[-6,10],ambSize:[1,3],focus:[.63,.23]},
 {key:'rios-lava',file:'fondos/rios-lava.jpg',name:'RÍOS DE LAVA',col:'#ff5a1a',col2:'#ffd23a',flash:'#ff9a3a',
  tint:'#1a0808',ambCount:62,
  ambCols:['#ffd23a','#ff7a1a','#ffe9a0','#ff3a08'],ambVy:[-38,-14],ambVx:[-4,12],ambSize:[1,3],focus:[.5,.3]},
 {key:'canon-atardecer',file:'fondos/canon-atardecer.jpg',name:'CAÑÓN DEL ATARDECER',col:'#ffb21a',col2:'#ffd86b',flash:'#ffe0a0',
  tint:'#1c0e12',ambCount:46,
  ambCols:['#ffd86b','#ffb21a','#ffe9a0','#ff8a2b'],ambVy:[-4,8],ambVx:[-18,18],ambSize:[1,2],focus:[.5,.2]},
 {key:'castillo-purpura',file:'fondos/castillo-purpura.jpg',name:'CASTILLO PÚRPURA',col:'#b79cff',col2:'#ff6fb5',flash:'#d9c8ff',
  tint:'#0c0720',ambCount:50,
  ambCols:['#b79cff','#d9c8ff','#7c5cf0','#ff6fb5'],ambVy:[-7,5],ambVx:[-12,12],ambSize:[1,3],focus:[.5,.28],
  wins:[[.31,.41,3,4],[.36,.44,4,3],[.42,.38,3,5],[.48,.46,4,4],[.55,.4,3,4],[.61,.45,4,3],[.66,.39,3,4],[.71,.44,3,5],[.45,.55,5,3],[.58,.56,4,3]]}
];
let stageIdx=0,stageAuto=true,stageFocus=W/2,stageToast=0,stageRounds=0,AMB=[];
const stageFx={kx:0,ky:0,kvx:0,kvy:0,flash:0,glow:0,pulse:0,pulseX:W/2,pulseY:H*.3,bolt:0,boltSegs:null,
 wave:0,waveX:W/2,waveY:FY,gust:0,gustX:W/2,gustDir:1,flick:0,fog:0,fogX:W/2,fogY:H*.5,autoT:4};
const stageBtns=[];

function ditherCtx(x,w,h,amt){
 if(!amt)return;try{
  const d=x.getImageData(0,0,w,h),p=d.data;
  for(let y=0;y<h;y++)for(let u=0;u<w;u++){const i=(y*w+u)*4,t=(BAYER[(y&3)*4+(u&3)]/16-.5)*amt;
   for(let c=0;c<3;c++)p[i+c]=Math.max(0,Math.min(255,p[i+c]+t))}
  x.putImageData(d,0,0);
 }catch(e){}
}
function makeStageFill(img){
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 const low=document.createElement('canvas');low.width=LOW_W;low.height=LOW_H;const lx=low.getContext('2d');
 lx.imageSmoothingEnabled=true;lx.drawImage(img,0,0,low.width,low.height);
 ditherCtx(lx,low.width,low.height,6);
 x.imageSmoothingEnabled=false;x.drawImage(low,0,0,low.width,low.height,0,0,W,H);
 return c;
}
function buildStageLayers(def,img){
 // Un solo fondo completo a 16:9 (la imagen original ya es 640x360 de proporción):
 // se dibuja entero, con un pequeño margen extra para poder desplazarlo con el parallax.
 // Así nunca se recorta ni se parten las capas.
 const cw=W+BG_OVX*2,ch=H+BG_OVY*2;
 const c=document.createElement('canvas');c.width=cw;c.height=ch;const x=c.getContext('2d');
 const low=document.createElement('canvas');low.width=LOW_W;low.height=LOW_H;const lx=low.getContext('2d');
 lx.imageSmoothingEnabled=true;lx.drawImage(img,0,0,low.width,low.height);
 if(def.tint){lx.globalCompositeOperation='source-atop';lx.globalAlpha=.06;lx.fillStyle=def.tint;lx.fillRect(0,0,low.width,low.height);lx.globalAlpha=1;lx.globalCompositeOperation='source-over'}
 ditherCtx(lx,low.width,low.height,6);
 x.imageSmoothingEnabled=false;x.drawImage(low,0,0,low.width,low.height,0,0,cw,ch);
 def.fillC=makeStageFill(img);
 def.layers=[{c,ox:-BG_OVX,oy:-BG_OVY,alpha:1,drift:1.6,driftSpeed:.2,phase:1.7}];
}
STAGES.forEach(def=>{const im=new Image();im.decoding='async';im.onload=()=>buildStageLayers(def,im);im.onerror=()=>{};im.src=def.file;def.img=im});
function stageDef(){return STAGES[stageIdx]}
function stageFillSrc(){const d=stageDef();return d.fillC||(d.layers&&d.layers[0]?d.layers[0].c:BG)}
function makeAmb(def){
 const p={x:rnd(-10,W+10),y:rnd(0,H),vx:rnd(def.ambVx[0],def.ambVx[1]),vy:rnd(def.ambVy[0],def.ambVy[1]),
  size:rnd(def.ambSize[0],def.ambSize[1]),c:def.ambCols[(Math.random()*def.ambCols.length)|0],
  ph:rnd(0,6.283),a:rnd(.25,.8),depth:rnd(.15,1),sp:rnd(.5,1.6)};
 p.bvx=p.vx;p.bvy=p.vy;return p;
}
function resetAmbient(def){AMB=[];for(let i=0;i<(def.ambCount||50);i++)AMB.push(makeAmb(def))}
function refreshStageUI(){
 stageBtns.forEach((b,i)=>b.classList.toggle('sel',i===stageIdx&&!stageAuto));
 const ab=document.getElementById('auto-stage');
 if(ab){ab.classList.toggle('on',stageAuto);ab.textContent='ROTAR: '+(stageAuto?'SÍ':'NO')}
}
function setStage(i){
 stageIdx=((i%STAGES.length)+STAGES.length)%STAGES.length;const def=stageDef();
 stageFocus=W/2;
 Object.assign(stageFx,{kx:0,ky:0,kvx:0,kvy:0,flash:0,glow:0,pulse:0,pulseX:def.focus[0]*W,pulseY:def.focus[1]*H,
  bolt:0,boltSegs:null,wave:0,waveX:W/2,waveY:FY,gust:0,gustX:W/2,gustDir:1,flick:0,fog:0,fogX:W/2,fogY:H*.5,autoT:rnd(3.5,7)});
 stageToast=2.2;resetAmbient(def);refreshStageUI();
}
function buildStageUI(){
 const host=document.getElementById('stages');if(!host)return;
 const lab=document.createElement('span');lab.textContent='ESCENARIO:';host.appendChild(lab);
 STAGES.forEach((s,i)=>{const b=document.createElement('button');b.textContent=s.name;b.title=s.name;
  b.onclick=()=>{stageAuto=false;setStage(i);try{beep(520,780,.06,'square',.04)}catch(e){}};host.appendChild(b);stageBtns.push(b)});
 const ab=document.createElement('button');ab.id='auto-stage';ab.className='auto';
 ab.onclick=()=>{stageAuto=!stageAuto;if(stageAuto)setStage(stageIdx+1);else refreshStageUI();try{beep(stageAuto?640:360,stageAuto?920:220,.08,'square',.05)}catch(e){}};
 host.appendChild(ab);refreshStageUI();
}
function makeBoltSegs(x0,y0,x1,y1){
 const segs=[];const N=10;let x=x0,y=y0;
 for(let i=1;i<=N;i++){const t=i/N,nx=x0+(x1-x0)*t+rnd(-18,18),ny=y0+(y1-y0)*t;
  segs.push([x,y,nx,ny]);x=nx;y=ny;
  if(i===4||i===7){let bx=nx,by=ny;for(let j=0;j<3;j++){const bx2=bx+rnd(-32,32),by2=by+rnd(10,30);segs.push([bx,by,bx2,by2]);bx=bx2;by=by2}}}
 return segs;
}
function autoLightning(def){
 stageFx.bolt=1;stageFx.flash=Math.max(stageFx.flash,.24);stageFx.pulse=Math.max(stageFx.pulse,.34);
 const cx=def.focus[0]*W;stageFx.boltSegs=makeBoltSegs(cx+rnd(-60,60),0,cx+rnd(-40,40),H*.55);
}
function autoStageFx(def){
 if(def.key==='eclipse-volcan')autoLightning(def);
 else if(def.key==='rios-lava'){stageFx.glow=Math.min(1.2,stageFx.glow+.4);stageFx.wave=Math.max(stageFx.wave,.4);stageFx.waveX=rnd(W*.2,W*.8);stageFx.waveY=FY}
 else if(def.key==='canon-atardecer'){stageFx.gust=Math.min(1.2,stageFx.gust+.45);stageFx.gustX=rnd(W*.2,W*.8);stageFx.gustDir=Math.random()<.5?-1:1}
 else{stageFx.flick=Math.min(1,stageFx.flick+.55);stageFx.fog=Math.min(1,stageFx.fog+.4);stageFx.fogX=rnd(W*.2,W*.8);stageFx.fogY=rnd(H*.35,H*.7)}
}
function updateAmbient(dt,def){
 for(const p of AMB){
  const tx=p.bvx+(def.key==='canon-atardecer'?Math.sin(fl*.9+p.ph)*8:0);
  p.vx+=(tx-p.vx)*Math.min(1,dt*1.6);p.vy+=(p.bvy-p.vy)*Math.min(1,dt*1.2);
  p.x+=p.vx*dt;p.y+=p.vy*dt;
  if(p.y<-14){p.y=H+12;p.x=rnd(0,W)}else if(p.y>H+14){p.y=-12;p.x=rnd(0,W)}
  if(p.x<-16)p.x=W+14;else if(p.x>W+16)p.x=-14;
 }
}
function pushAmbient(x,y,force,radius){
 for(const p of AMB){
  const dx=p.x-x,dy=p.y-y,d2=dx*dx+dy*dy;if(d2>radius*radius)continue;
  const d=Math.sqrt(d2)||1,f=force*(1-d/radius);
  p.vx+=dx/d*f;p.vy+=dy/d*f;
 }
}
// Reacción de escenario: la usan ataques, proyectiles, golpes fuertes y ultimates.
function triggerStageReaction({type='hit',x=W/2,y=H/2,color=null,intensity=1}={}){
 if(!isFinite(x)||!isFinite(y))return;
 const def=stageDef();intensity=clamp(intensity,0,4);
 pushAmbient(x,y,30+intensity*55,50+intensity*55);
 const n=Math.min(28,Math.round(2+intensity*5));
 for(let i=0;i<n;i++){const a=rnd(0,6.283),s=rnd(18,50+intensity*45),pal=color?[color]:def.ambCols;
  SP.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-18,l:rnd(.22,.6),c:pal[(Math.random()*pal.length)|0],g:90})}
 const strong=intensity>=1||['impact','ultimate','heavy'].includes(type);
 if(strong){const dir=Math.sign(x-W/2)||1,pw=intensity*(type==='ultimate'?26:type==='impact'?15:10);
  stageFx.kvx+=dir*pw;stageFx.kvy+=rnd(-pw*.4,pw*.4);
  stageFx.flash=Math.max(stageFx.flash,Math.min(.5,(type==='ultimate'?.5:.2)*intensity))}
 if(def.key==='eclipse-volcan'){
  stageFx.pulse=Math.max(stageFx.pulse,Math.min(1,.28+intensity*.22));
  if(strong){stageFx.bolt=1;stageFx.boltSegs=makeBoltSegs(x+rnd(-40,40),0,x+rnd(-30,30),H*.55);stageFx.flash=Math.max(stageFx.flash,.35+intensity*.1)}
 }else if(def.key==='rios-lava'){
  stageFx.wave=Math.max(stageFx.wave,Math.min(1,.5+intensity*.2));stageFx.waveX=x;stageFx.waveY=y;
  stageFx.glow=Math.min(1.5,stageFx.glow+.2+intensity*.18);
  for(let i=0;i<n;i++){const a=rnd(-3.4,-.2);SP.push({x,y,vx:Math.cos(a)*rnd(40,150),vy:Math.sin(a)*rnd(70,190),l:rnd(.5,1.2),c:def.ambCols[(Math.random()*3)|0],g:160})}
 }else if(def.key==='canon-atardecer'){
  stageFx.gust=Math.min(1.4,stageFx.gust+.35+intensity*.25);stageFx.gustX=x;stageFx.gustDir=x<W/2?1:-1;
  for(let i=0;i<n;i++)SP.push({x,y,vx:rnd(-160,160),vy:rnd(-70,30),l:rnd(.35,.9),c:'#ffd86b',g:20});
 }else{
  stageFx.flick=Math.min(1.2,stageFx.flick+.35+intensity*.2);
  if(strong){stageFx.fog=Math.min(1,stageFx.fog+.35+intensity*.18);stageFx.fogX=x;stageFx.fogY=y}
  for(let i=0;i<n;i++)SP.push({x,y,vx:rnd(-50,50),vy:rnd(-70,10),l:rnd(.35,.9),c:i%2?def.col2:'#d9c8ff',g:30});
 }
}
if(typeof window!=='undefined')window.triggerStageReaction=triggerStageReaction;

function updateStage(dt){
 const def=stageDef();
 let focus=W/2;if(pl&&pl[0]&&pl[1])focus=clamp((pl[0].x+pl[1].x)/2,W*.22,W*.78);
 stageFocus+=(focus-stageFocus)*Math.min(1,dt*2.2);
 const K=110,D=12;
 stageFx.kvx+=(-stageFx.kx*K-stageFx.kvx*D)*dt;stageFx.kvy+=(-stageFx.ky*K-stageFx.kvy*D)*dt;
 stageFx.kx+=stageFx.kvx*dt;stageFx.ky+=stageFx.kvy*dt;
 stageFx.kx=clamp(stageFx.kx,-18,18);stageFx.ky=clamp(stageFx.ky,-14,14);
 stageFx.flash=Math.max(0,stageFx.flash-dt*3);stageFx.glow=Math.max(0,stageFx.glow-dt*1.7);
 stageFx.pulse=Math.max(0,stageFx.pulse-dt*1.5);stageFx.bolt=Math.max(0,stageFx.bolt-dt*2.6);
 stageFx.wave=Math.max(0,stageFx.wave-dt*1.4);stageFx.gust=Math.max(0,stageFx.gust-dt*1.2);
 stageFx.flick=Math.max(0,stageFx.flick-dt*1.05);stageFx.fog=Math.max(0,stageFx.fog-dt*1.1);
 stageToast=Math.max(0,stageToast-dt);stageFx.autoT-=dt;
 if(stageFx.autoT<=0){stageFx.autoT=rnd(3.5,8);autoStageFx(def)}
 if(def.key==='rios-lava')stageFx.glow=Math.max(stageFx.glow,.06+.04*Math.sin(fl*1.6));
 if(def.key==='canon-atardecer')stageFx.gust=Math.max(stageFx.gust,.05+.03*Math.sin(fl*1.1));
 if(def.key==='castillo-purpura'&&Math.random()<dt*.12)stageFx.flick=Math.max(stageFx.flick,.35);
 if(def.key==='eclipse-volcan'&&Math.random()<dt*.08)autoLightning(def);
 updateAmbient(dt,def);
}

function drawStageBackground(){
 const def=stageDef();
 if(!def.layers||!def.layers.length){g.imageSmoothingEnabled=false;g.drawImage(BG,0,0);return}
 g.imageSmoothingEnabled=false;
 const off=clamp(stageFocus-W/2,-W*.28,W*.28);
 for(const L of def.layers){
  // Paneo suave según la posición de los jugadores: el fondo se mueve entero,
  // sin cortar la composición y sin reflejar los bordes.
  const panX=off*.10+stageFx.kx*.3+Math.sin(fl*L.driftSpeed+L.phase)*L.drift;
  const panY=stageFx.ky*.22+Math.sin(fl*L.driftSpeed*.7+L.phase)*.8;
  const x=clamp((L.ox||0)+panX,-BG_OVX,BG_OVX),y=clamp((L.oy||0)+panY,-BG_OVY,BG_OVY);
  g.save();g.globalAlpha=L.alpha;
  g.drawImage(L.c,Math.round(x/2)*2,Math.round(y/2)*2);
  g.restore();
 }
}
function drawEclipseOverlay(def){
 const cx=def.focus[0]*W,cy=def.focus[1]*H,pu=.09+.05*Math.sin(fl*1.3);
 const gr=g.createRadialGradient(cx,cy,2,cx,cy,120);
 gr.addColorStop(0,`rgba(255,120,40,${.15+pu})`);gr.addColorStop(.45,`rgba(255,70,20,${.06+pu*.4})`);gr.addColorStop(1,'rgba(0,0,0,0)');
 g.fillStyle=gr;g.fillRect(cx-140,cy-140,280,280);
 g.save();g.globalAlpha=.28;g.strokeStyle=def.col2;g.lineWidth=2;g.beginPath();g.ellipse(cx,cy,44,44,0,0,6.283);g.stroke();g.restore();
 if(stageFx.pulse>0){const u=1-stageFx.pulse,r=20+u*220;g.save();g.globalAlpha=stageFx.pulse*.85;
  for(let a=0;a<6.283;a+=.16)dot(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.55,def.col2);g.restore()}
 if(stageFx.bolt>0&&stageFx.boltSegs){g.save();g.globalAlpha=Math.min(1,stageFx.bolt*6);g.lineWidth=2;g.strokeStyle='#fff8d8';
  g.beginPath();for(const s of stageFx.boltSegs){g.moveTo(s[0],s[1]);g.lineTo(s[2],s[3])}g.stroke();
  g.globalAlpha*=.5;g.lineWidth=4;g.strokeStyle=def.col2;g.stroke();g.restore()}
 g.save();g.globalAlpha=.12+.04*Math.sin(fl*3);
 for(let i=0;i<5;i++){const y=H-26-i*7;g.fillStyle=i%2?def.col:def.col2;for(let x=0;x<W;x+=10)g.fillRect(x,y+Math.sin(x*.06+fl*2+i)*2,7,1)}
 g.restore();
}
function drawLavaOverlay(def){
 const y0=H*.7,glow=.1+stageFx.glow*.3;
 const gr=g.createLinearGradient(0,y0,0,H);gr.addColorStop(0,'rgba(255,90,10,0)');gr.addColorStop(1,`rgba(255,70,8,${Math.min(.32,glow)})`);
 g.fillStyle=gr;g.fillRect(0,y0,W,H-y0);
 g.save();for(let i=0;i<4;i++){const y=H-14-i*9;g.globalAlpha=.13+stageFx.glow*.16;g.fillStyle=i%2?def.col2:def.col;
  for(let x=0;x<W;x+=8){const yy=y+Math.sin(x*.045+fl*(1.8+i*.25)+i)*2.5;g.fillRect(x,yy,6,2)}}g.restore();
 if(stageFx.wave>0){const u=1-stageFx.wave;g.save();g.globalAlpha=stageFx.wave*.8;g.strokeStyle=def.col2;g.lineWidth=2;
  g.beginPath();g.ellipse(stageFx.waveX,Math.min(FY,stageFx.waveY),30+u*250,8+u*34,0,0,6.283);g.stroke();g.restore()}
 g.save();g.globalAlpha=.06+stageFx.glow*.08;g.fillStyle=def.col;
 for(let i=0;i<10;i++){const x=i*71+Math.sin(fl*.7+i)*20;g.fillRect(x,H*.58+((i*23)%80),2,8+(i%3)*4)}g.restore();
}
function drawCanonOverlay(def){
 const cx=def.focus[0]*W,cy=def.focus[1]*H,sh=.14+.06*Math.sin(fl*1.7);
 const gr=g.createRadialGradient(cx,cy,6,cx,cy,170);
 gr.addColorStop(0,`rgba(255,225,140,${sh+.18})`);gr.addColorStop(.35,`rgba(255,170,60,${sh*.6})`);gr.addColorStop(1,'rgba(0,0,0,0)');
 g.fillStyle=gr;g.fillRect(cx-180,cy-180,360,360);
 g.save();
 for(let i=0;i<8;i++){g.globalAlpha=.08;g.fillStyle=def.col2;const x=((fl*(12+i*3)+i*97)%(W+120))-60;g.fillRect(x,H*.35+i*18,40+i*5,1)}
 if(stageFx.gust>0){g.globalAlpha=Math.min(.6,stageFx.gust*.5);g.fillStyle=def.col2;
  for(let i=0;i<22;i++){const y=H*.48+((i*53)%(H*.4)),x=((fl*140*stageFx.gustDir+i*67)%(W+180))-90;g.fillRect(x,y,18+(i%4)*14,1)}}
 g.restore();
 if(stageFx.gust>.2){g.save();g.globalAlpha=stageFx.gust*.22;g.strokeStyle=def.col2;g.lineWidth=2;
  const u=1-stageFx.gust;g.beginPath();g.ellipse(stageFx.gustX,H*.65,120+u*200,12+u*20,0,0,6.283);g.stroke();g.restore()}
}
function drawCastleOverlay(def){
 g.save();
 for(let i=0;i<5;i++){const y=H*.5+i*22+Math.sin(fl*.45+i*1.7)*5,x=((fl*(9+i*4)+i*150)%(W+280))-140;
  g.globalAlpha=.05+stageFx.fog*.09;g.fillStyle=i%2?def.col2:def.col;g.fillRect(x,y,220+i*18,7)}
 if(stageFx.fog>0){const u=1-stageFx.fog;g.globalAlpha=stageFx.fog*.45;g.strokeStyle=def.col2;g.lineWidth=2;
  g.beginPath();g.ellipse(stageFx.fogX,stageFx.fogY,40+u*190,10+u*28,0,0,6.283);g.stroke()}
 const wins=def.wins||[],base=Math.max(.18,stageFx.flick);
 wins.forEach((q,i)=>{
  const on=stageFx.flick>0?(.3+.7*Math.max(0,Math.sin(fl*17+i*2.3))):(.2+.08*Math.sin(fl*1.4+i));
  const wx=q[0]*W,wy=q[1]*H;
  g.globalAlpha=Math.min(.9,on*(.35+base*.75));g.fillStyle=i%4===0?def.col2:'#ffd86b';
  g.fillRect(Math.round(wx/2)*2,Math.round(wy/2)*2,q[2],q[3]);
  g.globalAlpha*=.35;g.fillRect(wx-2,wy-2,q[2]+4,q[3]+4);
 });
 g.restore();
}
function drawStageOverlay(){
 const def=stageDef();
 if(def.key==='eclipse-volcan')drawEclipseOverlay(def);
 else if(def.key==='rios-lava')drawLavaOverlay(def);
 else if(def.key==='canon-atardecer')drawCanonOverlay(def);
 else drawCastleOverlay(def);
 if(stageFx.flash>0){g.save();g.globalAlpha=Math.min(.5,stageFx.flash*.6);g.fillStyle=def.flash||def.col2;g.fillRect(0,0,W,H);g.restore()}
}
function drawAmbient(front){
 g.save();g.imageSmoothingEnabled=false;
 for(const p of AMB){
  if((p.depth>=.68)!==front)continue;
  const tw=.65+.35*Math.sin(fl*p.sp*2+p.ph),s=Math.max(1,Math.round(p.size));
  g.globalAlpha=p.a*tw*(front?.6:1);g.fillStyle=p.c;
  g.fillRect(Math.round(p.x/2)*2,Math.round(p.y/2)*2,s,s);
 }
 g.restore();
}
function drawStageTitle(){
 if(stageToast<=0||w.sup||w.ph!=='intro')return;
 const def=stageDef();g.save();g.globalAlpha=Math.min(1,stageToast*1.4);
 T(def.name,W/2,92,9,def.col2);g.restore();
}

// ---------- estado ----------
let scene='menu',sel=[ 'sword','archer' ],cpu=true,pl=[],PR=[],SP=[],FX=[],GH=[],w={},rn=1,hs=0,shake=0,flash=0,ts=1,tsT=0,last=0,fl=0,net=null,EV=[],sn=0,
 CN={up:0,p:0,k:0,x:0,dd:0,s1:0,s2:0,th:0},lastIn='',lastInT=0;
const cam={z:1,x:W/2},SUPF=.8;
const HK={},EK={};
const KM=[{},{}];
const ACT=[['l','Mover izquierda'],['r','Mover derecha'],['up','Saltar'],['dn','Bloquear'],['p','Puño (encadena F-F-F)'],['k','Patada (lanzador)'],['x','Súper (100 energía)'],['dd','Dash / esquive atrás'],['s1','Especial 1 (atajo de ↓↘→ + puño)'],['s2','Especial 2 (atajo de →↓↘ + puño)'],['th','Agarre (o puño + patada juntos)']];
const DEF=[{l:'KeyA',r:'KeyD',up:'KeyW',dn:'KeyS',p:'KeyF',k:'KeyG',x:'KeyT',dd:'KeyR',s1:'KeyH',s2:'KeyY',th:'KeyV'},
           {l:'ArrowLeft',r:'ArrowRight',up:'ArrowUp',dn:'ArrowDown',p:'KeyK',k:'KeyL',x:'KeyP',dd:'KeyI',s1:'KeyO',s2:'KeyU',th:'KeyN'}];
const ctl=makeControls({id:'pelea',title:'CONTROLES — ARENA 1 vs 1',slots:1,reserved:['Escape','Enter'],
 actions:[0,1].flatMap(i=>ACT.map(([a,l])=>({id:'p'+i+'.'+a,label:l,group:'JUGADOR '+(i+1)}))),
 defaults:Object.fromEntries([0,1].flatMap(i=>ACT.map(([a])=>['p'+i+'.'+a,[DEF[i][a]]]))),
 onOpen(){for(const k in HK)HK[k]=0;clrE()},onClose(){for(const k in HK)HK[k]=0;clrE();syncKM()},onChange:()=>syncKM()});
function syncKM(){
 [0,1].forEach(i=>ACT.forEach(([a])=>{KM[i][a]=ctl.bindings['p'+i+'.'+a][0]||'None'}));
 const L=(i,a)=>'<b>'+ctl.label('p'+i+'.'+a)+'</b>',h=document.getElementById('help');
 if(h)h.innerHTML='<b>JUGADOR 1:</b> '+L(0,'l')+'/'+L(0,'r')+' mover (doble toque = dash) · '+L(0,'up')+' saltar · '+L(0,'dn')+' bloquear · '+L(0,'p')+' puño · '+L(0,'k')+' patada · '+L(0,'x')+' súper (100) · '+L(0,'dd')+' dash · '+L(0,'s1')+'/'+L(0,'s2')+' especiales · '+L(0,'th')+' agarre<br>'+
  '<b>JUGADOR 2:</b> '+L(1,'l')+'/'+L(1,'r')+' mover · '+L(1,'up')+' saltar · '+L(1,'dn')+' bloquear · '+L(1,'p')+' puño · '+L(1,'k')+' patada · '+L(1,'x')+' súper · '+L(1,'dd')+' dash · '+L(1,'s1')+'/'+L(1,'s2')+' especiales · '+L(1,'th')+' agarre<br>'+
  '<b>ESPADACHÍN:</b> golpes cuerpo a cuerpo (puño×3 encadena, patada lanza al aire) · súper = tajo de área<br>&nbsp; ↓↘→+puño <b>ONDA DE KI</b> · →↓↘+puño <b>CORTE ASCENDENTE</b> (anti-salto) · puño+patada <b>LANZAMIENTO</b><br><b>ABANICO:</b> golpes con abanicos de alcance medio (puño×3 encadena, patada = corte carmesí que lanza al aire) · súper = tormenta de abanicos alrededor<br>&nbsp; ↓↘→+puño <b>ABANICO VOLADOR</b> · →↓↘+puño <b>DANZA ASCENDENTE</b> (anti-salto) · puño+patada <b>GIRO DE SEDA</b><br><b>ARQUERA:</b> puño y patada disparan flechas (puño×3 = ráfaga de 3, patada = flecha pesada) · súper = lluvia de flechas que cruza toda la pantalla · 3 disparos y 6 s de recarga<br>&nbsp; ↓↘→+puño <b>FLECHA PERFORANTE</b> · →↓↘+puño <b>SALTO DE LUNA</b> (anti-salto, gastan 1 disparo) · puño+patada <b>A QUEMARROPA</b><br><b>GUARDIA:</b> la barra azul bajo la vida baja al bloquear; si se vacía, GUARD BREAK. El agarre rompe el bloqueo<br>'+
  '<b>ONLINE:</b> juegas con el personaje de la columna JUGADOR 1 y sirven ambos esquemas de teclas<br>Mejor de 3 rondas · ENTER revancha · ESC menú';
}
syncKM();
addEventListener('keydown',e=>{if(scene==='lobby'&&net&&net.lob){if(e.code==='Escape')netLeave('');else if(e.code==='Enter'||e.code==='Space'){e.preventDefault();lbReady()}else if(e.code==='ArrowLeft'||e.code==='KeyA')lbPick(-1);else if(e.code==='ArrowRight'||e.code==='KeyD')lbPick(1);return}
 if(ctl.isOpen())return;if(!HK[e.code])EK[e.code]=1;HK[e.code]=1;
 if(scene==='fight'&&(e.code.startsWith('Arrow')||e.code==='Space'))e.preventDefault();
 if(scene==='fight'){if(e.code==='Escape'){net?netLeave(''):showMenu()}if(e.code==='Enter'&&w.ph==='mend'){if(!net)startMatch();else netAgain()}}});
addEventListener('keyup',e=>{if(!ctl.isOpen())HK[e.code]=0});
addEventListener('blur',()=>{for(const k in HK)HK[k]=0});

// ---------- datos de personajes ----------
// su = arranque (anticipación), ac = frames activos, rc = recuperación, lg = paso adelante, st = aturdimiento, pb = empuje, lau = lanza al aire
const CL={
 sword:{n:'ESPADACHÍN',col:'#a78bfa',sc:2,spd:140,ult:'ESPADA DEL VACÍO',
  P:[{a:'attack',su:.06,ac:.07,rc:.16,d:5,r:64,lg:150,st:.27,pb:60},
     {a:'combo',su:.06,ac:.07,rc:.16,d:5,r:68,lg:150,st:.27,pb:60},
     {a:'counter',su:.1,ac:.09,rc:.3,d:10,r:84,lg:230,st:.4,pb:170,lau:1}],
  K:{a:'kick',su:.1,ac:.09,rc:.26,d:9,r:78,lg:210,st:.4,pb:130,lau:1},
  A:{a:'air',su:.05,ac:.22,rc:.1,d:7,r:64,st:.4,pb:80,spike:1},
  U:{a:'ultimate',su:.55,ac:.4,rc:.45,hd:5.4,r:190}}, // espadachín: tajo de área, corto alcance, más daño
 archer:{n:'ARQUERA',col:'#ffd86b',sc:2,spd:132,ult:'FLECHA DEL DESTINO',
  // ar:1 = el golpe es un disparo (sp = velocidad de la flecha, n = cuántas flechas, tl = largo de la estela)
  P:[{a:'arrow',ar:1,su:.1,ac:.02,rc:.16,d:4,r:430,sp:580,w:40,h:5,tl:6,st:.27,pb:50},
     {a:'attack',ar:1,su:.08,ac:.02,rc:.16,d:5,r:430,sp:620,w:40,h:5,tl:6,st:.27,pb:50},
     {a:'arrow',ar:1,n:3,su:.14,ac:.02,rc:.3,d:11,r:430,sp:640,w:44,h:6,tl:8,st:.4,pb:170,lau:1}],
  K:{a:'counter',ar:1,su:.14,ac:.02,rc:.26,d:9,r:430,sp:760,w:60,h:7,tl:12,st:.4,pb:140,lau:1},
  A:{a:'air',ar:1,su:.05,ac:.02,rc:.12,d:7,r:430,sp:480,vy:270,w:40,h:5,tl:7,st:.4,pb:80,spike:1},
  U:{a:'ultimate',su:.55,ac:.4,rc:.45,hd:4.6,r:640}}, // súper: lluvia de flechas que cruza toda la pantalla
 // ABANICO: combate cuerpo a cuerpo de alcance medio con abanicos; súper = tormenta de abanicos alrededor
 fan:{n:'ABANICO',col:'#ff6fb5',sc:2,spd:138,ult:'TORMENTA DE ABANICOS',
  P:[{a:'attack',su:.06,ac:.07,rc:.16,d:5,r:72,lg:150,st:.27,pb:60},
     {a:'combo',su:.06,ac:.07,rc:.16,d:5,r:76,lg:150,st:.27,pb:60},
     {a:'dance',su:.1,ac:.09,rc:.3,d:9,r:94,lg:230,st:.4,pb:170,lau:1}],
  K:{a:'corte',su:.12,ac:.1,rc:.26,d:9,r:100,lg:270,st:.4,pb:140,lau:1},
  A:{a:'air',su:.05,ac:.22,rc:.1,d:7,r:70,st:.4,pb:80,spike:1},
  U:{a:'ultimate',su:.55,ac:.4,rc:.45,hd:5,r:250}}
};
// CADENA ETERNA: guardián de las cadenas doradas. Alcance largo y golpes más lentos; sus cadenas ATRAEN al rival (pb negativo = tirón)
// lash = el especial es una cadena que se estira (sin media luna)
CL.chain={n:'CADENA',col:'#ffc83d',sc:2,spd:128,ult:'JUICIO DORADO',
 P:[{a:'attack',su:.09,ac:.08,rc:.2,d:5,r:92,lg:120,st:.27,pb:50},
    {a:'combo',su:.09,ac:.08,rc:.2,d:5,r:100,lg:120,st:.27,pb:50},
    {a:'counter',su:.14,ac:.1,rc:.32,d:9,r:112,lg:200,st:.4,pb:150,lau:1}],
 K:{a:'combo',su:.14,ac:.1,rc:.28,d:9,r:116,lg:230,st:.4,pb:130,lau:1},
 A:{a:'air',su:.06,ac:.22,rc:.1,d:7,r:84,st:.4,pb:80,spike:1},
 U:{a:'ultimate',su:.55,ac:.4,rc:.45,hd:5,r:270}};
// ARQUERA: 3 disparos y luego 6 s de recarga; mientras recarga solo puede golpear con el arco (corto alcance, poco daño)
const AMMAX=3,AMCD=6;
const BASH={P:{a:'attack',su:.08,ac:.07,rc:.2,d:3,r:62,lg:60,st:.22,pb:50},
 K:{a:'counter',su:.12,ac:.08,rc:.26,d:5,r:68,st:.34,pb:110},
 A:{a:'air',su:.05,ac:.22,rc:.1,d:4,r:60,st:.3,pb:60,spike:1}};
// ESPECIALES (↓↘→ + puño / →↓↘ + puño, o los botones ESP 1 / ESP 2) y AGARRE (puño + patada juntos): cada personaje usa su arma
// up = salta con el golpe · inv = invulnerable al inicio · orb = proyectil redondo · spc = solo uno en pantalla · pt/pc = recorte del retrato
Object.assign(CL.sword,{w:'ESPADA DEL VACÍO',pt:[6,0,22,22],pc:[2,0,26,32],
 S:[{nm:'ONDA DE KI',cd:5,a:'combo',ar:1,spc:1,orb:1,su:.16,ac:.02,rc:.32,d:8,r:640,sp:340,w:30,h:9,st:.34,pb:110},
    {nm:'CORTE ASCENDENTE',cd:7,a:'air',up:400,vx:40,inv:.22,su:.05,ac:.3,rc:.32,d:11,r:80,st:.4,pb:90,lau:1}],
 T:{nm:'LANZAMIENTO',a:'counter',su:.12,ac:.05,rc:.42,d:12,r:58,st:.5,pb:280,lau:1}});
Object.assign(CL.archer,{w:'ARCO DIVINO',pt:[6,0,22,22],pc:[2,0,28,32],
 S:[{nm:'FLECHA PERFORANTE',cd:6,a:'arrow',ar:1,su:.22,ac:.02,rc:.34,d:12,r:640,sp:950,w:90,h:8,tl:20,st:.42,pb:230,lau:1},
    {nm:'SALTO DE LUNA',cd:7,a:'air',ar:1,up:350,vx:-120,inv:.28,su:.06,ac:.02,rc:.36,d:9,r:640,sp:560,vy:-300,w:50,h:6,tl:10,st:.4,pb:120,lau:1}],
 T:{nm:'A QUEMARROPA',a:'counter',su:.14,ac:.05,rc:.4,d:11,r:56,st:.5,pb:260,lau:1}});
Object.assign(CL.chain,{w:'GUADAÑA DORADA',pt:[3,0,22,22],pc:[0,0,27,48],
 S:[{nm:'CADENA DORADA',cd:6,a:'chainsp',lash:1,su:.2,ac:.1,rc:.34,d:8,r:250,st:.45,pb:-330},
    {nm:'TORMENTA DORADA',cd:8,a:'storm',up:380,vx:50,inv:.24,su:.06,ac:.3,rc:.34,d:10,r:110,st:.4,pb:100,lau:1}],
 T:{nm:'CADENA ATRAPADORA',a:'counter',su:.14,ac:.05,rc:.42,d:12,r:78,st:.5,pb:280,lau:1}});
Object.assign(CL.fan,{w:'ABANICOS DE SEDA',pt:[8,0,28,28],pc:[4,0,34,34],
 S:[{nm:'ABANICO VOLADOR',cd:5,a:'attack',ar:1,spc:1,orb:1,su:.14,ac:.02,rc:.3,d:7,r:640,sp:470,w:30,h:7,st:.3,pb:90},
    {nm:'DANZA ASCENDENTE',cd:7,a:'dance',up:380,vx:50,inv:.24,su:.06,ac:.3,rc:.34,d:10,r:96,st:.4,pb:100,lau:1}],
 T:{nm:'GIRO DE SEDA',a:'dance',su:.12,ac:.05,rc:.42,d:11,r:62,st:.5,pb:270,lau:1}});
// POSES Y FRASES DE VICTORIA: seq = [animación, cuadro, duración]; luego se mantiene 'hold'. fx = estilo de partículas
// q = frases al ganar una ronda · qm = frases al ganar el combate
Object.assign(CL.sword,{V:{seq:[['attack',0,.1],['attack',4,.1],['attack',6,.14]],hold:['attack',6],fx:'void',
 q:['El vacío ya te reclamó.','Tu espada llegó tarde.','Silencio... así termina todo.','No hay sombra que yo no corte.'],
 qm:['El vacío no perdona. Yo tampoco.','Nadie corta el vacío... salvo yo.']}});
Object.assign(CL.archer,{V:{seq:[['attack',0,.12],['counter',0,.12],['sp_divine',0,.16]],hold:['sp_divine',0],fx:'stars',
 q:['Tu destino ya estaba escrito.','No fallo. Nunca fallo.','Cada flecha halla su blanco.','Mira al cielo. Fue tu último error.'],
 qm:['La luna fue mi testigo.','Mi puntería es la única verdad.']}});
Object.assign(CL.chain,{V:{seq:[['pose',0,.32],['pose',1,.3]],hold:['pose',2],fx:'stars',
 q:['El fin también es un comienzo.','Tus cadenas ya estaban forjadas.','Nadie escapa de la cadena eterna.','Cada eslabón cuenta una condena.'],
 qm:['Juicio dictado. Sentencia cumplida.','Las cadenas nunca olvidan.']}});
Object.assign(CL.fan,{V:{seq:[['dance',0,.1],['dance',1,.1],['dance',2,.1],['dance',3,.14],['tele',2,.1]],hold:['tele',2],fx:'petals',
 q:['¿Eso fue todo? Qué lástima.','La seda corta más profundo.','Baila conmigo... una vez más.','Ni un pétalo fuera de lugar.'],
 qm:['El último baile es mío.','Caíste como un pétalo en otoño.']}});
function winPose(p,V){let t=p.t,i=0;for(;i<V.seq.length;i++){if(t<V.seq[i][2])return[V.seq[i][0],V.seq[i][1]];t-=V.seq[i][2]}return V.hold}
function winFx(p,dt){const V=CL[p.cls].V,pal=PAL[p.cls];p.wfx=(p.wfx||0)-dt;if(p.wfx>0)return;p.wfx=V.fx==='void'?.07:.09;const x=p.x+rnd(-22,22),y=FY-p.y-rnd(4,70);
 if(V.fx==='void')floaters(p.x+rnd(-16,16),FY-p.y-2,pal[rnd(1,3)|0],2);
 else if(V.fx==='stars')floaters(x,y,Math.random()<.5?'#fff':pal[2],2);
 else{const q={x:p.x+rnd(-40,40),y:FY-p.y-110,vx:rnd(-30,30),vy:rnd(20,50),l:rnd(.7,1.2),c:pal[1+(Math.random()*3|0)],g:-10};SP.push(q);if(net&&net.host&&net.go)EV.push(['v',q.x,q.y,q.c,0,q.vx,q.vy,q.g])}}
function floaters(x,y,c,n){if(net&&net.host&&net.go)EV.push(['v',x,y,c,n]);for(let i=0;i<n;i++)SP.push({x,y,vx:rnd(-14,14),vy:rnd(-80,-35),l:rnd(.5,.9),c,g:-30})}
const QCF=[['D'],['F']],DPM=[['F'],['D'],['DF']];
// ¿se completó el comando? (los estados intermedios se saltan; el primero dentro de 'win' s y el último dentro de 'rec' s)
function mot(p,seq,win,rec){const h=p.hist;let j=seq.length-1,lt=-9,ft=-9;
 for(let i=h.length-1;i>=0&&j>=0;i--)if(seq[j].includes(h[i].k)){if(j===seq.length-1)lt=h[i].t;if(j===0)ft=h[i].t;j--}
 return j<0&&p.at-ft<=win&&p.at-lt<=rec}
function startSpecial(p,m,type){p.st='atk';p.t=0;if(p.y<=0)p.vx*=.2;p.bf.p=p.bf.k=p.bf.x=p.bf.s1=p.bf.s2=p.bf.th=0;p.hist.length=0;
 p.atk={m,type,ci:0,t:0,tot:m.su+m.ac+m.rc,hit:0,lg:0,n:0};if(m.inv)p.inv=Math.max(p.inv,m.inv);
 p.spn=m.nm;p.spT=1;p.spc=CL[p.cls].col;noise(.14,.07,2200);beep(260,900,.14,'sawtooth',.05);fxe('ring',p.x,FY+2,90,p.cls)}
function trySpecial(p){const c=CL[p.cls];if(!c.S)return 0;let n=-1;
 if(p.bf.s1>0||(p.bf.p>0&&mot(p,QCF,.45,.4)))n=0;else if(p.bf.s2>0||(p.bf.p>0&&mot(p,DPM,.5,.4)))n=1;
 if(n<0)return 0;const m=c.S[n];
 if(p.scd[n]>0){if(p.bf.s1>0||p.bf.s2>0){p.bf.s1=p.bf.s2=0;p.spn='RECARGANDO '+p.scd[n].toFixed(1)+'s';p.spT=.7;p.spc='#9aa4c8';beep(180,120,.08,'square',.04)}return 0}
 if(m.ar&&p.cls==='archer'&&p.amCd>0)return 0;               // sin flechas: no hay especial de arco
 if(m.spc&&PR.some(q=>q.o===p&&q.spc))return 0;              // un solo proyectil especial a la vez
 startSpecial(p,m,'S');p.scd[n]=m.cd||6;return 1}
function tryThrow(p,o){const c=CL[p.cls];if(!c.T)return 0;
 if(!(p.bf.th>0||(p.bf.p>0&&p.bf.k>0)))return 0;
 if(Math.abs(o.x-p.x)>c.T.r+4||o.y>0||['ko','down','getup','launch','hurt'].includes(o.st))return 0;
 startSpecial(p,c.T,'T');return 1}
const SUPH={st:.36,pb:35},SUPL={st:.4,pb:300,lau:1,big:1};
const PAL={chain:['#ffffff','#fff3a0','#ffd23a','#e09a00','#6a3a00'],sword:['#ffffff','#e6dcff','#b79cff','#7c4df0','#3a1a90'],archer:['#ffffff','#fff6c0','#ffd86b','#ff8a2b','#b8330a'],fan:['#ffffff','#ffd6ec','#ff6fb5','#c81e6a','#5a0a3a']};
const HITP=['#ffffff','#fff3a0','#ffc83d','#ff7a1a','#c8300a'];
const AT={};
const loaded=Promise.all(Object.keys(CL).map(k=>new Promise((ok,ko)=>{const im=new Image();
 im.onload=()=>fetch('assets/'+k+'_px.json').then(r=>r.json()).then(m=>{AT[k]={img:im,meta:m};ok()}).catch(ko);
 im.onerror=ko;im.src='assets/'+k+'_px.png'})));

// ---------- efectos pixel-art (dibujados con cuadrados de 2px, animados por pasos) ----------
const PX=2,hr=(s,i)=>{const v=Math.sin(s*12.9898+i*78.233)*43758.5453;return v-Math.floor(v)};
function disc(x,y,r,c,dith,hole){if(r<1)return;g.fillStyle=c;const R=r/PX,Ri=Math.ceil(R),cx=Math.round(x/PX),cy=Math.round(y/PX);
 for(let j=-Ri;j<=Ri;j++)for(let i=-Ri;i<=Ri;i++){const d2=i*i+j*j;if(d2>R*R||(hole&&d2<hole*hole*R*R))continue;if(dith&&((i+j+cx+cy)&1))continue;g.fillRect((cx+i)*PX,(cy+j)*PX,PX,PX)}}
function dot(x,y,c,n){g.fillStyle=c;const s=(n||1)*PX;g.fillRect(Math.round(x/PX)*PX,Math.round(y/PX)*PX,s,s)}
const FD={lash:.3,beam:.6,slash:.2,hit:.34,blk:.28,dust:.32,boom:.75,ring:.55,twist:.8};
const STAGE_REACT={slash:['attack',1.1,0],lash:['attack',1,0],beam:['projectile',1.2,0],twist:['attack',1.5,0],hit:['impact',.55,1],blk:['impact',.3,1],boom:['impact',2.1,1],ring:['ability',.35,0]};
function addFX(k,x,y,s,col,d){const f={k,x,y,s:s||1,c:col,d:d||0,t:0,sd:Math.random()*1000|0};FX.push(f);
 const sr=STAGE_REACT[k];if(sr)triggerStageReaction({type:sr[0],x,y,color:col&&PAL[col]?PAL[col][2]:null,intensity:sr[1]*(sr[2]?(s||1):1)});
 if(k==='boom'){const pal=col&&PAL[col]||HITP;for(let i=0;i<10+f.s*6;i++){const a=rnd(-3.6,.4),v=rnd(80,200+f.s*60);SP.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:rnd(.25,.5),c:pal[1+(Math.random()*3|0)],g:420})}}}
function fxe(k,x,y,s,col,d){if(net&&net.host&&net.go)EV.push(['f',k,x|0,y|0,s,col||0,d||0]);addFX(k,x,y,s,col,d)}
function spark(x,y,col,n){if(net&&net.host&&net.go)EV.push(['s',x,y,col,n]);for(let i=0;i<n;i++){const a=rnd(0,6.28),s=rnd(60,220);SP.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-40,l:rnd(.12,.3),c:col,g:500})}}
function drawFX(f){const u=Math.min(1,f.t/FD[f.k]),x=f.x,y=f.y,s=f.s,sd=f.sd;
 switch(f.k){
  case 'hit':{ // chispa en estrella + destello (como en el video de efectos)
   const n=6+s*3,rr=(11+10*s)*(1-Math.pow(1-Math.min(1,u*1.5),3)),c=HITP[Math.min(4,(u*5)|0)];
   for(let i=0;i<n;i++){const a=i/n*6.283+hr(sd,i)*.5,L=rr*(.65+.7*hr(sd,i+9)),r0=L*u*.6;
    for(let r=r0;r<=L;r+=PX)dot(x+Math.cos(a)*r,y+Math.sin(a)*r,c)}
   if(u<.32)disc(x,y,(5+3*s)*(1-u*2.6),'#fff');
   if(s>=2&&u<.6){for(let r=0;r<22*s*(1-u);r+=PX){dot(x+f.d*r,y,c);dot(x+f.d*r,y+PX,c)}}
   break}
  case 'beam':{ // lluvia de flechas que cruza la pantalla (súper de la arquera)
   const d=f.d||1,pal=PAL[f.c]||HITP,L=s*Math.min(1,u*5),fade=u>.65?1-(u-.65)/.35:1,th=(9+3*Math.sin(u*40))*fade;
   for(let r=0;r<L;r+=PX){const hh=th*(.55+.45*hr(sd,(r/PX|0)%9));for(let j=-hh;j<=hh;j+=PX)dot(x+d*r,y+j,Math.abs(j)<th*.25?'#fff':Math.abs(j)<th*.6?pal[1]:pal[2])}
   for(let k=(f.t*900)%30;k<L;k+=30)for(let q=0;q<5;q++){dot(x+d*(k-q*PX),y-q*PX,'#fff');dot(x+d*(k-q*PX),y+q*PX,'#fff')}
   if(u<.4)disc(x+d*4,y,10*(1-u*2.2),'#fff');break}
  case 'lash':{ // cadena dorada que se estira en línea recta y se enrolla al final
   const d=f.d||1,pal=PAL[f.c]||HITP,L=s*Math.min(1,u*4),fade=u>.6?1-(u-.6)/.4:1;g.globalAlpha=Math.max(0,fade);
   for(let r=0;r<L;r+=6){const k=(r/6|0),yy=y+Math.sin(k*.9-f.t*30)*3*(1-r/s*.6),c=k%2?pal[2]:'#fff';
    dot(x+d*r,yy,c);dot(x+d*r,yy+PX,c);if(k%2){dot(x+d*(r+2),yy-PX,pal[3]);dot(x+d*(r+2),yy+2*PX,pal[3])}}
   if(u<.55)disc(x+d*L,y,7*(1-u*1.6),'#fff');g.globalAlpha=1;break}
  case 'slash':{ // estela del arma: media luna que barre y se desvanece
   const v=Math.floor(s/1000),r=(s%1000)*(v===2?1.15:1),d=f.d||1,cx=x-d*r*.45,pal=PAL[f.c]||HITP;
   const a0=v===1?1.1:v===2?-1.9:-1.2,a1=v===1?-1.0:v===2?1.3:.9,head=Math.min(1,u*3.2),tail=Math.max(0,(u-.2)*1.3);
   for(let t=tail;t<=head;t+=.02){const q=(t-tail)/Math.max(.05,head-tail),ang=a0+(a1-a0)*t,th=(v===2?13:9)*Math.sin(Math.min(1,q)*2.8+.2)*(1-u*.5);
    for(let j=0;j<th;j+=PX){const rr=r-j;dot(cx+d*Math.cos(ang)*rr,y+Math.sin(ang)*rr*.9,j<th*.35?'#ffffff':j<th*.7?pal[1]:pal[2])}}
   break}
  case 'blk':{const r=(8+6*s)*(.35+u*.8),c=u<.4?'#ffffff':u<.7?'#9fdcff':'#4a86ff';
   for(let a=-1.3;a<=1.3;a+=.12)dot(x+f.d*Math.cos(a)*r*.6,y+Math.sin(a)*r*1.5,c);
   if(u<.3)disc(x,y,5*(1-u*3),'#fff');break}
  case 'dust':{ // polvo corto: nace, se aplasta contra el suelo y se desvanece rápido, sin flotar
   const n=4+(s>1?3:0),k=Math.min(1,u*1.6);
   for(let i=0;i<n;i++){const dir=(i/(n-1)-.5)*2,dx=dir*(6+16*s)*k*(1-.3*u),r=(3+3*s)*(.5+.7*Math.min(1,u*2))*(1-u*.5),yy=y-r*.7-Math.sin(Math.min(1,u*2.2)*3.14)*4*s;
    disc(x+dx,yy,r,i%2?'#8a7bb8':'#a89bd0',u>.45);}
   break}
  case 'boom':{ // explosión: bola de fuego por capas + onda de choque
   const r=(12+17*s)*(1-Math.pow(1-Math.min(1,u*1.7),3)),inn=1-u;
   if(u<.85)disc(x,y,r,'#4a2230',u>.35);
   if(u<.75)disc(x,y,r*.88,'#c8300a',u>.55);
   if(u<.6)disc(x,y,r*.68,'#ff7a1a');
   if(u<.45)disc(x,y,r*.46*inn*1.6,'#ffc83d');
   if(u<.3)disc(x,y,r*.28*(1-u*3),'#ffffff');
   if(u<.45)disc(x,y+2,r*1.35,'#fff3a0',true,.92);break}
  case 'ring':{const c=f.c&&PAL[f.c]?PAL[f.c][u<.4?1:2]:'#fff3a0',rx=s*(.2+Math.min(1,u*1.4)*.8),ry=rx*.22;
   for(let a=0;a<6.283;a+=.07)if(u<.8||((a*7|0)&1))dot(x+Math.cos(a)*rx,y+Math.sin(a)*ry,c);break}
  case 'twist':{ // tornado de fuego en espiral (columna)
   const pal=PAL[f.c]||HITP,H=s,grow=Math.min(1,u*3.2),fade=u>.7?1-(u-.7)/.3:1;
   for(let r=0;r<H*grow;r+=PX){const q=r/H,wd=(8+q*26)*fade;
    for(let b=0;b<3;b++){const ph=q*9-f.t*22+b*2.09,cx=x+Math.sin(ph)*wd,dp=Math.cos(ph),bw=(6+8*q)*(.6+.4*dp)*fade;
     if(q>.82&&((r/PX+b)&1))continue;
     g.fillStyle=pal[dp>.35?1:dp>-.3?2:3];g.fillRect(Math.round((cx-bw/2)/PX)*PX,Math.round((y-r)/PX)*PX,Math.max(PX,Math.round(bw/PX)*PX),PX)}}
   break}
 }}
function fxUpd(dt){
 for(let i=FX.length-1;i>=0;i--){const f=FX[i];f.t+=dt;if(f.t>=FD[f.k])FX.splice(i,1)}
 for(let i=SP.length-1;i>=0;i--){const s=SP[i];s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=(s.g||500)*dt;s.l-=dt;if(s.y>FY+4){s.y=FY+4;s.vy=0;s.vx*=.5}if(s.l<=0)SP.splice(i,1)}
 for(let i=GH.length-1;i>=0;i--){GH[i].t+=dt;if(GH[i].t>.24)GH.splice(i,1)}
 shake=Math.max(0,shake-34*dt);flash=Math.max(0,flash-3.2*dt)}
function projFx(q,dt){if(Math.random()<dt*50){const d=Math.sign(q.vx),pal=PAL[q.cls]||HITP;SP.push({x:q.x-d*8,y:q.y+rnd(-5,5),vx:-d*rnd(20,70),vy:rnd(-40,10),l:rnd(.12,.26),c:pal[1+(Math.random()*3|0)],g:80})}}
// siluetas de color (post-imágenes, destello blanco al recibir golpe)
const SIL={};
function silh(cls,anim,fi,col){const key=cls+anim+fi+col;let c=SIL[key];if(!c){const f=AT[cls].meta[anim][fi];c=document.createElement('canvas');c.width=f.w;c.height=f.h;const x=c.getContext('2d');
 x.imageSmoothingEnabled=false;x.drawImage(AT[cls].img,f.x,f.y,f.w,f.h,0,0,f.w,f.h);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,f.w,f.h);SIL[key]=c}return c}
function ghostTick(p,dt){const on=p.st==='dash'||p.st==='bdash'||(p.st==='atk'&&p.atk&&p.atk.type==='U'&&p.atk.t>.08);
 if(!on){p.gt=0;return}p.gt-=dt;if(p.gt<=0){p.gt=.05;const fa=AT[p.cls].meta[p.anim];GH.push({x:p.x,y:p.y,face:p.face,cls:p.cls,anim:p.anim,fi:p.fi%fa.length,sx:p.sx,sy:p.sy,t:0})}}

// ---------- combate ----------
const BUFK=['p','k','x','up','dd','s1','s2','th'];
const mk=(cls,i)=>{const p={cls,i,wins:0,ai:null,bf:{},pv:{},tp:{}};rst(p,i);return p};
function rst(p,i){Object.assign(p,{x:i?W/2+110:W/2-110,y:0,vx:0,vy:0,face:i?-1:1,hp:100,lag:100,m:0,am:0,amCd:0,gd:100,gdT:0,hist:[],spn:'',spT:0,spc:'#fff',st:'idle',t:0,at:0,anim:'idle',fi:0,atk:null,aired:0,bounced:0,
 sx:1,sy:1,rot:0,hf:0,inv:0,tcd:0,wfx:0,scd:[0,0],sqT:0,cmb:0,cmbT:0,js:0,stun:.3,gt:0,wt:0,dq:0,dqT:0,bf:{},pv:{},tp:{}})}
function startMatch(){try{audio.ensure(); MUSIC.stop(); MUSIC.play('battle');}catch(e){} pl=[mk(sel[0],0),mk(sel[1],1)];if(cpu)pl[1].ai={t:0,cd:0,atk:null,in:{l:0,r:0,dn:0,up:0,p:0,k:0,x:0,dd:0}};rn=1;scene='fight';$('menu').classList.add('hidden');startRound()}
function startRound(){if(stageAuto&&stageRounds++>0)setStage(stageIdx+1);pl.forEach((p,i)=>rst(p,i));PR.length=SP.length=FX.length=GH.length=0;ts=1;tsT=0;hs=0;flash=0;w={ph:'intro',t:0,tm:60,win:-1,msg:'',sup:null,q:null}}
function showMenu(){scene='menu';$('menu').classList.remove('hidden');$('lobby').classList.add('hidden'); try{MUSIC.play('menu');}catch(e){} }
const nz=(p,k)=>p.bf[k]>0;
function startAtk(p,m,type,ci){if(m.ar&&p.amCd>0)m=BASH[type]||BASH.P;p.st='atk';p.t=0;if(p.y<=0)p.vx*=.25;else p.vx*=.5;p.bf.p=p.bf.k=p.bf.x=0;
 p.atk={m,type,ci:ci||0,t:0,tot:m.su+m.ac+m.rc,hit:0,lg:0,n:0};
 {noise(.1,.05+(ci||0)*.02,1800+(ci||0)*500);beep(type==='K'?220:320+(ci||0)*40,110,.09,'triangle',.04)}}
function startSuper(p,o){const c=CL[p.cls];p.m=0;p.bf.x=0;p.st='atk';p.t=0;p.vx=0;p.atk={m:c.U,type:'U',ci:0,t:0,tot:c.U.su+c.U.ac+c.U.rc,hit:0,n:0};
 w.sup={i:p.i,t:0};hs=SUPF;flash=.9;shake=6;ts=1;
 triggerStageReaction({type:'ultimate',x:p.x,y:FY-p.y-46,color:PAL[p.cls][2],intensity:2.6});
 fxe('ring',p.x,FY+2,150,p.cls);
 beep(90,700,.6,'sawtooth',.09);noise(.5,.09,3000)}
function shoot(p,m,k){if(p.cls==='archer'&&++p.am>=AMMAX)p.amCd=AMCD;const n=m.n||1,y0=FY-p.y-(p.y>0?34:46);
 for(let i=0;i<n;i++){const sp=(i-(n-1)/2)*70;PR.push({x:p.x+p.face*34,y:y0,vx:p.face*m.sp,vy:(m.vy||0)+sp,o:p,m:{d:m.d/n,st:m.st,pb:m.pb,lau:m.lau,spike:m.spike},t:k.type,k,w:m.w,h:m.h,tl:m.tl,cls:p.cls,orb:m.orb,spc:m.spc})}
 fxe('hit',p.x+p.face*38,y0,1,0,p.face);triggerStageReaction({type:'projectile',x:p.x+p.face*38,y:y0,color:PAL[p.cls][1],intensity:1});noise(.1,.05,2600);beep(520,950,.08,'sawtooth',.035);if(p.y<=0)p.vx=-p.face*35}
function startDash(p){const dir=p.dq,fw=dir===p.face;p.dq=0;p.dqT=0;p.t=0;p.bf.dd=0;p.dd=dir;
 if(fw){p.st='dash';p.vx=dir*CL[p.cls].spd*2.7;beep(300,520,.1,'triangle',.04)}
 else{p.st='bdash';p.vx=dir*CL[p.cls].spd*2.3;p.vy=160;p.y=.1;p.inv=.16;beep(400,160,.12,'triangle',.04)}
 noise(.12,.05,1500);fxe('dust',p.x-dir*8,FY,1.3,0,-dir)}
const TECHK=['p','k','dd','up'];
function techFx(p,air){fxe('ring',p.x,FY-p.y-(air?24:0)+2,air?80:60,p.cls);spark(p.x,FY-p.y-30,'#ffffff',8);spark(p.x,FY-p.y-30,PAL[p.cls][2],6);beep(500,1100,.12,'triangle',.06);if(!air)fxe('dust',p.x,FY,1.2)}
function techAir(p,I){const dir=(I.r?1:0)-(I.l?1:0);p.st='rcv';p.t=0;p.tcd=1.1;p.atk=null;p.inv=.5;p.js=0;p.vx=(dir||-p.face)*200;p.vy=Math.max(p.vy,150);p.dq=0;p.dqT=0;TECHK.forEach(a=>p.bf[a]=0);techFx(p,1)}
function techGround(p,I){const dir=(I.r?1:0)-(I.l?1:0);p.st='getup';p.t=0;p.inv=.5;p.tcd=.8;p.vx=(dir||-p.face)*150;p.bounced=0;p.dq=0;p.dqT=0;TECHK.forEach(a=>p.bf[a]=0);techFx(p,0)}
function land(p){const vy=p.vy;p.y=0;p.vy=0;p.aired=0;
 if(p.st==='launch'){if(!p.bounced&&vy<-190){p.bounced=1;p.vy=-vy*.26;p.y=.1;p.vx*=.6;fxe('dust',p.x,FY,2);shake=Math.max(shake,5);noise(.2,.1,700);beep(120,40,.15,'square',.07)}
  else if(p.hp>0&&TECHK.some(a=>p.bf[a]>0)){p.st='getup';p.t=0;p.inv=.5;p.vx*=.3;p.bounced=0;p.tcd=.8;techFx(p,0)} // levantarse rápido al caer
  else{p.st='down';p.t=0;p.vx*=.4;p.bounced=0;fxe('dust',p.x,FY,1.4);shake=Math.max(shake,3)}}
 else if(p.st==='ko'){if(!p.bounced){p.bounced=1;p.vy=-vy*.3;p.y=.1;fxe('dust',p.x,FY,2.4);shake=8;noise(.3,.12,600)}else fxe('dust',p.x,FY,1.4)}
 else if(p.st==='bdash'||p.st==='rcv'){p.st='idle';p.vx*=.2;fxe('dust',p.x,FY,.8)}
 else{if(p.st==='jump'||p.st==='ablock')p.st='idle';if(p.st==='atk')p.vx=0;p.sqT=.1;fxe('dust',p.x,FY,.9);noise(.07,.03,900)}}

function gbreak(o,dir,own){o.gd=40;o.gdT=1.3;o.st=o.y>0?'launch':'hurt';if(o.y>0){o.vy=120;o.bounced=0}o.t=0;o.stun=1.15;o.atk=null;o.vx=dir*170;o.spn='GUARD BREAK';o.spT=1.3;o.spc='#ff6a6a';
 const hy=FY-o.y-46;fxe('hit',o.x,hy,3,0,-dir);fxe('ring',o.x,FY+2,120,own.cls);spark(o.x,hy,'#7fc8ff',14);spark(o.x,hy,'#ffffff',8);
 hs=Math.max(hs,.16);shake=Math.max(shake,8);flash=Math.max(flash,.35);beep(700,60,.3,'sawtooth',.1);noise(.3,.12,3500);own.cmb++;own.cmbT=1}
function hurt(o,ax,own,m,type){
 if(['ko','down','getup'].includes(o.st)||w.ph!=='fight'||o.inv>0)return 0;
 const front=(ax-o.x)*o.face>0,blk=((o.st==='block'&&o.y<=0)||(o.st==='ablock'&&o.y>0))&&front&&type!=='T',sup=type==='U';
 let d=m.d;
 if(blk)d*=sup?.2:.12;else if(!sup)d*=Math.max(.4,1-own.cmb*.1);
 o.hp=Math.max(0,o.hp-d);if(!blk&&!sup)own.m=Math.min(100,own.m+d*2.5);
 const dir=Math.sign(o.x-ax)||own.face,hy=FY-o.y-46+rnd(-8,8),hx=o.x-dir*12,big=m.lau||m.big?1:0;
 if(blk){o.gd-=m.d*(m.lau?2.4:sup?2:1.7);o.gdT=1.1;if(o.gd<=0){gbreak(o,dir,own);return 1}
  o.vx=dir*(o.y>0?(sup?110:55):(sup?160:90));fxe('blk',o.x-dir*16,hy,1,0,-dir);spark(o.x-dir*14,hy,'#7fc8ff',5);beep(520,300,.06,'square',.05);noise(.06,.05,2500);hs=Math.max(hs,.05);shake=Math.max(shake,1.5);return 2}
 const wasL=o.st==='launch';
 o.hf=.09;o.atk=null;own.cmb++;own.cmbT=1;
 const air=o.y>0||m.lau||wasL||o.hp<=0;
 if(air&&o.hp>0){o.st='launch';o.t=0;o.bounced=0;o.vx=dir*(m.pb||130);
  if(m.spike&&o.y>0)o.vy=-320;else{o.js=wasL?o.js+1:1;o.vy=o.js>4?Math.min(o.vy,60):(m.lau?330:wasL?250:210)}
  o.y=Math.max(o.y,.1)}
 else if(o.hp>0){o.st='hurt';o.t=0;o.stun=m.st||.26;o.vx=dir*(m.pb||100)}
 const sz=sup?(m.big?3:1):big?2:1;
 if(sup||m.big)triggerStageReaction({type:sup?'ultimate':'impact',x:hx,y:hy,color:PAL[own.cls][2],intensity:sup?2.2:1.5});
 fxe('hit',hx,hy,sz,0,-dir);spark(hx,hy,sup?PAL[own.cls][2]:'#ffe9a0',sup?8:6+sz*3);
 beep(sup?120:170-sz*20,45,.1,'square',.07);noise(.08+sz*.03,.08+sz*.03,2200);
 hs=Math.max(hs,m.big?.2:sup?.035:big?.11:.07);shake=Math.max(shake,sup?(m.big?10:3):big?6:3);
 if((o.x<=30||o.x>=W-30)&&own.y<=0)own.vx=-dir*(m.pb||100)*.7;
 if(o.hp<=0){o.st='ko';o.t=0;o.vy=300;o.vx=dir*(sup?330:250);o.y=Math.max(o.y,.1);o.bounced=0;hs=.32;shake=13;flash=.85;ts=.3;tsT=1;
  fxe('boom',o.x,FY-o.y-40,2,own.cls);fxe('ring',o.x,FY+2,130,own.cls);beep(110,30,.7,'sawtooth',.12);noise(.7,.14,2500)}
 return 1}
const inR=(p,o,r,both)=>{const d=o.x-p.x;return (both||d*p.face>-8)&&Math.abs(d)<=r&&Math.abs(o.y-p.y)<(both?90:60)};

function aiIn(p,o,dt){const a=p.ai,I=a.in;a.t-=dt;I.up=I.p=I.k=I.x=I.dd=I.s1=I.s2=I.th=0;
 const d=o.x-p.x,ad=Math.abs(d),r=d>0?'r':'l',b=d>0?'l':'r',c=CL[p.cls];
 if(w.ph!=='fight')return I;
 if(p.st==='launch'||p.st==='down'){if(p.t>.15&&Math.random()<dt*2.2)I.dd=1;return I}
 if(p.y>0&&p.st!=='atk'){I.dn=((o.st==='atk'&&Math.abs(o.x-p.x)<200)||PR.some(q=>q.o!==p&&Math.abs(q.x-p.x)<260))&&Math.random()<.8?1:0;return I}
 if(p.st==='atk'&&p.atk){ // combos: si el golpe conectó, el CPU encadena
  if(a.atk!==p.atk){a.atk=p.atk;a.cd=0}
  if(p.atk.hit&&!a.cd&&p.atk.type!=='U'){a.cd=1;const q=Math.random();
   if(p.m>=100&&q<.4)I.x=1;else if(p.atk.type==='P'&&p.atk.ci<2&&q<.6)I.p=1;else if(q>.85)I.k=1}
  return I}
 if(a.t<=0){a.t=rnd(.12,.28);I.l=I.r=I.dn=0;
  const busy=!['idle','walk','block','dash'].includes(p.st);
  if(!busy){
   if(p.m>=100&&ad<240&&Math.random()<.5)I.x=1;
   else if(o.st==='atk'&&ad<115&&Math.random()<.4){if(Math.random()<.3){I.dd=1;I[b]=1}else{I.dn=1;a.t=.35}}
   else if(ad>(p.amCd>0?55:c.P[0].r)+15&&!(ad<520&&ad>170&&c.S&&Math.random()<.12)){if(ad>120&&Math.random()<.15){I.dd=1;I[r]=1}else if(Math.random()<.05){I.up=1;I[r]=1}else I[r]=1}
   else if(o.st==='block'&&ad<(c.T?c.T.r:55)&&Math.random()<.35)I.th=1;
   else if(o.y>0&&ad<120&&Math.random()<.4&&c.S&&!(p.scd[1]>0)&&!(c.S[1].ar&&p.amCd>0))I.s2=1;
   else if(ad>170&&ad<Math.min(520,c.S?c.S[0].r:0)&&Math.random()<.16&&c.S&&!(p.scd[0]>0)&&!(c.S[0].ar&&p.amCd>0)&&!PR.some(q=>q.o===p&&q.spc))I.s1=1;
   else{const q=Math.random();if(q<.45)I.p=1;else if(q<.65)I.k=1;else if(q<.78){I.dn=1;a.t=.4}else I[b]=1}}}
 return I}

function upd(p,o,I,dt){
 p.at+=dt;p.t+=dt;const c=CL[p.cls],M=AT[p.cls].meta,fight=w.ph==='fight';
 if(p.inv>0)p.inv-=dt;if(p.hf>0)p.hf-=dt;if(p.sqT>0)p.sqT-=dt;if(p.dqT>0)p.dqT-=dt;
 for(const a of BUFK){if(I[a])p.bf[a]=.17;else if(p.bf[a]>0)p.bf[a]-=dt}
 {const fw=((I.r?1:0)-(I.l?1:0))*p.face,tk=I.dn?(fw>0?'DF':fw<0?'DB':'D'):(fw>0?'F':fw<0?'B':'N'),hh=p.hist;
  if(!hh.length||hh[hh.length-1].k!==tk){hh.push({t:p.at,k:tk});if(hh.length>10)hh.shift()}}
 for(const d of ['l','r']){const on=I[d]?1:0;if(on&&!p.pv[d]){if(p.tp[d]>0){p.dq=d==='r'?1:-1;p.dqT=.14}p.tp[d]=.24}else if(p.tp[d]>0)p.tp[d]-=dt;p.pv[d]=on}
 if(I.dd){p.dq=I.r?1:I.l?-1:-p.face;p.dqT=.14}
 if(p.y<=0&&['idle','walk','block','win'].includes(p.st))p.face=o.x>=p.x?1:-1;
 if(p.tcd>0)p.tcd-=dt;
 if(fight&&p.hp>0&&TECHK.some(a=>p.bf[a]>0)){ // escape de combos: en el aire (tras .22 s) o ya tumbado
  if(p.st==='launch'&&p.t>.22&&p.tcd<=0&&p.y>10)techAir(p,I);else if(p.st==='down'&&p.t>.12)techGround(p,I)}
 const can=fight&&!['ko','down','getup','hurt','launch','rcv'].includes(p.st);
 if(can){
  const gnd=p.y<=0,dsh=p.st==='dash'&&p.t>.1;
  if(p.st==='block'&&!I.dn)p.st='idle';
  if(!gnd){if(p.st==='ablock'&&!I.dn)p.st='jump';else if(p.st==='jump'&&I.dn&&!(p.bf.p>0||p.bf.k>0))p.st='ablock'} // bloqueo en el aire
  const fr=['idle','walk','block','jump'].includes(p.st);
  if(p.st==='atk'&&p.atk){ // cancels: solo si el golpe conectó (golpe → golpe / especial / súper)
   const k=p.atk;
   if((k.hit||k.m.ar)&&k.type!=='U'&&k.type!=='A'&&k.type!=='S'&&k.type!=='T'&&gnd&&k.t>=k.m.su+k.m.ac*.5){
    if(p.bf.x>0&&p.m>=100&&k.hit)startSuper(p,o);
    else if(k.hit&&trySpecial(p)){}
    else if(k.type==='P'&&p.bf.p>0&&k.ci<2)startAtk(p,c.P[k.ci+1],'P',k.ci+1);
    else if(k.type==='P'&&p.bf.k>0)startAtk(p,c.K,'K')}}
  else if(fr||dsh){
   if(gnd){
    if(p.bf.x>0&&p.m>=100)startSuper(p,o);
    else if(tryThrow(p,o)){}
    else if(trySpecial(p)){}
    else if(p.bf.p>0)startAtk(p,c.P[0],'P',0);
    else if(p.bf.k>0)startAtk(p,c.K,'K');
    else if(fr&&p.dqT>0)startDash(p);
    else if(fr&&p.bf.up>0){p.bf.up=0;p.vy=430;p.vx=((I.r?1:0)-(I.l?1:0))*c.spd*1.2;p.y=.1;p.st='jump';p.sx=1.14;p.sy=.8;fxe('dust',p.x,FY,1);beep(200,520,.1,'triangle',.04)}
    else if(fr&&I.dn){p.st='block';p.vx=0}
    else if(fr){const d=(I.r?1:0)-(I.l?1:0);p.vx+=(d*c.spd-p.vx)*Math.min(1,dt*18);p.st=d?'walk':'idle'}
   }else if(fr&&(p.bf.p>0||p.bf.k>0)&&!p.aired){p.aired=1;startAtk(p,c.A,'A')}}}
 // estados con movimiento propio
 if(p.st==='dash'){p.vx=p.dd*c.spd*2.7*Math.max(.3,1-p.t/.32);if(p.t>.3)p.st='idle'}
 if(p.st==='bdash')p.vx=p.dd*c.spd*2.3*Math.max(.3,1-p.t/.3);
 if(p.st==='walk'&&Math.abs(p.vx)>50){p.wt-=dt;if(p.wt<=0){p.wt=.27;fxe('dust',p.x-Math.sign(p.vx)*8,FY,.55)}}
 // ataques
 if(p.st==='atk'){const k=p.atk,m=k.m;k.t+=dt;
  if(k.type==='U'){
   if(k.t>=m.su){const idx=Math.min(5,Math.floor((k.t-m.su)/.075));
    while(k.n<=idx){const first=k.n===0,last=k.n===5;k.n++;
     if(first){if(p.cls==='archer')fxe('beam',p.x+p.face*30,FY-p.y-50,560,p.cls,p.face);else fxe('twist',inR(p,o,m.r,true)?o.x:p.x+p.face*120,FY,150,p.cls);shake=Math.max(shake,8);beep(70,500,.5,'sawtooth',.08)}
     if(inR(p,o,m.r,true)){hurt(o,p.x,p,last?{...SUPL,d:m.hd}:{...SUPH,d:m.hd},'U');if(last){fxe('boom',o.x,FY-o.y-40,3,p.cls);fxe('ring',o.x,FY+2,200,p.cls);flash=.7}}
     else if(last){fxe('boom',p.x+p.face*(p.cls==='archer'?400:130),FY-40,2,p.cls)}}}}
  else{
   if(m.up&&!k.up&&k.t>=m.su){k.up=1;p.vy=m.up;p.y=Math.max(p.y,.1);p.vx=p.face*(m.vx||0);fxe('dust',p.x,FY,1.2)}
   if(!k.lg&&k.t>=m.su&&m.ar){k.lg=1;shoot(p,m,k)}
   if(!k.lg&&k.t>=m.su){k.lg=1;if(p.y<=0&&m.lg)p.vx=p.face*m.lg;if(p.y<=0)fxe('dust',p.x-p.face*10,FY,.6);if(m.lash)fxe('lash',p.x+p.face*18,FY-p.y-32,m.r,p.cls,p.face);else fxe('slash',p.x+p.face*10,FY-p.y-44,Math.round(m.r*.8)+1000*((k.type==='P'&&k.ci<2)?k.ci:k.type==='A'?0:2),p.cls,p.face)}
   if(!m.ar&&!k.hit&&k.t>=m.su&&k.t<m.su+m.ac&&inR(p,o,m.r,false)){const r=hurt(o,p.x,p,m,k.type);if(r)k.hit=1}}
  if(k.t>=k.tot){p.st=p.y>0?'jump':'idle';p.atk=null}}
 if(p.st==='hurt'&&p.t>p.stun&&p.y<=0)p.st='idle';
 if(p.st==='down'&&p.t>.6){p.st='getup';p.t=0;p.inv=.4}
 if(p.st==='getup'&&p.t>.26)p.st='idle';
 if(p.y>0||p.vy!==0){p.vy-=GR*dt;p.y+=p.vy*dt;if(p.y<=0)land(p)}
 if(p.y<=0&&['atk','hurt','block','ko','win','down','getup'].includes(p.st))p.vx*=Math.max(0,1-dt*(p.st==='hurt'?7:9));
 if(p.y<=0&&p.st==='idle')p.vx*=Math.max(0,1-dt*14);
 if(p.st==='ablock')p.vx*=Math.max(0,1-dt*4);
 p.x=clamp(p.x+p.vx*dt,28,W-28);
 if(fight){p.scd[0]=Math.max(0,p.scd[0]-dt);p.scd[1]=Math.max(0,p.scd[1]-dt)}
 if(fight&&p.amCd>0){p.amCd-=dt;if(p.amCd<=0){p.amCd=0;p.am=0}}
 if(p.spT>0)p.spT-=dt;
 if(p.gdT>0)p.gdT-=dt;else if(p.st!=='block'&&p.st!=='ablock'&&p.gd<100)p.gd=Math.min(100,p.gd+20*dt);
 p.lag=Math.max(p.hp,p.lag-(o.cmbT>0?0:40)*dt);
 // animación
 const n=a=>M[a].length;
 if(p.st==='atk'){const k=p.atk;if(k.type==='U'&&k.t<k.m.su&&M.aura){p.anim='aura';p.fi=0}else{p.anim=k.m.a;p.fi=atkFrame(k,n(p.anim))}}
 else if(p.st==='walk'){p.anim='walk';p.fi=Math.floor(p.at*9)}
 else if(p.st==='dash'){p.anim='run';p.fi=Math.floor(p.at*16)}
 else if(p.st==='bdash'){p.anim='dodge';p.fi=clamp(Math.floor(p.t/.3*n('dodge')),0,n('dodge')-1)}
 else if(p.st==='jump'){p.anim='jump';p.fi=clamp(Math.floor((1-(p.vy+430)/860)*n('jump')),0,n('jump')-1)}
 else if(p.st==='block'||p.st==='ablock'){p.anim=M.crouch?'crouch':'dodge';p.fi=0}
 else if(p.st==='rcv'){p.anim='dodge';p.fi=clamp(Math.floor(p.t/.4*n('dodge')),0,n('dodge')-1)}
 else if(p.st==='win'){[p.anim,p.fi]=winPose(p,c.V);winFx(p,dt)}
 else if(p.st==='hurt'){p.anim=M.hurt?'hurt':'idle';p.fi=0}
 else if(p.st==='launch'){p.anim=M.hurt?'hurt':'jump';p.fi=M.hurt?0:n('jump')-1}
 else if(p.st==='down'||p.st==='ko'){if(M.down1){p.anim=p.y>0?'hurt':p.t<.3?'down1':'down2';p.fi=0}else{p.anim='jump';p.fi=n('jump')-1}}
 else if(p.st==='getup'){p.anim=M.crouch?'crouch':'idle';p.fi=0}
 else{p.anim='idle';p.fi=Math.floor(p.at*6)}
 // squash & stretch: anticipación antes del golpe, estirón al golpear
 let tx=1,ty=1;
 if(p.st==='atk'&&p.atk){const k=p.atk,m=k.m;if(k.type==='U'){tx=1;ty=1}else if(k.t<m.su){const u=k.t/m.su;tx=1-.1*u;ty=1+.07*u}else if(k.t<m.su+m.ac){tx=1.14;ty=.92}}
 else if(p.st==='hurt'&&p.t<.12){tx=.88;ty=1.1}
 else if(p.st==='jump'&&p.vy>200){tx=.95;ty=1.07}
 else if(p.sqT>0){tx=1.13;ty=.87}
 else if(p.st==='block'){tx=1.04;ty=.95}
 const k2=Math.min(1,dt*30);p.sx+=(tx-p.sx)*k2;p.sy+=(ty-p.sy)*k2;
 // rotación al volar
 let rt=0;if((p.st==='launch'||p.st==='ko')&&p.y>0)rt=-Math.min(1.4,p.t*7+.35);else if((p.st==='down'||p.st==='ko')&&!M.down1)rt=-1.45;else if(p.st==='hurt'&&!M.hurt)rt=-.12;
 p.rot=rt;
 ghostTick(p,dt)}

// tiempos desiguales: preparación lenta, impacto en el cuadro justo, recuperación larga
function atkFrame(k,n){const m=k.m,t=k.t;let q;if(t<m.su)q=t/m.su*.4;else if(t<m.su+m.ac)q=.4+(t-m.su)/Math.max(m.ac,.001)*.25;else q=.65+Math.min(1,(t-m.su-m.ac)/m.rc)*.35;return Math.min(n-1,Math.floor(q*n))}
function getIn(i,dt){const p=pl[i];if(p.ai)return aiIn(p,pl[0],dt);if(p.net)return p.net;
 const ks=a=>p.loc?[KM[0][a],KM[1][a]]:[KM[i][a]],h=a=>ks(a).some(c=>HK[c]),e=a=>ks(a).some(c=>EK[c]);
 return{l:h('l'),r:h('r'),dn:h('dn'),up:e('up'),p:e('p'),k:e('k'),x:e('x'),dd:e('dd'),s1:e('s1'),s2:e('s2'),th:e('th')}}

function endRound(win){ try{ if(win!==2) SFX.hitHeavy(); }catch(e){}w.ph='rend';w.t=0;w.win=win;
 if(win===2){pl[0].wins++;pl[1].wins++}else pl[win].wins++;
 w.msg=pl.some(p=>p.hp<=0)?'K.O.':win===2?'EMPATE':'TIEMPO';
 const over=Math.max(pl[0].wins,pl[1].wins)>=2&&pl[0].wins!==pl[1].wins;w.q=null;
 if(win!==2){const V=CL[pl[win].cls].V,L=over?V.qm:V.q;w.q={i:win,k:(Math.random()*L.length)|0,m:over?1:0}}
 pl.forEach((p,i)=>{if(p.hp>0&&win!==2&&i===win&&p.st!=='atk'){p.st='win';p.vx=0;p.t=0;p.wfx=0;if(p.y<=0){p.vy=230;p.y=.1}
  fxe('ring',p.x,FY+2,110,p.cls);spark(p.x,FY-p.y-40,PAL[p.cls][2],10);beep(440,880,.25,'triangle',.06)}})}

function step(dt){
 const[a,b]=pl;upd(a,b,getIn(0,dt),dt);upd(b,a,getIn(1,dt),dt);
 const dx=b.x-a.x;if(Math.abs(dx)<36&&Math.abs(a.y-b.y)<45){const q=(36-Math.abs(dx))/2*(Math.sign(dx)||1);a.x=clamp(a.x-q,28,W-28);b.x=clamp(b.x+q,28,W-28)}
  for(let i=PR.length-1;i>=0;i--){const q=PR[i],t=q.o===a?b:a;q.x+=q.vx*dt;q.y+=(q.vy||0)*dt;projFx(q,dt);
  if(!['ko','down','getup'].includes(t.st)&&t.inv<=0&&Math.abs(t.x-q.x)<22&&Math.abs(q.y-(FY-t.y-45))<48&&w.ph==='fight'){
   const r=hurt(t,q.x-Math.sign(q.vx)*20,q.o,q.m,q.t);if(r){if(q.k&&q.o.atk===q.k)q.k.hit=1;PR.splice(i,1)}}
  else if(q.x<-80||q.x>W+80||q.y>FY+10)PR.splice(i,1)}
 // contador de combos: termina cuando el rival se recupera o cae al suelo
 [a,b].forEach((p,i)=>{const v=i?a:b;if(['hurt','launch'].includes(v.st))p.cmbT=1;else if(p.cmbT>0)p.cmbT-=dt;if(p.cmbT<=0&&p.cmb)p.cmb=0});
 fxUpd(dt);w.t+=dt;
 if(w.ph==='intro'){if(w.t>1.9){w.ph='fight';w.t=0}}
 else if(w.ph==='fight'){w.tm-=dt;let r=-1;
  if(a.hp<=0&&b.hp<=0)r=2;else if(a.hp<=0)r=1;else if(b.hp<=0)r=0;else if(w.tm<=0)r=a.hp>b.hp?0:b.hp>a.hp?1:2;
  if(r>=0)endRound(r)}
 else if(w.ph==='rend'&&w.t>3.8){if(a.wins!==b.wins&&Math.max(a.wins,b.wins)>=2){w.ph='mend';w.t=0}else{rn++;startRound()}}}

// ---------- cámara (zoom cuando están cerca, como en KOF) ----------
function camUpd(dt){const a=pl[0],b=pl[1];if(!a||!b)return;let tz,tx;
 if(w.sup&&pl[w.sup.i]){tz=1.6;tx=pl[w.sup.i].x}
 else{tz=1+clamp((320-Math.abs(a.x-b.x))/320,0,1)*.32-Math.min(.1,Math.max(a.y,b.y)/900);tx=(a.x+b.x)/2}
 const k=1-Math.exp(-dt*(w.sup?18:7));cam.z+=(tz-cam.z)*k;cam.x+=(tx-cam.x)*k}

// ---------- dibujo ----------
function T(s,x,y,sz,col,al){g.font=sz+"px 'Press Start 2P',monospace";g.textAlign=al||'center';g.fillStyle='#000';g.fillText(s,x+2,y+2);g.fillStyle=col||'#fff';g.fillText(s,x,y)}
function TXB(s,x,y,sz,fill,out,al){g.font=sz+"px 'Press Start 2P',monospace";g.textAlign=al||'center';g.fillStyle=out||'#6a0f0f';const o=Math.max(2,sz/8|0);
 for(const[ax,ay]of[[-o,0],[o,0],[0,-o],[0,o],[-o,-o],[o,o],[-o,o],[o,-o]])g.fillText(s,x+ax,y+ay);g.fillStyle=fill||'#ffb21a';g.fillText(s,x,y)}
function drawAura(p){const k=p.atk;if(!k||k.type!=='U'||k.t>=k.m.su+.1)return;const pal=PAL[p.cls],t=k.t;
 for(let i=0;i<14;i++){const bx=p.x-24+i*3.7+Math.sin(t*14+i)*3,len=26+22*Math.abs(Math.sin(t*17+i*1.3)),bot=FY-p.y-(i%3)*3;
  for(let y=0;y<len;y+=PX){const q=y/len;g.fillStyle=pal[Math.min(4,(q*4.4)|0)];g.fillRect(Math.round(bx/PX)*PX,Math.round((bot-y)/PX)*PX,PX*(q<.6?2:1),PX)}}}
function drawP(p){const c=CL[p.cls],A=AT[p.cls],fa=A.meta[p.anim]||A.meta.idle,fi=p.fi%fa.length,f=fa[fi],s=c.sc;
 let jx=0,jy=0;if(hs>0&&(p.st==='hurt'||p.st==='launch')){jx=(rnd(-1,1)|0)*2;jy=(rnd(-1,1)|0)*2}
 const dxm=p.lx==null?0:(p.x-p.lx)*60;p.vs=(p.vs||0)+(dxm-(p.vs||0))*.3;p.lx=p.x;
 g.save();g.translate(Math.round(p.x/2)*2+jx,Math.round((FY-p.y)/2)*2+jy);g.scale(p.face,1);
 if(Math.abs(p.rot)>.7)g.rotate(-Math.PI/2);       // tumbado: giro exacto de 90° (no gira a medias, como en los 90)
 if((p.st==='getup'||p.st==='rcv')&&((p.t*20|0)&1))g.globalAlpha=.55;
 if(p.hf>0)g.drawImage(silh(p.cls,p.anim,fi,'#ffffff'),-f.ax*s,-f.ay*s,f.w*s,f.h*s);
 else{const ol=silh(p.cls,p.anim,fi,p.cls==='sword'?'#6a4bd8':p.cls==='fan'?'#2a0a22':p.cls==='chain'?'#a07800':'#0d0720');
  for(const[dx,dy]of[[-2,0],[2,0],[0,-2],[0,2]])g.drawImage(ol,-f.ax*s+dx,-f.ay*s+dy,f.w*s,f.h*s);
  g.drawImage(A.img,f.x,f.y,f.w,f.h,-f.ax*s,-f.ay*s,f.w*s,f.h*s)}
 g.restore();
 if(p.st==='block'||p.st==='ablock'){g.save();g.globalAlpha=.45;g.fillStyle='#7fc8ff';g.strokeStyle='#fff';g.beginPath();g.ellipse(p.x+p.face*26,FY-p.y-40,10,34,0,0,6.3);g.fill();g.stroke();g.restore()}
 drawAura(p)}
function drawGH(q){const A=AT[q.cls],fa=A.meta[q.anim],f=fa[q.fi%fa.length],s=CL[q.cls].sc;g.save();g.globalAlpha=.55*(1-q.t/.24);
 g.translate(Math.round(q.x/2)*2,Math.round((FY-q.y)/2)*2);g.scale(q.face,1);g.drawImage(silh(q.cls,q.anim,q.fi%fa.length,PAL[q.cls][2]),-f.ax*s,-f.ay*s,f.w*s,f.h*s);g.restore()}
function drawOrb(q){const pal=PAL[q.cls]||HITP,r=q.h,d=Math.sign(q.vx);
 for(let i=1;i<=7;i++)disc(q.x-d*i*7,q.y+Math.sin(fl*30+i)*1.5,Math.max(2,r*.8-i*1.1),pal[Math.min(4,(i/2)|0)+1],i>3);
 disc(q.x,q.y,r+4,pal[3],1);disc(q.x,q.y,r+1,pal[2]);disc(q.x,q.y,r*.62,pal[1]);disc(q.x,q.y,r*.3,'#fff');
 if(q.cls==='fan')for(let i=0;i<4;i++){const a=fl*20+i*1.571;for(let rr=3;rr<=r+9;rr+=PX)dot(q.x+Math.cos(a)*rr,q.y+Math.sin(a)*rr,rr>r+4?pal[0]:pal[i%2?1:2])}}
function drawPR(q){if(q.orb)return drawOrb(q);const d=Math.sign(q.vx),pal=PAL[q.cls]||HITP,ang=Math.atan2(q.vy||0,Math.abs(q.vx))*0;
 for(let i=q.tl||11;i>=1;i--){const tx=q.x-d*(10+i*5),wob=Math.sin(fl*38+i*1.7)*(1+i*.3),sz=Math.max(2,(q.h*.5)-i*.5);disc(tx,q.y+wob-(q.vy||0)*(i*5)/Math.abs(q.vx),sz,pal[Math.min(4,(i/2)|0)],i>4)}
 const sl=q.vy?q.vy/Math.abs(q.vx):0;
 for(let i=0;i<16;i+=PX)dot(q.x-d*i,q.y-sl*i*d*d,i<5?'#ffffff':pal[1]);            // asta
 for(let i=0;i<6;i+=PX){dot(q.x+d*(2+i),q.y,'#fff');dot(q.x+d*(2-i+6),q.y-i*.8-1,pal[2]);dot(q.x+d*(2-i+6),q.y+i*.8+1,pal[2])} // punta
 dot(q.x-d*14,q.y-3,pal[3]);dot(q.x-d*14,q.y+3,pal[3]);dot(q.x-d*16,q.y-4,pal[3]);dot(q.x-d*16,q.y+4,pal[3])} // plumas
function quoteOf(){const q=w.q;if(!q||!pl[q.i])return null;const V=CL[pl[q.i].cls].V;return(q.m?V.qm:V.q)[q.k]||null}
function wrap(t,n){const o=[];let l='';t.split(' ').forEach(wd=>{if((l+' '+wd).trim().length>n){o.push(l);l=wd}else l=(l+' '+wd).trim()});if(l)o.push(l);return o}
function drawQuote(){const t=quoteOf();if(!t||w.t<.8)return;const p=pl[w.q.i],L=wrap(t,22),bw=Math.max(...L.map(x=>x.length))*8+16,bh=L.length*13+10,u=Math.min(1,(w.t-.8)*5);
 g.save();g.globalAlpha=u;const x=clamp(p.x,bw/2+4,W-bw/2-4),y=FY-p.y-132-bh+(1-u)*8;
 const col=CL[p.cls].col;g.fillStyle='#000';g.fillRect(x-bw/2-3,y-3,bw+6,bh+6);g.fillStyle=col;g.fillRect(x-bw/2-1,y-1,bw+2,bh+2);g.fillStyle='#120c22ee';g.fillRect(x-bw/2,y,bw,bh);
 g.fillStyle=col;g.fillRect(p.x-3,y+bh+1,6,3);g.fillStyle='#000';g.fillRect(p.x-1,y+bh+4,2,2);
 L.forEach((l,i)=>{g.font="8px 'Press Start 2P',monospace";g.textAlign='center';g.fillStyle='#000';g.fillText(l,x+1,y+15+i*13);g.fillStyle='#fff';g.fillText(l,x,y+14+i*13)});g.restore()}
function drawSup(){ // pantalla roja, líneas de velocidad y nombre del súper (congelado)
 const s=w.sup,p=pl[s.i],cx=p.x,cy=FY-p.y-50;
 g.save();g.setTransform(1,0,0,1,0,0);g.fillStyle='#d4141e';g.fillRect(0,0,cv.width,cv.height);g.restore();
 g.fillStyle='#8a0a12';for(let i=0;i<34;i++){const a=i/34*6.283+hr(i,1)*.12,r0=40+hr(i,2)*60;
  g.save();g.translate(cx,cy);g.rotate(a);g.fillRect(r0,-1,400,2+hr(i,3)*4|0);g.restore()}
 g.fillStyle='#ff5a3a';for(let i=0;i<20;i++){const a=i/20*6.283+.15;g.save();g.translate(cx,cy);g.rotate(a);g.fillRect(70+hr(i,5)*90,-1,40+hr(i,6)*120,2);g.restore()}}
function drawBanner(){const s=w.sup,p=pl[s.i],u=Math.min(1,s.t/.15);g.save();g.translate(W/2,H/2-10);g.rotate(-.06);
 g.fillStyle='#000c';g.fillRect(-W,-18*u,W*2,36*u);g.fillStyle='#ffb21a';g.fillRect(-W,-18*u-3,W*2,3);g.fillRect(-W,18*u,W*2,3);
 if(u>=1)TXB(CL[p.cls].ult,0,8,18,'#ffffff','#7a0a14');g.restore()}
function portrait(p,x,y,sz){const c=CL[p.cls],A=AT[p.cls],f=A.meta.idle[0],q=c.pt,low=p.hp<30&&p.hp>0&&((fl*6|0)&1);
 g.fillStyle='#000';g.fillRect(x-3,y-3,sz+6,sz+6);g.fillStyle=low?'#ff5a5a':c.col;g.fillRect(x-1,y-1,sz+2,sz+2);g.fillStyle='#120c22';g.fillRect(x,y,sz,sz);
 g.save();g.beginPath();g.rect(x,y,sz,sz);g.clip();g.imageSmoothingEnabled=false;
 if(p.hp<=0)g.filter='grayscale(1) brightness(.6)';
 g.drawImage(A.img,f.x+q[0],f.y+q[1],q[2],q[3],x,y,sz,sz);g.filter='none';
 if(p.hf>0){g.fillStyle='#fff8';g.fillRect(x,y,sz,sz)}g.restore()}
function hud(){const[a,b]=pl;
 [[a,64,0],[b,364,1]].forEach(([p,x,r])=>{const wd=212,L=p.lag/100*wd,V=p.hp/100*wd;
  g.fillStyle='#000';g.fillRect(x-3,15,wd+6,20);g.fillStyle='#4a1010';g.fillRect(x,17,wd,16);
  g.fillStyle='#fff';g.fillRect(r?x:x+wd-L,17,L,16);
  const bx=r?x:x+wd-V,col=p.hp<30?['#ff5a5a','#c81e1e','#ff9a9a']:['#ffee3a','#e0a800','#fffbb0'];
  g.fillStyle=col[1];g.fillRect(bx,17,V,16);g.fillStyle=col[0];g.fillRect(bx,17,V,11);g.fillStyle=col[2];g.fillRect(bx,17,V,3);
  g.fillStyle='#0006';for(let i=1;i<10;i++)g.fillRect(x+i*wd/10,17,1,16);
  const mv=p.m/100*196,mx=r?W-20-196-34:20+34;g.fillStyle='#000';g.fillRect(mx-2,H-22,200,12);g.fillStyle='#1a1030';g.fillRect(mx,H-20,196,8);
  const full=p.m>=100&&((fl*8|0)%2);g.fillStyle=full?'#fff':p.m>=100?'#ffb21a':'#ff6a2a';g.fillRect(r?mx+196-mv:mx,H-20,mv,8);g.fillStyle='#fff6';g.fillRect(r?mx+196-mv:mx,H-20,mv,2);
  if(p.cls==='archer'){const py=H-34;for(let j=0;j<AMMAX;j++){g.fillStyle='#000';g.fillRect(mx+j*16-1,py-1,14,8);g.fillStyle=j<AMMAX-p.am?'#ffd86b':'#3a2a14';g.fillRect(mx+j*16,py,12,6)}
   if(p.amCd>0){g.fillStyle='#000';g.fillRect(mx+51,py-1,100,8);g.fillStyle='#5a3d12';g.fillRect(mx+52,py,98,6);g.fillStyle='#ffb36b';g.fillRect(mx+52,py,98*(1-p.amCd/AMCD),6);T('RECARGA '+p.amCd.toFixed(1),mx+158,py+7,7,'#ffb36b','left')}}
  if(p.cls&&CL[p.cls].S)for(let j=0;j<2;j++){const m=CL[p.cls].S[j],cd=p.scd[j]||0,bx=mx+j*76,by=H-46,rdy=cd<=0,fr=1-cd/(m.cd||6);
   g.fillStyle='#000';g.fillRect(bx+27,by-1,42,8);g.fillStyle='#1a1030';g.fillRect(bx+28,by,40,6);g.fillStyle=rdy?'#ffd86b':'#5a7ad8';g.fillRect(bx+28,by,40*fr,6);
   if(rdy&&((fl*3|0)%4===0)){g.fillStyle='#fff8';g.fillRect(bx+28,by,40,2)}
   T('ESP'+(j+1),bx,by+6,6,rdy?'#ffd86b':'#8c9ad8','left');if(!rdy)T(cd.toFixed(1),bx+48,by+6,6,'#fff')}
  T(p.m>=100?'MAX':'POW',r?W-20:20,H-12,8,p.m>=100?'#ffd86b':'#ff9a5a',r?'right':'left');
  {const gx=r?x:x+wd-p.gd/100*wd;g.fillStyle='#000';g.fillRect(x-1,36,wd+2,6);g.fillStyle='#10223a';g.fillRect(x,37,wd,4);
   g.fillStyle=p.gd<30?'#ff6a6a':'#59d8ff';g.fillRect(gx,37,p.gd/100*wd,4);g.fillStyle='#fff5';g.fillRect(gx,37,p.gd/100*wd,1)}
  portrait(p,r?W-20-36:20,14,36);
  T((p.name||CL[p.cls].n)+(p.ai?' (CPU)':''),r?x+wd:x,54,7,'#d9c8ff',r?'right':'left');
  for(let j=0;j<2;j++){g.fillStyle=j<p.wins?'#ffd86b':'#2d2150';g.beginPath();g.arc(W/2+(r?1:-1)*(32+j*14),56,4,0,6.3);g.fill()}
  // contador de combo
  if(p.cmb>=2){if(p._lc!==p.cmb){p._lc=p.cmb;p.cbA=fl}const pop=Math.max(0,1-(fl-p.cbA)*6),sz=14+pop*8|0,xx=r?W-20:20;
   TXB(p.cmb+' HITS',xx,100,sz,'#ffee3a','#7a1a0a',r?'right':'left');}else p._lc=0});
 g.fillStyle='#000';g.fillRect(W/2-24,12,48,32);g.fillStyle='#1a1030';g.fillRect(W/2-22,14,44,28);T(Math.max(0,Math.ceil(w.tm)),W/2,38,20,w.tm<10&&(fl*4|0)%2?'#ff5a5a':'#ffee3a')}
function drawFill(){
 g.setTransform(1,0,0,1,0,0);g.imageSmoothingEnabled=false;
 const FS=stageFillSrc();
 const cw=cv.width,ch=cv.height,s=DPR*Z,x0=Math.round(OX*DPR),y0=Math.round(OY*DPR),ww=Math.round(W*s),hh=Math.round(H*s);
 g.fillStyle='#07050d';g.fillRect(0,0,cw,ch);
 g.drawImage(FS,2,0,1,H,0,y0,cw,hh);
 if(y0>0)g.drawImage(FS,2,0,1,1,0,0,cw,y0);
 if(y0+hh<ch)g.drawImage(FS,2,H-1,1,1,0,y0+hh,cw,ch-y0-hh);
 for(let k=1;x0-(k-1)*ww>0||x0+ww*k<cw;k++){
  const fl=k%2===1;
  g.setTransform(fl?-s:s,0,0,s,fl?x0-(k-1)*ww:x0-k*ww,y0);g.drawImage(FS,0,0);
  g.setTransform(fl?-s:s,0,0,s,fl?x0+(k+1)*ww:x0+k*ww,y0);g.drawImage(FS,0,0);
  if(k>6)break}
 g.setTransform(s,0,0,s,x0,y0);g.imageSmoothingEnabled=false}
function draw(){
 drawFill();g.save();if(shake>0)g.translate(rnd(-shake,shake)|0,rnd(-shake,shake)|0);
 // Fondo, ambiente y clima van en espacio de pantalla: así el zoom de la cámara
 // no recorta la imagen y el escenario se ve completo.
 if(!w.sup){drawStageBackground();drawStageOverlay();drawAmbient(false)}
 g.save();
 const z=cam.z,left=clamp(cam.x-W/(2*z),0,W-W/z),top=H-H/z;g.scale(z,z);g.translate(-left,-top);
 if(w.sup)drawSup();
 if(!w.sup)pl.forEach(p=>{const hw=Math.round((26+Math.min(10,Math.abs(p.vs||0)/30))*(1-Math.min(.5,p.y/200))/2)*2,cx=Math.round((p.x-Math.sign(p.vs||0)*Math.min(8,Math.abs(p.vs||0)/40))/2)*2;g.fillStyle='#000';g.globalAlpha=.45;
  for(let j=-2;j<=2;j++){const w2=Math.round(hw*Math.sqrt(1-(j*j)/7.5)/2)*2;g.fillRect(cx-w2,FY+2+j*2,w2*2,2)}g.globalAlpha=1});
 GH.forEach(drawGH);
 const o=pl.slice().sort((a,b)=>(a.st==='ko'?-1:0)-(b.st==='ko'?-1:0)||(a.st==='atk')-(b.st==='atk'));o.forEach(drawP);
 PR.forEach(drawPR);FX.forEach(drawFX);
 pl.forEach(p=>{if(p.spT>0&&p.spn){const y=FY-p.y-118-(1-Math.min(1,p.spT))*16;g.globalAlpha=Math.min(1,p.spT*4);T(p.spn,clamp(p.x,62,W-62),y,8,p.spc||'#fff');g.globalAlpha=1}});SP.forEach(s=>{g.fillStyle=s.c;const n=s.l>.1?PX:1;g.fillRect(Math.round(s.x/PX)*PX,Math.round(s.y/PX)*PX,n,n)});
 drawQuote();
 g.restore();
 if(!w.sup)drawAmbient(true);
 drawStageTitle();
 g.restore();
 if(flash>0){g.save();g.globalAlpha=Math.min(1,flash);g.fillStyle='#fff';g.fillRect(-W,-H,W*3,H*3);g.restore()}
 if(w.sup)drawBanner();
 hud();
 if(w.ph==='intro'){if(w.t<1.1)TXB('READY',W/2,175,34,'#ffb21a','#6a0f0f');else{const k=Math.min(1,(w.t-1.1)*7);TXB('GO!',W/2,175,26+k*18|0,'#ffe23a','#b0140f')}}
 if(w.ph==='rend'){const k=Math.min(1,w.t*5);TXB(w.msg,W/2,128,Math.round(70-36*k),'#ffffff','#c81e1e')}
 if(w.ph==='mend'){const k=pl[0].wins>pl[1].wins?0:1;g.fillStyle='#0008';g.fillRect(0,120,W,110);
  T('¡GANA '+(pl[k].name||CL[pl[k].cls].n)+'!',W/2,160,18,'#ffd86b');T(pl[k].ai?'(CPU)':net?CL[pl[k].cls].n:'JUGADOR '+(k+1),W/2,181,10,'#fff');{const qq=quoteOf();if(qq)T('"'+qq+'"',W/2,200,8,'#ffb36b')}T(TOUCH?'TOCA: REVANCHA   ✕: MENÚ':'ENTER: REVANCHA   ESC: MENÚ',W/2,220,9,'#d9c8ff')}}

const clrE=()=>{for(const k in EK)delete EK[k]};
function frame(now){const dt=Math.min(.05,(now-last)/1000||0);last=now;fl+=dt;
 if(scene==='fight'){updateStage(dt);
  if(ctl.isOpen()&&!net){camUpd(dt);draw();clrE()}
  else if(net&&net.guest){gstep(dt);camUpd(dt);clrE()}
  else if(tedit&&!net){camUpd(dt);draw();clrE()}
  else{
   if(hs>0){hs-=dt;if(w.sup){w.sup.t+=dt;fxUpd(dt);if(w.sup.t>=SUPF||hs<=0)w.sup=null}}
   else{if(w.sup)w.sup=null;if(tsT>0){tsT-=dt;if(tsT<=0)ts=1}step(dt*ts);clrE();if(net&&net.rin)net.rin.up=net.rin.p=net.rin.k=net.rin.x=net.rin.dd=net.rin.s1=net.rin.s2=net.rin.th=0}
   camUpd(dt);
   if(net&&net.host&&(++sn&1))osend({s:snap()})}
  draw()}else{clrE();if(scene==='lobby')lbTick(now)}
 requestAnimationFrame(frame)}
const TOUCH=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window||/[?&]touch=1/.test(location.search);
function rs(){DPR=Math.min(devicePixelRatio||1,3);const vw=innerWidth,vh=innerHeight;
 cv.width=Math.ceil(vw*DPR);cv.height=Math.ceil(vh*DPR);
 const portrait=TOUCH&&vh>vw*1.1,ctl=portrait?Math.min(230,vh*.38):0,top=portrait?34:0;
 Z=Math.min(vw/W,(vh-ctl-top)/H);OX=(vw-W*Z)/2;OY=top+Math.max(0,(vh-ctl-top-H*Z)*(portrait?.35:.5));
 g.imageSmoothingEnabled=false;layoutTC(portrait)}

// ---------- táctil y pantalla completa ----------
function press(a,on){const code=KM[0][a];if(on){if(!HK[code])EK[code]=1;HK[code]=1}else HK[code]=0}
const tc=$('tc');
const TB=[ // [texto, tecla, color, tamaño, texto oscuro]
 ['PUÑO','p','#ff4d5e',74],['PATADA','k','#ff9f43',66],['SÚPER','x','#ffd13b',68,1],
 ['SALTO','up','#4cd964',70,1],['ESCUDO','dn','#59d8ff',62,1],['DASH','dd','#d08bff',58,1],
 ['ESP 1','s1','#c78bff',56,1],['ESP 2','s2','#7ee0ff',56,1],['AGARRE','th','#ffb0b0',60,1]];
TB.forEach(([t,code,col,sz,dk])=>{const b=document.createElement('div');b.className='b';b.textContent=t;b.dataset.sz=sz;b.dataset.id=code;
 b.style.cssText+=`width:${sz}px;height:${sz}px;background:${col}cc;`+(dk?'color:#10222a;text-shadow:none;':'');
 const dn=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(x){}b.classList.add('on');press(code,1);if(navigator.vibrate)navigator.vibrate(8)};
 const up=e=>{e.preventDefault();b.classList.remove('on');press(code,0)};
 b.addEventListener('pointerdown',dn);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up);
 tc.appendChild(b)});
// joystick redondo (izquierda / derecha)
const joy=document.createElement('div');joy.id='joy';joy.dataset.id='joy';joy.dataset.sz=132;const knob=document.createElement('i');joy.appendChild(knob);tc.appendChild(joy);
let jid=null;
function joyMove(e){const r=joy.getBoundingClientRect(),R=r.width/2-8;let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
 const L=Math.hypot(dx,dy);if(L>R){dx*=R/L;dy*=R/L}knob.style.transform=`translate(${dx}px,${dy}px)`;
 press('r',dx>R*.3);press('l',dx<-R*.3)}
function joyEnd(){jid=null;knob.style.transform='';press('l',0);press('r',0)}
joy.addEventListener('pointerdown',e=>{e.preventDefault();jid=e.pointerId;try{joy.setPointerCapture(jid)}catch(x){}joyMove(e)});
joy.addEventListener('pointermove',e=>{if(e.pointerId===jid){e.preventDefault();joyMove(e)}});
['pointerup','pointercancel','lostpointercapture'].forEach(n=>joy.addEventListener(n,e=>{if(e.pointerId===jid)joyEnd()}));
tc.addEventListener('contextmenu',e=>e.preventDefault());
// ---- diseño de botones táctiles (guardado por orientación en el navegador) ----
const TKEY='rdv-touch-pelea';let TS={a:.82,L:{},P:{}},tmode='L',tedit=0,tsel=null,tdrag=null;
try{const q=JSON.parse(localStorage.getItem(TKEY)||'null');if(q&&typeof q==='object')TS=Object.assign(TS,q)}catch(e){}
const tsave=()=>{try{localStorage.setItem(TKEY,JSON.stringify(TS))}catch(e){}};
function layoutTC(portrait){const vw=innerWidth,vh=innerHeight,m=12;tmode=portrait?'P':'L';
 const jx=m+72,jy=vh-m-72,ax=vw-m-44,ay=vh-m-44;
 const D={joy:[jx,jy],dn:[jx+10,jy-132],dd:[jx+96,jy-112],p:[ax,ay],k:[ax-82,ay+8],x:[ax-72,ay-84],up:[ax-4,ay-172],s1:[ax-158,ay-30],s2:[ax-150,ay-100],th:[ax-84,ay-168]};
 tc.style.setProperty('--op',TS.a);
 [...tc.children].forEach(el=>{const id=el.dataset.id;if(!id||!D[id])return;let [x,y]=D[id],sc=1;const sv=TS[tmode][id];
  if(sv){x=sv[0]*vw;y=sv[1]*vh;sc=sv[2]||1}
  const sz=(+el.dataset.sz)*sc;el.style.width=el.style.height=sz+'px';el.style.left=(x-sz/2)+'px';el.style.top=(y-sz/2)+'px';
  if(id==='joy'){knob.style.width=knob.style.height=56*sc+'px';knob.style.margin=(-28*sc)+'px 0 0 '+(-28*sc)+'px'}
  else el.style.fontSize=Math.max(6,8*Math.sqrt(sc))+'px'});
 document.body.classList.toggle('portrait',portrait)}
function selT(el){tsel=el;[...tc.children].forEach(c=>c.classList.toggle('sel',c===el));
 const sv=el&&TS[tmode][el.dataset.id];$('tn').textContent=el?(el.dataset.id==='joy'?'JOYSTICK':el.textContent):'TODOS';$('tsz').value=Math.round(((sv&&sv[2])||1)*100)}
function tset(el,x,y,sc){const vw=innerWidth,vh=innerHeight,id=el.dataset.id,old=TS[tmode][id];TS[tmode][id]=[x/vw,y/vh,sc!=null?sc:(old&&old[2])||1];layoutTC(tmode==='P');tsave()}
tc.addEventListener('pointerdown',e=>{if(!tedit)return;const el=e.target.closest('.b,#joy');if(!el)return;e.stopPropagation();e.preventDefault();selT(el);
 const r=el.getBoundingClientRect();tdrag={el,ox:e.clientX-(r.left+r.width/2),oy:e.clientY-(r.top+r.height/2),pid:e.pointerId}},true);
addEventListener('pointermove',e=>{if(!tdrag||e.pointerId!==tdrag.pid)return;e.preventDefault();
 tset(tdrag.el,clamp(e.clientX-tdrag.ox,20,innerWidth-20),clamp(e.clientY-tdrag.oy,20,innerHeight-20))},{passive:false});
['pointerup','pointercancel'].forEach(n=>addEventListener(n,e=>{if(tdrag&&e.pointerId===tdrag.pid)tdrag=null}));
$('tsz').oninput=e=>{const v=e.target.value/100,list=tsel?[tsel]:[...tc.children].filter(c=>c.dataset.id);
 list.forEach(el=>{const r=el.getBoundingClientRect();const sv=TS[tmode][el.dataset.id];tset(el,sv?sv[0]*innerWidth:r.left+r.width/2,sv?sv[1]*innerHeight:r.top+r.height/2,v)})};
$('top').oninput=e=>{TS.a=e.target.value/100;layoutTC(tmode==='P');tsave()};
$('trs').onclick=()=>{TS.L={};TS.P={};TS.a=.82;$('top').value=82;layoutTC(tmode==='P');tsave();selT(null)};
function openTE(){tedit=1;document.body.classList.add('tedit');$('menu').classList.add('hidden');$('te').classList.remove('hidden');$('top').value=Math.round(TS.a*100);for(const k in HK)HK[k]=0;syncUI();layoutTC(tmode==='P');selT(null)}
function closeTE(){tedit=0;tdrag=null;document.body.classList.remove('tedit');$('te').classList.add('hidden');if(scene!=='fight')$('menu').classList.remove('hidden');syncUI()}
$('tok').onclick=closeTE;
function fsToggle(){const d=document,e=d.documentElement;
 if(d.fullscreenElement||d.webkitFullscreenElement){(d.exitFullscreen||d.webkitExitFullscreen).call(d)}
 else{const f=e.requestFullscreen||e.webkitRequestFullscreen;if(f)try{const r=f.call(e,{navigationUI:'hide'});if(r&&r.catch)r.catch(()=>{})}catch(x){}
  try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(x){}}}
$('fsb').onclick=fsToggle;$('kbb').onclick=e=>{e.target.blur();TOUCH?openTE():ctl.open()};
cv.addEventListener('pointerdown',()=>{if(scene==='fight'&&w.ph==='mend'){if(!net)startMatch();else netAgain()}});
$('exb').onclick=()=>{if(scene==='fight'){net?netLeave(''):showMenu()}};
function syncUI(){const f=scene==='fight';document.body.classList.toggle('nofight',!f);document.body.classList.toggle('touch',TOUCH);
 tc.classList.toggle('hidden',!((f&&TOUCH)||tedit))}
setInterval(syncUI,150);syncUI();
$('go').addEventListener('click',()=>{if(TOUCH&&!document.fullscreenElement)fsToggle()});
addEventListener('resize',rs);addEventListener('orientationchange',()=>setTimeout(rs,200));rs();

// ---------- online: el anfitrión simula, el servidor solo reenvía ----------
const stat=s=>{$('stat').textContent=s||'';$('cancel').classList.toggle('hidden',!net)};
function osend(d){if(net&&net.ws.readyState===1)net.ws.send(JSON.stringify({t:'f_msg',d}))}
const SRV=new URLSearchParams(location.search).get('server');
function wsUrl(){const sc=location.protocol==='https:'?'wss://':'ws://';return SRV?(/^wss?:/.test(SRV)?SRV:sc+SRV):sc+location.host}
function netLeave(msg){if(net){clearInterval(net.hb);try{net.ws.close()}catch(e){}net=null}EV.length=0;if(scene==='fight'||scene==='lobby')showMenu();stat(msg)}
function goOnline(first){netLeave('');stat('Conectando…');let ws;
 try{ws=new WebSocket(wsUrl())}catch(e){stat('No se pudo conectar');return}
 const n=net={ws,host:false,guest:false,go:false,info:null,rin:null,rc:{up:0,p:0,k:0,x:0,dd:0,s1:0,s2:0,th:0}};
 first.name=$('nick').value.trim()||'Jugador';first.cls=sel[0];
 ws.onopen=()=>{ws.send(JSON.stringify(first));n.hb=setInterval(()=>{try{ws.send('{"t":"f_ping"}')}catch(e){}},20000)};
 ws.onmessage=e=>{try{onNet(n,JSON.parse(e.data))}catch(x){}};
 ws.onclose=()=>{if(net===n)netLeave('Conexión cerrada')};
 stat('Conectando…')}
function onNet(n,m){switch(m.t){
 case 'f_room':{const l=location.origin+location.pathname+'?sala='+m.code+(SRV?'&server='+SRV:'');
  stat(m.pub?'Buscando rival… (sala '+m.code+')':'SALA '+m.code+' — esperando rival. Enlace: '+l);break}
 case 'f_err':netLeave(m.m);break;
 case 'f_left':netLeave('El rival se desconectó');break;
 case 'f_lobby':lbUpdate(n,m);break
 case 'f_start':n.info=m;n.host=m.slot===0;n.guest=!n.host;sel=[m.a.cls,m.b.cls];mkOnline();break;
 case 'f_msg':onMsg(n,m.d)}}
// ---------- sala de selección online (elegir, ver al rival, 5 s automáticos) ----------
const LBK=Object.keys(CL),lbMe=$('lb-me'),lbOp=$('lb-op'),lbCards=$('lb-cards');
LBK.forEach(k=>{const d=document.createElement('div');d.className='card';d.innerHTML='<canvas width="96" height="120"></canvas><p>'+CL[k].n+'</p><p class="sm">'+CL[k].w+'</p>';d.onclick=()=>lbPick(k);lbCards.appendChild(d);d._k=k});
function lbSend(d){if(net&&net.ws.readyState===1)net.ws.send(JSON.stringify(Object.assign({t:'f_pick'},d)))}
function lbPick(k){const L=net&&net.lob;if(!L||L.me.ready)return;if(typeof k==='number')k=LBK[(LBK.indexOf(L.me.cls)+k+LBK.length)%LBK.length];
 L.me.cls=k;lbSend({cls:k});lbRender();beep(400,700,.05,'square',.04)}
function lbReady(){const L=net&&net.lob;if(!L)return;lbSend({cls:L.me.cls,ready:!L.me.ready});beep(L.me.ready?300:600,L.me.ready?200:900,.1,'square',.05)}
function lbUpdate(n,m){const wasLob=scene==='lobby';
 if(scene==='fight'){n.go=false;EV.length=0}
 const me=m.slot===0?m.a:m.b,op=m.slot===0?m.b:m.a;
 if(!n.lob)n.lob={};Object.assign(n.lob,{slot:m.slot,me,op,end:m.cd==null?0:performance.now()+m.cd});
 if(!wasLob){scene='lobby';$('menu').classList.add('hidden');$('lobby').classList.remove('hidden');stat('');n.lob.lastN=0;beep(300,600,.1,'square',.05)}
 lbRender()}
function lbRender(){const L=net&&net.lob;if(!L)return;
 [[lbMe,L.me,'TÚ'],[lbOp,L.op,'RIVAL']].forEach(([el,q,t])=>{el.classList.toggle('rdy',!!q.ready);el.querySelector('.nm').textContent=t+' · '+q.name;
  const c=el.querySelector('.cn');c.textContent=CL[q.cls].n;c.style.color=CL[q.cls].col;el.querySelector('.st').textContent=q.ready?'¡LISTO!':'ELIGIENDO…'});
 [...lbCards.children].forEach(d=>{d.classList.toggle('sel',d._k===L.me.cls);d.style.opacity=L.me.ready?.5:1});
 const b=$('lb-ready');b.textContent=L.me.ready?'CANCELAR':'¡LISTO!';
 if(!L.end&&!(L.me.ready&&L.op.ready)){$('lb-cd').innerHTML=L.me.ready?'Esperando que el rival esté listo…':'Elige personaje y pulsa ¡LISTO!'}}
function lbTick(now){const L=net&&net.lob;if(!L)return;
 if(L.end){const sec=Math.max(1,Math.ceil((L.end-now)/1000));
  if(L.lastN!==sec){L.lastN=sec;$('lb-cd').innerHTML='LA PELEA COMIENZA EN<b class="pop">'+sec+'</b>';beep(sec===1?900:500,sec===1?1400:500,.14,'square',.06)}}
 else L.lastN=0;
 [[lbMe.firstChild,L.me.cls,1],[lbOp.firstChild,L.op.cls,-1]].forEach(([cn,cls,fx])=>{const A=AT[cls];if(!A)return;const x=cn.getContext('2d'),fa=A.meta.idle,f=fa[Math.floor(now/160)%fa.length],s=3;
  x.imageSmoothingEnabled=false;x.clearRect(0,0,140,160);x.save();x.translate(70,152);x.scale(fx,1);x.drawImage(A.img,f.x,f.y,f.w,f.h,-f.ax*s,-f.ay*s,f.w*s,f.h*s);x.restore()})
 // retratos de las tarjetas
 if(!lbCards._d){lbCards._d=1;[...lbCards.children].forEach(d=>{const A=AT[d._k],f=A.meta.idle[0],pc=CL[d._k].pc,sc=Math.max(1,Math.floor(Math.min(90/pc[2],116/pc[3]))),x=d.firstChild.getContext('2d');x.imageSmoothingEnabled=false;
  x.drawImage(A.img,f.x+pc[0],f.y+pc[1],pc[2],pc[3],(96-pc[2]*sc)/2,118-pc[3]*sc,pc[2]*sc,pc[3]*sc)})}}
$('lb-ready').onclick=lbReady;$('lb-exit').onclick=()=>netLeave('');
function netAgain(){if(net&&net.ws.readyState===1)net.ws.send('{"t":"f_again"}')}
function mkOnline(){const n=net,i=n.info;pl=[mk(i.a.cls,0),mk(i.b.cls,1)];pl[0].name=i.a.name;pl[1].name=i.b.name;rn=1;n.go=true;EV.length=0;
 if(n.host){pl[0].loc=1;n.rin=pl[1].net={l:0,r:0,dn:0,up:0,p:0,k:0,x:0,dd:0,s1:0,s2:0,th:0}}
 scene='fight';n.lob=null;$('menu').classList.add('hidden');$('lobby').classList.add('hidden');stat('');
 if(n.host)startRound();else w={ph:'intro',t:0,tm:60,win:-1,msg:''}}
function onMsg(n,d){
 if(n.host){if(d.i){const r=n.rin,c=n.rc,q=d.i;r.l=q.l;r.r=q.r;r.dn=q.dn;for(const a in c)if(q[a]>c[a]){c[a]=q[a];r[a]=1}}
  }
 else if(d.s&&scene==='fight')applySnap(d.s)}
function snap(){const f=v=>+v.toFixed(1);
 return{P:pl.map(p=>[f(p.x),f(p.y),p.face,f(p.hp),Math.round(p.m),p.st,+p.t.toFixed(2),p.anim,p.fi,p.wins,p.atk&&p.atk.type==='U'?[1,+p.atk.t.toFixed(2),p.atk.m.su,p.atk.m.r]:0,
   +p.sx.toFixed(2),+p.sy.toFixed(2),+p.rot.toFixed(2),p.cmb,p.hf>0?1:0,p.inv>0?1:0,p.am,+p.amCd.toFixed(1),Math.round(p.gd),p.spT>0?[p.spn,+p.spT.toFixed(2),p.spc]:0,[+p.scd[0].toFixed(1),+p.scd[1].toFixed(1)]]),
 W:[w.ph,+w.t.toFixed(2),f(w.tm),w.win,w.msg,rn],R:PR.map(q=>[q.x|0,q.y|0,q.vx|0,q.w,q.h,q.o.i,q.tl||11,q.vy|0,q.orb?1:0]),E:EV.splice(0),sh:f(shake),
 Q:w.q?[w.q.i,w.q.k,w.q.m]:0,Z:[w.sup?w.sup.i:-1,w.sup?+w.sup.t.toFixed(2):0,+flash.toFixed(2),hs>0?1:0],sg:stageIdx}}
function applySnap(s){
 s.P.forEach((a,i)=>{const p=pl[i],old=p.hp;p.tx=a[0];p.ty=a[1];if(!p.init||Math.abs(p.tx-p.x)>60){p.x=p.tx;p.y=p.ty;p.init=1}
  p.face=a[2];p.hp=a[3];p.m=a[4];p.st=a[5];p.t=a[6];p.anim=a[7];p.fi=a[8];p.wins=a[9];
  p.atk=a[10]?{type:'U',t:a[10][1],m:{su:a[10][2],r:a[10][3]}}:null;
  p.sx=a[11];p.sy=a[12];p.rot=a[13];p.cmb=a[14];p.hf=a[15]?.05:0;p.inv=a[16]?.05:0;p.am=a[17]||0;p.amCd=a[18]||0;p.gd=a[19]==null?100:a[19];if(a[20]){p.spn=a[20][0];p.spT=a[20][1];p.spc=a[20][2]}else p.spT=0;if(a[21])p.scd=a[21];
  if(p.hp<old)p.hpAt=fl;else if(p.hp>old)p.lag=p.hp});
 [w.ph,w.t,w.tm,w.win,w.msg,rn]=s.W;w.q=s.Q?{i:s.Q[0],k:s.Q[1],m:s.Q[2]}:null;
 PR.length=0;s.R.forEach(r=>PR.push({x:r[0],y:r[1],vx:r[2],w:r[3],h:r[4],cls:pl[r[5]].cls,tl:r[6],vy:r[7],orb:r[8]}));
 s.E.forEach(e=>{if(e[0]==='b')beep(e[1],e[2],e[3],e[4],e[5]);else if(e[0]==='n')noise(e[1],e[2],e[3]);else if(e[0]==='f')addFX(e[1],e[2],e[3],e[4],e[5],e[6]);else if(e[0]==='v'){if(e[4]>0)for(let i=0;i<e[4];i++)SP.push({x:e[1],y:e[2],vx:rnd(-14,14),vy:rnd(-80,-35),l:rnd(.5,.9),c:e[3],g:-30});else SP.push({x:e[1],y:e[2],vx:e[5],vy:e[6],l:rnd(.7,1.2),c:e[3],g:e[7]})}else spark(e[1],e[2],e[3],e[4])});
 shake=Math.max(shake,s.sh);
 if(s.sg!=null&&s.sg!==stageIdx&&STAGES[s.sg])setStage(s.sg);
 if(s.Z){w.sup=s.Z[0]>=0?{i:s.Z[0],t:s.Z[1]}:null;flash=Math.max(flash,s.Z[2]);hs=s.Z[3]?.05:0}}
function gstep(dt){
 const k0=KM[0],k1=KM[1],hd=a=>(HK[k0[a]]||HK[k1[a]])?1:0;
 for(const a in CN)if(EK[k0[a]]||EK[k1[a]])CN[a]++;
 const i={l:hd('l'),r:hd('r'),dn:hd('dn'),up:CN.up,p:CN.p,k:CN.k,x:CN.x,dd:CN.dd,s1:CN.s1,s2:CN.s2,th:CN.th},j=JSON.stringify(i);
 if(j!==lastIn||fl-lastInT>.1){lastIn=j;lastInT=fl;osend({i})}
 const k=1-Math.exp(-dt*25);
 pl.forEach(p=>{if(p.tx!=null){p.x+=(p.tx-p.x)*k;p.y+=(p.ty-p.y)*k}p.lag=Math.max(p.hp,p.lag-(fl-(p.hpAt||0)>.4?40:0)*dt);ghostTick(p,dt)});
 PR.forEach(q=>{q.x+=q.vx*dt;q.y+=(q.vy||0)*dt;projFx(q,dt)});fxUpd(dt)}

// ---------- menú ----------
const cols=$('cols'),portraits=[];
[0,1].forEach(pi=>{const col=document.createElement('div');col.className='col';col.innerHTML='<h3></h3><div class="row"></div>';
 Object.keys(CL).forEach(k=>{const d=document.createElement('div');d.className='card';d.innerHTML='<canvas width="96" height="120"></canvas><p>'+CL[k].n+'</p><p class="sm">'+CL[k].w+'</p>';
  d.onclick=()=>{sel[pi]=k;ref()};col.lastChild.appendChild(d);portraits.push({d,k,pi,c:d.firstChild})});cols.appendChild(col)});
function ref(){portraits.forEach(q=>q.d.classList.toggle('sel',sel[q.pi]===q.k));
 cols.children[0].firstChild.textContent='JUGADOR 1';cols.children[1].firstChild.textContent=cpu?'CPU':'JUGADOR 2';
 $('mode').textContent=cpu?'MODO: 1 JUGADOR vs CPU':'MODO: 2 JUGADORES'}
const code=()=>$('code').value.trim().toUpperCase();
$('qk').onclick=()=>goOnline({t:'f_quick'});$('mkroom').onclick=()=>goOnline({t:'f_create'});
$('join').onclick=()=>code().length===4?goOnline({t:'f_join',code:code()}):stat('Escribe el código de 4 letras');
$('cancel').onclick=()=>netLeave('');
$('mode').onclick=()=>{cpu=!cpu;ref()};$('go').onclick=()=>{beep(300,600,.1,'square',.05);startMatch()};ref();
buildStageUI();setStage(0);
loaded.then(()=>{portraits.forEach(q=>{const A=AT[q.k],f=A.meta.idle[0],pc=CL[q.k].pc,s=Math.max(1,Math.floor(Math.min(90/pc[2],116/pc[3]))),x=q.c.getContext('2d');x.imageSmoothingEnabled=false;
  x.drawImage(A.img,f.x+pc[0],f.y+pc[1],pc[2],pc[3],(96-pc[2]*s)/2,118-pc[3]*s,pc[2]*s,pc[3]*s)});$('go').disabled=false;$('go').textContent='¡PELEAR!';['qk','mkroom','join'].forEach(k=>$(k).disabled=false);
  const sala=new URLSearchParams(location.search).get('sala');if(sala){$('code').value=sala.toUpperCase().slice(0,4);$('join').click()}})
 .catch(()=>{$('go').textContent='ERROR: abre con node server.js'});
requestAnimationFrame(frame);
$('kbm').onclick=()=>TOUCH?openTE():ctl.open();if(TOUCH)$('kbm').textContent='🎮 BOTONES';


// ---- Ajustes / tutorial / calidad de vida ----
function addSettingsButton(){
  const ub = document.getElementById('ub');
  if(!ub || document.getElementById('settingsBtn')) return;
  const b = document.createElement('button');
  b.id='settingsBtn'; b.title='Ajustes'; b.textContent='⚙';
  b.onclick=()=>{ try{audio.ensure(); createSettingsPanel();}catch(e){console.error(e);} };
  ub.appendChild(b);
}

function showArenaHint(){
  try{
    if(shouldShowTutorial('arena')){
      startTutorial('arena');
    }
  }catch(e){}
}

// Hook buttons for audio unlock
['go','mode','kbm','qk','mkroom','join','lb-ready'].forEach(id=>{
  const el=$(id); if(!el) return;
  el.addEventListener('click', ()=>{ try{audio.ensure();}catch(e){} }, {capture:true});
});

// Fullscreen/exit ya están cableados por la lógica original; evitamos duplicar handlers.

// boot
loadSettings();
addSettingsButton();
try{ MUSIC.play('menu'); }catch(e){}
showArenaHint();
