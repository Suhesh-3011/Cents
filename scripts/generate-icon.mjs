import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - (hx - r);
  const qy = Math.abs(py - cy) - (hy - r);
  const outX = Math.max(qx, 0);
  const outY = Math.max(qy, 0);
  return Math.hypot(outX, outY) + Math.min(Math.max(qx, qy), 0) - r;
}

// Signed Distance Function for a circular open arc ("C") centered at (cx, cy), radius R, half-thickness th,
// open around angle 0 (right side) with half-gap gapAngle radians and rounded capsule terminals.
function sdOpenArcC(px, py, cx, cy, R, th, gapAngle) {
  const dx = px - cx;
  const dy = py - cy;
  const angle = Math.atan2(Math.abs(dy), dx); // [0, PI], where 0 is right (open mouth)
  if (angle > gapAngle) {
    return Math.abs(Math.hypot(dx, dy) - R) - th;
  }
  // Distance to the rounded terminal cap at angle = gapAngle
  const capX = R * Math.cos(gapAngle);
  const capY = R * Math.sin(gapAngle);
  return Math.hypot(dx - capX, Math.abs(dy) - capY) - th;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function sampleIconColor(nx, ny) {
  const tileDist = sdRoundedBox(nx, ny, 0.5, 0.5, 0.45, 0.45, 0.215);
  if (tileDist > 0.005) {
    return [0, 0, 0, 0];
  }

  // Warm Sumi Ink charcoal tile (#22201D -> #151412)
  const diag = clamp01(nx * 0.45 + ny * 0.8);
  let r = lerp(35, 20, diag);
  let g = lerp(33, 19, diag);
  let b = lerp(30, 17, diag);

  // Subtle warm paper rim highlight
  const borderMask = clamp01(1 - Math.abs(tileDist + 0.012) / 0.011);
  r = lerp(r, 244, borderMask * 0.16);
  g = lerp(g, 241, borderMask * 0.16);
  b = lerp(b, 234, borderMask * 0.15);

  // Open, airy geometric "C" centered slightly left of optical center (0.50, 0.50), radius 0.225, thickness 0.052
  const cDist = sdOpenArcC(nx, ny, 0.50, 0.50, 0.228, 0.052, 0.82);

  // Minimal Matcha coin dot floating cleanly in the open mouth of the C
  const dotDist = Math.hypot(nx - 0.715, ny - 0.50) - 0.048;

  // Soft elevation shadow
  const cShadow = sdOpenArcC(nx, ny - 0.016, 0.50, 0.50, 0.228, 0.052, 0.82);
  if (cShadow < 0.022) {
    const sh = clamp01(1 - (cShadow + 0.01) / 0.032) * 0.34;
    r *= 1 - sh;
    g *= 1 - sh;
    b *= 1 - sh;
  }

  // Warm Porcelain White "C"
  if (cDist < 0.004) {
    const cov = clamp01(0.5 - cDist / 0.006);
    r = lerp(r, 248, cov);
    g = lerp(g, 246, cov);
    b = lerp(b, 240, cov);
  }

  // Matcha Emerald Coin Accent Dot
  if (dotDist < 0.004) {
    const cov = clamp01(0.5 - dotDist / 0.006);
    r = lerp(r, 32, cov);
    g = lerp(g, 184, cov);
    b = lerp(b, 126, cov);
  }

  const alpha = clamp01(0.5 - tileDist / 0.007);
  return [
    Math.round(clamp01(r / 255) * 255),
    Math.round(clamp01(g / 255) * 255),
    Math.round(clamp01(b / 255) * 255),
    Math.round(alpha * 255),
  ];
}

function renderIconPNG(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = size <= 32 ? 4 : 3;
  const total = samples * samples;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const nx = (x + (sx + 0.5) / samples) / size;
          const ny = (y + (sy + 0.5) / samples) / size;
          const [sr, sg, sb, sa] = sampleIconColor(nx, ny);
          const a = sa / 255;
          accR += sr * a;
          accG += sg * a;
          accB += sb * a;
          accA += a;
        }
      }
      const fa = accA / total;
      const idx = (y * size + x) * 4;
      if (fa > 0.001) {
        rgba[idx] = Math.min(255, Math.round(accR / total / fa));
        rgba[idx + 1] = Math.min(255, Math.round(accG / total / fa));
        rgba[idx + 2] = Math.min(255, Math.round(accB / total / fa));
        rgba[idx + 3] = Math.min(255, Math.round(fa * 255));
      }
    }
  }
  return encodePNG(size, size, rgba);
}

function buildICO(pngEntries) {
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const { size, png } of pngEntries) {
    const entry = Buffer.alloc(16);
    entry[0] = size === 256 ? 0 : size;
    entry[1] = size === 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.png)]);
}

const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
  <rect x="13" y="13" width="230" height="230" rx="55" fill="#181715" stroke="#F4F1EA" stroke-opacity="0.18" stroke-width="3"/>
  <path d="M167.8 85.4A58.4 58.4 0 1 0 167.8 170.6" stroke="#F8F6F0" stroke-width="26.5" stroke-linecap="round"/>
  <circle cx="183" cy="128" r="12.5" fill="#20B87E"/>
</svg>`;

const assetsDir = path.join(rootDir, 'assets');
const publicDir = path.join(rootDir, 'public');
fs.mkdirSync(assetsDir, { recursive: true });
fs.mkdirSync(publicDir, { recursive: true });

const sizes = [16, 24, 32, 48, 64, 128, 192, 256, 512];
const icoSizes = new Set([16, 24, 32, 48, 64, 128, 256]);
const entries = sizes.map((size) => ({ size, png: renderIconPNG(size) }));
const icoBuffer = buildICO(entries.filter((e) => icoSizes.has(e.size)));
const png256 = entries.find((e) => e.size === 256).png;
const png192 = entries.find((e) => e.size === 192).png;
const png512 = entries.find((e) => e.size === 512).png;

fs.writeFileSync(path.join(assetsDir, 'icon.ico'), icoBuffer);
fs.writeFileSync(path.join(assetsDir, 'icon.png'), png256);
fs.writeFileSync(path.join(assetsDir, 'icon-512.png'), png512);
fs.writeFileSync(path.join(assetsDir, 'icon.svg'), svgContent, 'utf8');
fs.writeFileSync(path.join(publicDir, 'icon.png'), png256);
fs.writeFileSync(path.join(publicDir, 'icon-192.png'), png192);
fs.writeFileSync(path.join(publicDir, 'icon-512.png'), png512);
fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgContent, 'utf8');

console.log('Generated Cents "C" app icons: assets/icon.ico, assets/icon.png, public/icon.png');
