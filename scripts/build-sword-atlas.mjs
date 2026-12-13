/**
 * Construye el atlas + metadatos del Samurái del Vacío (pixel art Blasphemous).
 * Se ejecuta tras descargar las animaciones de PixelLab a public/sprites/sword/frames/.
 *
 * Formato de salida:
 *   public/sprites/sword/sword.png     - atlas con todos los frames
 *   public/sprites/sword/sword_px.json - metadatos { anim: [{x,y,w,h,ax,ay}, ...] }
 */
import fs from 'fs';
import path from 'path';
import { createCanvas, loadImage } from 'canvas';

const CHAR_ID = '74e32128-cf8d-473d-ace1-c1b58e9b76e7';
const SPR_DIR = path.resolve('public/sprites/sword');
const FRAMES_DIR = path.join(SPR_DIR, 'frames');
const ANIMS = ['idle', 'walk', 'run', 'jump', 'attack'];
const DIRECTION = 'east';
const FRAME_SIZE = 96;
const PIVOT_X = 48;   // centro horizontal del frame
const PIVOT_Y = 90;   // punto de anclaje cerca de los pies (torso/hitbox centrado)

// Asegurar directorios
fs.mkdirSync(FRAMES_DIR, { recursive: true });

/**
 * Descarga los frames de una animación desde PixelLab (pixelart_workbench inspect devuelve
 * la hoja inline). Como no podemos escribir desde aquí, el usuario debe descargar manualmente
 * los frames a public/sprites/sword/frames/<anim>/frame_000.png, etc.
 */
export function descargarFrames() {
  console.log(`
============================================================
  DESCARGA MANUAL DE FRAMES DE PIXELLAB
============================================================
  Una vez que TODAS las animaciones estén completas en PixelLab,
  descarga los frames de cada animación a:

    public/sprites/sword/frames/<anim>/frame_000.png
    public/sprites/sword/frames/<anim>/frame_001.png
    ...

  Animaciones necesarias: ${ANIMS.join(', ')}

  Luego ejecuta: node scripts/build-sword-atlas.mjs
============================================================
  `);
}

/**
 * Construye el atlas y el JSON de metadatos a partir de los frames descargados.
 */
export async function buildAtlas() {
  const atlas = createCanvas(4096, 4096);
  const ctx = atlas.getContext('2d');
  ctx.fillStyle = '#00000000';
  ctx.fillRect(0, 0, 4096, 4096);

  const meta = {};
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;

  for (const anim of ANIMS) {
    const animDir = path.join(FRAMES_DIR, anim);
    if (!fs.existsSync(animDir)) {
      console.warn(`[WARN] Falta carpeta de frames: ${animDir}`);
      continue;
    }

    const files = fs.readdirSync(animDir)
      .filter(f => f.endsWith('.png'))
      .sort();

    meta[anim] = [];

    for (const file of files) {
      const img = await loadImage(path.join(animDir, file));
      const w = img.width;
      const h = img.height;

      // Ajustar cursor a nueva fila si no cabe
      if (cursorX + w > 4096) {
        cursorX = 0;
        cursorY += rowHeight;
        rowHeight = 0;
      }

      ctx.drawImage(img, cursorX, cursorY);
      meta[anim].push({
        x: cursorX,
        y: cursorY,
        w,
        h,
        ax: PIVOT_X,
        ay: PIVOT_Y
      });

      cursorX += w;
      rowHeight = Math.max(rowHeight, h);
    }

    console.log(`[OK] ${anim}: ${files.length} frames`);
  }

  // Guardar atlas
  const buf = atlas.toBuffer('image/png');
  fs.writeFileSync(path.join(SPR_DIR, 'sword.png'), buf);
  console.log(`[OK] Atlas guardado: public/sprites/sword/sword.png`);

  // Guardar metadatos
  fs.writeFileSync(
    path.join(SPR_DIR, 'sword_px.json'),
    JSON.stringify(meta, null, 2)
  );
  console.log(`[OK] Metadatos guardados: public/sprites/sword/sword_px.json`);
}

// Ejecutar según argumento
const cmd = process.argv[2];
if (cmd === 'build') {
  buildAtlas().catch(e => { console.error(e); process.exit(1); });
} else {
  descargarFrames();
}
