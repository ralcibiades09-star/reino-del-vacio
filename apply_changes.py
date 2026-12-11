#!/usr/bin/env python3
import re

with open('/home/ruix/Proyectos/reino-del-vacio/src/arena/main.js', 'r') as f:
    content = f.read()

# 1. Add staff to CL object (after fan, before chain)
old_cl_fan = """  fan:{n:'ABANICO',col:'#ff6fb5',sc:2,spd:138,ult:'TORMENTA DE ABANICOS',
    P:[{a:'attack',su:.06,ac:.07,rc:.16,d:5,r:72,lg:150,st:.27,pb:60},
       {a:'combo',su:.06,ac:.07,rc:.16,d:5,r:76,lg:150,st:.27,pb:60},
       {a:'dance',su:.1,ac:.09,rc:.3,d:9,r:94,lg:230,st:.4,pb:170,lau:1}],
    K:{a:'corte',su:.12,ac:.1,rc:.26,d:9,r:100,lg:270,st:.4,pb:140,lau:1},
    A:{a:'air',su:.05,ac:.22,rc:.1,d:7,r:70,st:.4,pb:80,spike:1},
    U:{a:'ultimate',su:.55,ac:.4,rc:.45,hd:5,r:250}}
};"""

new_cl_fan = """  fan:{n:'ABANICO',col:'#ff6fb5',sc:2,spd:138,ult:'TORMENTA DE ABANICOS',
    P:[{a:'attack',su:.06,ac:.07,rc:.16,d:5,r:72,lg:150,st:.27,pb:60},
       {a:'combo',su:.06,ac:.07,rc:.16,d:5,r:76,lg:150,st:.27,pb:60},
       {a:'dance',su:.1,ac:.09,rc:.3,d:9,r:94,lg:230,st:.4,pb:170,lau:1}],
    K:{a:'corte',su:.12,ac:.1,rc:.26,d:9,r:100,lg:270,st:.4,pb:140,lau:1},
    A:{a:'air',su:.05,ac:.22,rc:.1,d:7,r:70,st:.4,pb:80,spike:1},
    U:{a:'ultimate',su:.55,ac:.4,rc:.45,hd:5,r:250}},
  // MONJE DEL BASTÓN: combate cuerpo a cuerpo con bastón, alcance medio-largo, control de zona, contraataques
  // Estilo: golpes amplios con el bastón, barridos, proyección de energía (ki), teletransportes cortos
  staff:{n:'MONJE DEL BASTÓN',col:'#34d399',sc:2,spd:130,ult:'ILUMINACIÓN',
    P:[{a:'attack',su:.07,ac:.08,rc:.18,d:5,r:88,lg:140,st:.27,pb:60},
       {a:'combo',su:.07,ac:.08,rc:.18,d:5,r:96,lg:140,st:.27,pb:60},
       {a:'counter',su:.12,ac:.1,rc:.32,d:11,r:110,lg:250,st:.45,pb:180,lau:1}],
    K:{a:'sweep',su:.13,ac:.12,rc:.28,d:9,r:120,lg:220,st:.4,pb:120,lau:1},
    A:{a:'air',su:.06,ac:.22,rc:.1,d:7,r:80,st:.4,pb:80,spike:1},
    U:{a:'ultimate',su:.6,ac:.5,rc:.5,hd:5.2,r:280}}
};"""

content = content.replace(old_cl_fan, new_cl_fan)

# 2. Add staff Object.assign for specials and throw (after fan)
old_fan_assign = """Object.assign(CL.fan,{w:'ABANICOS DE SEDA',pt:[8,0,28,28],pc:[4,0,34,34],
  S:[{nm:'ABANICO VOLADOR',cd:5,a:'attack',ar:1,spc:1,orb:1,su:.14,ac:.02,rc:.3,d:7,r:640,sp:470,w:30,h:7,st:.3,pb:90},
     {nm:'DANZA ASCENDENTE',cd:7,a:'dance',up:380,vx:50,inv:.24,su:.06,ac:.3,rc:.34,d:10,r:96,st:.4,pb:100,lau:1}],
  T:{nm:'GIRO DE SEDA',a:'dance',su:.12,ac:.05,rc:.42,d:11,r:62,st:.5,pb:270,lau:1}});"""

new_fan_assign = """Object.assign(CL.fan,{w:'ABANICOS DE SEDA',pt:[8,0,28,28],pc:[4,0,34,34],
  S:[{nm:'ABANICO VOLADOR',cd:5,a:'attack',ar:1,spc:1,orb:1,su:.14,ac:.02,rc:.3,d:7,r:640,sp:470,w:30,h:7,st:.3,pb:90},
     {nm:'DANZA ASCENDENTE',cd:7,a:'dance',up:380,vx:50,inv:.24,su:.06,ac:.3,rc:.34,d:10,r:96,st:.4,pb:100,lau:1}],
  T:{nm:'GIRO DE SEDA',a:'dance',su:.12,ac:.05,rc:.42,d:11,r:62,st:.5,pb:270,lau:1}});
Object.assign(CL.staff,{w:'BASTÓN SAGRADO',pt:[8,0,28,28],pc:[4,0,34,34],
  S:[{nm:'ONDA DE KI',cd:6,a:'combo',ar:1,spc:1,orb:1,su:.18,ac:.02,rc:.34,d:9,r:640,sp:380,w:36,h:10,st:.36,pb:120},
     {nm:'TELETRANSPORTE',cd:8,a:'tele',up:350,vx:60,inv:.25,su:.08,ac:.25,rc:.36,d:12,r:90,st:.45,pb:130,lau:1}],
  T:{nm:'AGARRE DE KI',a:'counter',su:.14,ac:.06,rc:.44,d:13,r:64,st:.55,pb:300,lau:1}});"""

content = content.replace(old_fan_assign, new_fan_assign)

# 3. Add staff victory poses (after fan victory poses)
old_fan_victory = """Object.assign(CL.fan,{V:{seq:[['dance',0,.1],['dance',1,.1],['dance',2,.1],['dance',3,.14],['tele',2,.1]],hold:['tele',2],fx:'petals',
  q:['¿Eso fue todo? Qué lástima.','La seda corta más profundo.','Baila conmigo... una vez más.','Ni un pétalo fuera de lugar.'],
  qm:['El último baile es mío.','Caíste como un pétalo en otoño.']}});
function winPose"""

new_fan_victory = """Object.assign(CL.fan,{V:{seq:[['dance',0,.1],['dance',1,.1],['dance',2,.1],['dance',3,.14],['tele',2,.1]],hold:['tele',2],fx:'petals',
  q:['¿Eso fue todo? Qué lástima.','La seda corta más profundo.','Baila conmigo... una vez más.','Ni un pétalo fuera de lugar.'],
  qm:['El último baile es mío.','Caíste como un pétalo en otoño.']}});
Object.assign(CL.staff,{V:{seq:[['attack',0,.1],['counter',0,.1],['tele',0,.16]],hold:['tele',0],fx:'void',
  q:['El flujo te guía... hacia la derrota.','Tu mente estaba nublada.','El bastón no perdona la arrogancia.','Equilibrio roto.'],
  qm:['La iluminación llega para todos.','El vacío dobla su rodilla ante el bastón.']}});
function winPose"""

content = content.replace(old_fan_victory, new_fan_victory)

# 4. Add staff to PAL palette
old_pal = """const PAL={chain:['#ffffff','#fff3a0','#ffd23a','#e09a00','#6a3a00'],sword:['#ffffff','#e6dcff','#b79cff','#7c4df0','#3a1a90'],archer:['#ffffff','#fff6c0','#ffd86b','#ff8a2b','#b8330a'],fan:['#ffffff','#ffd6ec','#ff6fb5','#c81e6a','#5a0a3a']};"""

new_pal = """const PAL={chain:['#ffffff','#fff3a0','#ffd23a','#e09a00','#6a3a00'],sword:['#ffffff','#e6dcff','#b79cff','#7c4df0','#3a1a90'],archer:['#ffffff','#fff6c0','#ffd86b','#ff8a2b','#b8330a'],fan:['#ffffff','#ffd6ec','#ff6fb5','#c81e6a','#5a0a3a'],staff:['#ffffff','#a7f3d0','#34d399','#059669','#022c22']};"""

content = content.replace(old_pal, new_pal)

# 5. Modify drawP to add soft shadows and staff outline color
old_drawP = """function drawP(p){const c=CL[p.cls],A=AT[p.cls],fa=A.meta[p.anim]||A.meta.idle,fi=p.fi%fa.length,f=fa[fi],s=c.sc;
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
  drawAura(p)}"""

new_drawP = """function drawP(p){const c=CL[p.cls],A=AT[p.cls],fa=A.meta[p.anim]||A.meta.idle,fi=p.fi%fa.length,f=fa[fi],s=c.sc;
  let jx=0,jy=0;if(hs>0&&(p.st==='hurt'||p.st==='launch')){jx=(rnd(-1,1)|0)*2;jy=(rnd(-1,1)|0)*2}
  const dxm=p.lx==null?0:(p.x-p.lx)*60;p.vs=(p.vs||0)+(dxm-(p.vs||0))*.3;p.lx=p.x;
  
  // Sombra suave bajo el personaje (se dibuja antes que el sprite)
  const shadowAlpha = p.y > 0 ? Math.max(0.1, 0.35 - p.y * 0.0008) : 0.35;
  const shadowScale = p.y > 0 ? Math.max(0.5, 1 - p.y * 0.001) : 1;
  const shadowWidth = Math.round(f.w * s * 0.6 * shadowScale);
  const shadowHeight = Math.round(f.h * s * 0.15 * shadowScale);
  g.save();
  g.globalAlpha = shadowAlpha;
  g.fillStyle = '#000000';
  g.beginPath();
  g.ellipse(Math.round(p.x/2)*2+jx, FY+2+jy, shadowWidth, shadowHeight, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  
  g.save();g.translate(Math.round(p.x/2)*2+jx,Math.round((FY-p.y)/2)*2+jy);g.scale(p.face,1);
  if(Math.abs(p.rot)>.7)g.rotate(-Math.PI/2);       // tumbado: giro exacto de 90° (no gira a medias, como en los 90)
  if((p.st==='getup'||p.st==='rcv')&&((p.t*20|0)&1))g.globalAlpha=.55;
  if(p.hf>0)g.drawImage(silh(p.cls,p.anim,fi,'#ffffff'),-f.ax*s,-f.ay*s,f.w*s,f.h*s);
  else{const ol=silh(p.cls,p.anim,fi,p.cls==='sword'?'#6a4bd8':p.cls==='fan'?'#2a0a22':p.cls==='chain'?'#a07800':p.cls==='staff'?'#0a2a1a':'#0d0720');
   for(const[dx,dy]of[[-2,0],[2,0],[0,-2],[0,2]])g.drawImage(ol,-f.ax*s+dx,-f.ay*s+dy,f.w*s,f.h*s);
   g.drawImage(A.img,f.x,f.y,f.w,f.h,-f.ax*s,-f.ay*s,f.w*s,f.h*s)}
  g.restore();
  if(p.st==='block'||p.st==='ablock'){g.save();g.globalAlpha=.45;g.fillStyle='#7fc8ff';g.strokeStyle='#fff';g.beginPath();g.ellipse(p.x+p.face*26,FY-p.y-40,10,34,0,0,6.3);g.fill();g.stroke();g.restore()}
  drawAura(p)}"""

content = content.replace(old_drawP, new_drawP)

with open('/home/ruix/Proyectos/reino-del-vacio/src/arena/main.js', 'w') as f:
    f.write(content)

print("All changes applied successfully!")