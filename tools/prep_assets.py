#!/usr/bin/env python3
"""Adapta los sprites de los zips a los 3 personajes (paleta/silueta de las laminas de referencia).
Uso: python3 -I tools/prep_assets.py <dir_zips_extraidos> <dir_referencias> <salida>
Genera hojas recoloreadas por mapa de degradado + manifest.json + retratos."""
import sys, os, json, glob
from PIL import Image
import numpy as np

Z, REF, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)

CHARS = {
  'vacio': dict(src=Z+'/Martial_Hero_2/Martial Hero 2/Sprites', fw=200, fh=200,
    ramp=[(6,4,14),(24,16,46),(66,40,128),(150,110,235),(238,230,255)],
    anims=dict(idle='Idle.png', run='Run.png', jump='Jump.png', fall='Fall.png', atk='Attack1.png',
               spc='Attack2.png', hit='Take hit.png', dead='Death.png')),
  'kunoichi': dict(src=Z+'/FREE_Samurai_2D_Pixel_Art_v1.2/FREE_Samurai 2D Pixel Art v1.2/Sprites', fw=96, fh=96,
    ramp=[(12,6,16),(58,16,48),(150,28,84),(240,72,140),(255,236,226)],
    anims=dict(idle='IDLE.png', run='RUN.png', atk='ATTACK 1.png', hit='HURT.png')),
  'arquera': dict(src=Z+'/Huntress_2/Huntress 2/Sprites/Character', fw=100, fh=100,
    ramp=[(10,8,22),(52,40,92),(165,145,215),(232,224,250),(255,255,255)],
    anims=dict(idle='Idle.png', run='Run.png', jump='Jump.png', fall='Fall.png', atk='Attack.png',
               hit='Get Hit.png', dead='Death.png')),
}
TARGET_H = 150  # altura en pantalla del cuerpo en idle

def gradient_map(im, ramp, lo, hi):
    a = np.array(im.convert('RGBA')).astype(np.float32)
    lum = (0.299*a[...,0] + 0.587*a[...,1] + 0.114*a[...,2]) / 255.0
    t = np.clip((lum-lo)/max(hi-lo,1e-3), 0, 1) * (len(ramp)-1)
    i = np.minimum(t.astype(int), len(ramp)-2); f = (t-i)[...,None]
    r = np.array(ramp, dtype=np.float32)
    rgb = r[i]*(1-f) + r[i+1]*f
    a[...,:3] = rgb
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

manifest = {}
for name, c in CHARS.items():
    sheets = {k: Image.open(os.path.join(c['src'], v)).convert('RGBA') for k, v in c['anims'].items()}
    # percentiles de luminancia (solo pixeles opacos) para estirar contraste
    L = []
    for im in sheets.values():
        a = np.array(im); m = a[...,3] > 40
        L.append((0.299*a[...,0]+0.587*a[...,1]+0.114*a[...,2])[m]/255.0)
    L = np.concatenate(L); lo, hi = np.percentile(L, 3), np.percentile(L, 97)
    man = {'anims': {}}
    # caja del cuerpo en idle
    idle = sheets['idle']; n = idle.width // c['fw']
    boxes = []
    for i in range(n):
        fr = idle.crop((i*c['fw'], 0, (i+1)*c['fw'], c['fh']))
        bb = fr.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
        if bb: boxes.append(bb)
    cx = float(np.median([(b[0]+b[2])/2 for b in boxes])); bottom = max(b[3] for b in boxes)
    top = min(b[1] for b in boxes); body_h = bottom - top
    man.update(fw=c['fw'], fh=c['fh'], ax=cx, ay=bottom, scale=round(TARGET_H/body_h, 3))
    for k, im in sheets.items():
        out = gradient_map(im, c['ramp'], lo, hi)
        out.save(f'{OUT}/{name}_{k}.png')
        man['anims'][k] = im.width // c['fw']
    manifest[name] = man

# flecha de la arquera
for k in ('Move', 'Static'):
    im = Image.open(f"{Z}/Huntress_2/Huntress 2/Sprites/Arrow/{k}.png").convert('RGBA')
    gradient_map(im, [(120,80,255),(190,160,255),(255,255,255)], 0.0, 1.0).save(f'{OUT}/arrow_{k.lower()}.png')

# retratos (silueta/pose de las laminas de referencia)
def crop(file, box, name, up=1):
    im = Image.open(os.path.join(REF, file)).convert('RGBA').crop(box)
    if up > 1: im = im.resize((im.width*up, im.height*up), Image.NEAREST)
    im.save(f'{OUT}/portrait_{name}.png')
crop('kunoichi.png', (1285, 10, 1530, 372), 'kunoichi')
crop('vacio.png', (1360, 12, 1536, 232), 'vacio', 2)
crop('arquera.png', (8, 40, 118, 186), 'arquera', 3)

json.dump(manifest, open(f'{OUT}/manifest.json', 'w'), indent=1)
print(json.dumps(manifest))
