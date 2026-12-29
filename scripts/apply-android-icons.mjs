import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const resDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'res');

if (!fs.existsSync(resDir)) {
  console.log('Android project res/ not found yet; skipping icon injection.');
  process.exit(0);
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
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

function sdOpenArcC(px, py, cx, cy, R, th, gapAngle) {
  const dx = px - cx;
  const dy = py - cy;
  const angle = Math.atan2(Math.abs(dy), dx);
  if (angle > gapAngle) {
    return Math.abs(Math.hypot(dx, dy) - R) - th;
  }
  const capX = R * Math.cos(gapAngle);
  const capY = R * Math.sin(gapAngle);
  return Math.hypot(dx - capX, Math.abs(dy) - capY) - th;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function renderAndroidIcon(size, { foregroundOnly = false, roundMask = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 3;
  const total = samples * samples;
  // Adaptive foreground uses middle 66% safe zone (108dp canvas -> 72dp visible)
  const scale = foregroundOnly ? 0.64 : 0.92;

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

          if (roundMask && Math.hypot(nx - 0.5, ny - 0.5) > 0.485) {
            continue;
          }

          let r = 24;
          let g = 23;
          let b = 21;
          let a = foregroundOnly ? 0 : 1;

          const lx = 0.5 + (nx - 0.5) / scale;
          const ly = 0.5 + (ny - 0.5) / scale;

          const cDist = sdOpenArcC(lx, ly, 0.49, 0.5, 0.235, 0.055, 0.82);
          const dotDist = Math.hypot(lx - 0.715, ly - 0.5) - 0.05;

          if (cDist < 0.005) {
            const cov = clamp01(0.5 - cDist / 0.008);
            if (foregroundOnly) {
              r = 248;
              g = 246;
              b = 240;
              a = Math.max(a, cov);
            } else {
              r = r + (248 - r) * cov;
              g = g + (246 - g) * cov;
              b = b + (240 - b) * cov;
            }
          }

          if (dotDist < 0.005) {
            const cov = clamp01(0.5 - dotDist / 0.008);
            if (foregroundOnly) {
              r = 32;
              g = 184;
              b = 126;
              a = Math.max(a, cov);
            } else {
              r = r + (32 - r) * cov;
              g = g + (184 - g) * cov;
              b = b + (126 - b) * cov;
            }
          }

          accR += r * a;
          accG += g * a;
          accB += b * a;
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

const densities = [
  { folder: 'mipmap-mdpi', launcher: 48, fg: 108 },
  { folder: 'mipmap-hdpi', launcher: 72, fg: 162 },
  { folder: 'mipmap-xhdpi', launcher: 96, fg: 216 },
  { folder: 'mipmap-xxhdpi', launcher: 144, fg: 324 },
  { folder: 'mipmap-xxxhdpi', launcher: 192, fg: 432 },
];

for (const d of densities) {
  const dir = path.join(resDir, d.folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'ic_launcher.png'), renderAndroidIcon(d.launcher));
  fs.writeFileSync(
    path.join(dir, 'ic_launcher_round.png'),
    renderAndroidIcon(d.launcher, { roundMask: true })
  );
  fs.writeFileSync(
    path.join(dir, 'ic_launcher_foreground.png'),
    renderAndroidIcon(d.fg, { foregroundOnly: true })
  );
}

// Set adaptive launcher background to warm Sumi Ink #181715 & status bar to warm paper #F4F1EA with dark status icons!
const bgXmlPath = path.join(resDir, 'values', 'ic_launcher_background.xml');
fs.mkdirSync(path.dirname(bgXmlPath), { recursive: true });
fs.writeFileSync(
  bgXmlPath,
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#181715</color>
</resources>
`,
  'utf8'
);

const stylesXmlPath = path.join(resDir, 'values', 'styles.xml');
if (fs.existsSync(stylesXmlPath)) {
  let xml = fs.readFileSync(stylesXmlPath, 'utf8');
  if (!xml.includes('android:statusBarColor')) {
    xml = xml.replace(
      /<style name="AppTheme\.NoActionBar"[^>]*>/,
      `$&\n        <item name="android:statusBarColor">#F4F1EA</item>\n        <item name="android:windowLightStatusBar">true</item>\n        <item name="android:navigationBarColor">#F4F1EA</item>`
    );
    fs.writeFileSync(stylesXmlPath, xml, 'utf8');
  }
}

console.log('Applied Cents "C" adaptive Android launcher icons & ColorOS status-bar theme.');
