import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import rceditPkg from 'rcedit';
const rcedit = typeof rceditPkg === 'function' ? rceditPkg : rceditPkg.rcedit;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const electronDistDir = path.join(rootDir, 'node_modules', 'electron', 'dist');
const iconPath = path.join(rootDir, 'assets', 'icon.ico');
const releaseAppDir = path.join(rootDir, 'release', 'Cents-win32-x64');

async function buildStandaloneExe() {
  if (!fs.existsSync(iconPath)) {
    throw new Error(`Missing icon at ${iconPath}. Run node scripts/generate-icon.mjs first.`);
  }
  if (!fs.existsSync(path.join(electronDistDir, 'electron.exe'))) {
    throw new Error(`Missing local Electron runtime at ${electronDistDir}.`);
  }
  if (!fs.existsSync(path.join(rootDir, 'dist', 'index.html'))) {
    throw new Error('Missing built UI in dist/. Run npm run build:web first.');
  }

  console.log('Assembling standalone Cents Windows application...');
  let exeLocked = false;
  const existingExe = path.join(releaseAppDir, 'Cents.exe');
  if (fs.existsSync(releaseAppDir)) {
    try {
      fs.rmSync(releaseAppDir, { recursive: true, force: true });
    } catch {
      exeLocked = fs.existsSync(existingExe);
      console.log('Cents.exe is currently open; hot-updating resources/app bundle in place...');
    }
  }

  if (!exeLocked) {
    fs.mkdirSync(releaseAppDir, { recursive: true });
    fs.cpSync(electronDistDir, releaseAppDir, { recursive: true });
    const defaultAsar = path.join(releaseAppDir, 'resources', 'default_app.asar');
    if (fs.existsSync(defaultAsar)) {
      fs.rmSync(defaultAsar, { force: true });
    }
  }

  const appResourceDir = path.join(releaseAppDir, 'resources', 'app');
  if (fs.existsSync(appResourceDir)) {
    fs.rmSync(appResourceDir, { recursive: true, force: true });
  }
  fs.mkdirSync(appResourceDir, { recursive: true });

  const runtimePkg = {
    name: 'cents',
    productName: 'Cents',
    version: '1.0.0',
    description: 'Cents — Animated Personal Expense, Income & Transfer Desktop App',
    main: 'electron/main.cjs',
  };
  fs.writeFileSync(
    path.join(appResourceDir, 'package.json'),
    JSON.stringify(runtimePkg, null, 2),
    'utf8'
  );

  fs.cpSync(path.join(rootDir, 'electron'), path.join(appResourceDir, 'electron'), {
    recursive: true,
  });
  fs.cpSync(path.join(rootDir, 'dist'), path.join(appResourceDir, 'dist'), {
    recursive: true,
  });
  fs.cpSync(path.join(rootDir, 'assets'), path.join(appResourceDir, 'assets'), {
    recursive: true,
  });

  const centsExe = path.join(releaseAppDir, 'Cents.exe');
  if (!exeLocked) {
    const rawExe = path.join(releaseAppDir, 'electron.exe');
    fs.renameSync(rawExe, centsExe);

    console.log('Embedding Cents "C" icon and executable metadata into Cents.exe...');
    await rcedit(centsExe, {
      icon: iconPath,
      'file-version': '1.0.0',
      'product-version': '1.0.0',
      'version-string': {
        CompanyName: 'Cents',
        FileDescription: 'Cents — Expense & Money Flow Tracker',
        ProductName: 'Cents',
        InternalName: 'Cents',
        OriginalFilename: 'Cents.exe',
      },
    });
  }

  console.log(`Packaged standalone desktop executable: ${centsExe}`);
}

buildStandaloneExe().catch((err) => {
  console.error('Packaging failed:', err);
  process.exit(1);
});
