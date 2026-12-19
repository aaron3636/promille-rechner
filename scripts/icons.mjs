// Generates the app icons into public/: an SVG (also the favicon) and PNGs.
// The PNGs are committed, so this only runs when the icon changes:
//   npm install --no-save sharp && npm run icons
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BG = '#15130f';
const BEER = '#eab308';
const FOAM = '#f1ede4';

/** A beer glass with foam and a handle, centered in a 512 × 512 box. */
function glass(scale = 1) {
  const s = scale;
  // drawn around the center (256, 256), then scaled
  return `<g transform="translate(256 256) scale(${s}) translate(-256 -256)">
    <path d="M318 214h30a50 50 0 0 1 50 50v56a50 50 0 0 1-50 50h-30" fill="none" stroke="${FOAM}" stroke-width="30" stroke-linejoin="round"/>
    <path d="M124 176h214l-16 228a30 30 0 0 1-30 28H170a30 30 0 0 1-30-28z" fill="${BEER}"/>
    <path d="M168 248v130M212 248v150M256 248v150M296 248v130" stroke="#c99606" stroke-width="10" stroke-linecap="round" opacity=".55"/>
    <g fill="${FOAM}"><circle cx="162" cy="174" r="40"/><circle cx="222" cy="142" r="50"/><circle cx="284" cy="136" r="46"/><circle cx="326" cy="170" r="40"/><rect x="122" y="164" width="244" height="52" rx="26"/></g>
  </g>`;
}

const svg = ({ rounded, scale }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512"${rounded ? ' rx="112"' : ''} fill="${BG}"/>${glass(scale)}</svg>`;

const out = new URL('../public/', import.meta.url);
const any = svg({ rounded: true, scale: 1 });
const full = svg({ rounded: false, scale: 0.9 }); // iOS rounds the corners itself
const maskable = svg({ rounded: false, scale: 0.72 }); // inside the 80 % safe zone

await writeFile(new URL('favicon.svg', out), any + '\n');
const png = (src, size, name) => sharp(Buffer.from(src)).resize(size, size).png({ compressionLevel: 9 }).toFile(new URL(name, out).pathname);
await png(any, 192, 'pwa-192.png');
await png(any, 512, 'pwa-512.png');
await png(maskable, 512, 'pwa-maskable-512.png');
await png(full, 180, 'apple-touch-icon-180.png');
console.log('Icons written to public/');
