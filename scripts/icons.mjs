// Genera el logo del menú y los íconos de la app instalable a partir de assets-src/logo-ccalle.png.
// Uso: npm run icons   (volvé a correrlo si cambiás el logo)
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const SRC = 'assets-src/logo-ccalle.png';
const BG = '#0a0a0a';
const OUT = 'public';
await mkdir(`${OUT}/icons`, { recursive: true });

// Logo completo (blanco sobre transparente) para el menú lateral y el login.
const trimmed = await sharp(SRC).trim().toBuffer();
await sharp(trimmed).resize({ width: 640 }).png({ compressionLevel: 9 }).toFile(`${OUT}/logo.png`);

// Monograma: las dos "C" enfrentadas del logo, para los íconos chicos.
const meta = await sharp(trimmed).metadata();
const mono = await sharp(trimmed)
  .extract({ left: 0, top: 0, width: Math.round(meta.width * 0.36), height: meta.height })
  .trim()
  .toBuffer();

async function icon(size, scale, file) {
  const inner = Math.round(size * scale);
  const glyph = await sharp(mono).resize({ width: inner, height: inner, fit: 'inside' }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BG } })
    .composite([{ input: glyph, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(`${OUT}/icons/${file}`);
}

await icon(192, 0.62, 'icon-192.png');
await icon(512, 0.62, 'icon-512.png');
await icon(512, 0.48, 'icon-maskable-512.png'); // zona segura para Android
await icon(180, 0.6, 'apple-touch-icon.png');
await icon(64, 0.72, 'favicon-64.png');
await icon(32, 0.74, 'favicon-32.png');

console.log('Logo e íconos generados en public/');
