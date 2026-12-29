import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const apkPath = path.join(rootDir, 'release', 'Cents-Android.apk');
const PORT = 5188;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.apk': 'application/vnd.android.package-archive',
};

function getLanIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

const server = http.createServer((req, res) => {
  const rawUrl = (req.url || '/').split('?')[0];

  // Direct wireless APK download endpoint for OPPO A78 5G!
  if (rawUrl === '/download-apk' && fs.existsSync(apkPath)) {
    const stat = fs.statSync(apkPath);
    res.writeHead(200, {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Disposition': 'attachment; filename="Cents-Android.apk"',
      'Content-Length': stat.size,
    });
    fs.createReadStream(apkPath).pipe(res);
    return;
  }

  const relPath = rawUrl === '/' ? '/index.html' : rawUrl;
  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(distDir, safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLanIPs();
  console.log('\n========================================================');
  console.log('  Cents Mobile Hub — Ready for your OPPO A78 5G');
  console.log('========================================================');
  if (ips.length === 0) {
    console.log(`  Local URL: http://localhost:${PORT}`);
  } else {
    for (const ip of ips) {
      console.log(`  1. Open Web/PWA on Phone : http://${ip}:${PORT}`);
      if (fs.existsSync(apkPath)) {
        console.log(`  2. Download Android APK  : http://${ip}:${PORT}/download-apk`);
      }
    }
  }
  console.log('  (Make sure laptop & OPPO A78 5G are on the same Wi-Fi)');
  console.log('========================================================\n');
});
