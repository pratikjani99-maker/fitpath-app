// Builds the www/ folder used by the Android app, the iOS app and the web (PWA) version.
// Everything is bundled locally so the app works offline: no CDN fonts or scripts.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const www = path.join(root, 'www');
const nm = p => path.join(root, 'node_modules', p);
const cp = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(path.join(www, 'vendor'), { recursive: true });

// 1. vendor scripts
cp(nm('three/build/three.min.js'), path.join(www, 'vendor/three.min.js'));
cp(nm('pdfjs-dist/build/pdf.min.js'), path.join(www, 'vendor/pdf.min.js'));
cp(nm('pdfjs-dist/build/pdf.worker.min.js'), path.join(www, 'vendor/pdf.worker.min.js'));

// 2. fonts (Latin + Gujarati)
const fonts = [
  ['Inter', 'inter', 'latin', [400, 500, 600, 700]],
  ['Space Grotesk', 'space-grotesk', 'latin', [500, 600, 700]],
  ['Noto Sans Gujarati', 'noto-sans-gujarati', 'gujarati', [400, 500, 600, 700]],
];
let css = '';
for (const [family, pkg, subset, weights] of fonts) {
  for (const w of weights) {
    const file = `${pkg}-${subset}-${w}-normal.woff2`;
    cp(nm(`@fontsource/${pkg}/files/${file}`), path.join(www, 'fonts', file));
    css += `@font-face{font-family:'${family}';font-style:normal;font-weight:${w};font-display:swap;src:url(${file}) format('woff2')}\n`;
  }
}
fs.writeFileSync(path.join(www, 'fonts/fonts.css'), css);

// 3. app page
let html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const must = (from, to) => { if (!html.includes(from)) throw new Error('build: pattern not found: ' + from.slice(0, 60)); html = html.split(from).join(to); };
html = html.replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*/g, '');
html = html.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*">/, '<link rel="stylesheet" href="fonts/fonts.css">');
must('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'vendor/three.min.js');
must('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js', 'vendor/pdf.worker.min.js');
must('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js', 'vendor/pdf.min.js');
must('<meta name="theme-color" content="#14170F">',
  '<meta name="theme-color" content="#14170F">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icons/icon-192.png">\n<link rel="apple-touch-icon" href="icons/icon-192.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="FitPath">');
const tail = `<script src="firebase-config.js"></script>
<script src="vendor/firebase-app-compat.js"></script>
<script src="vendor/firebase-auth-compat.js"></script>
<script src="vendor/firebase-firestore-compat.js"></script>
<script src="native.js"></script>
<script src="sync.js"></script>
<script>if('serviceWorker' in navigator&&location.protocol==='https:'&&!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())){navigator.serviceWorker.register('sw.js').catch(()=>{})}</script>
</body>`;
const last = html.lastIndexOf('</body>');
html = html.slice(0, last) + tail + html.slice(last + 7);
fs.writeFileSync(path.join(www, 'index.html'), html);

// 4. native bridge, PWA files, privacy policy, icons
cp(path.join(root, 'src/native.js'), path.join(www, 'native.js'));
cp(path.join(root, 'src/sync.js'), path.join(www, 'sync.js'));
cp(path.join(root, 'src/firebase-config.js'), path.join(www, 'firebase-config.js'));
for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js']) cp(path.join(root, 'node_modules/firebase', f), path.join(www, 'vendor', f));
cp(path.join(root, 'src/dashboard.html'), path.join(www, 'dashboard/index.html'));
cp(path.join(root, 'src/privacy.html'), path.join(www, 'privacy.html'));
for (const f of fs.readdirSync(path.join(root, 'assets/pwa'))) cp(path.join(root, 'assets/pwa', f), path.join(www, 'icons', f));
fs.writeFileSync(path.join(www, 'manifest.webmanifest'), JSON.stringify({
  name: 'FitPath – personal fitness', short_name: 'FitPath', start_url: './', scope: './', display: 'standalone',
  background_color: '#F4F5EF', theme_color: '#14170F', lang: 'en', description: 'Daily workouts, yoga, pranayama, step counting and diet – in English and Gujarati.',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 2));
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(path.relative(www, p).split(path.sep).join('/')); } })(www);
const version = 'fitpath-' + Date.now();
fs.writeFileSync(path.join(www, 'sw.js'), `const C='${version}';const F=${JSON.stringify(['./', ...files.filter(f => f !== 'sw.js')])};
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
`);
console.log(`www built: ${files.length + 1} files`);
