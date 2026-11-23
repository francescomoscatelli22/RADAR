// Disegna l'icona dell'app (lo stesso radar della schermata iniziale) e produce tutti i file:
// public/icons/icon.svg, icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
// e src/app/favicon.ico.
// Uso: node scripts/make-icons.mjs
// La geometria (raggio 138,5, scia, tacche, posizione dei puntini) è quella di
// src/components/splash/Splash.tsx: se cambi il radar là, rifai le icone qui.

import { writeFileSync } from "node:fs";
import sharp from "sharp";

const C = 150;
const R = 138.5;
const BG = "#141414";
const CREAM = "#fffdf5";
const YELLOW = "#ffd93d";
const ARM = -45;

const polar = (r, deg) => {
  const rad = (deg * Math.PI) / 180;
  return [+(C + r * Math.cos(rad)).toFixed(2), +(C + r * Math.sin(rad)).toFixed(2)];
};

// scia: 24 spicchi da 4° sempre più trasparenti
const trail = Array.from({ length: 24 }, (_, k) => {
  const op = (0.4 * Math.pow(1 - k / 24, 2.2)).toFixed(3);
  const [ax, ay] = polar(R, ARM - 4 * (k + 1));
  const [bx, by] = polar(R, ARM - 4 * k);
  return `<path d="M${C} ${C}L${ax} ${ay}A${R} ${R} 0 0 1 ${bx} ${by}Z" fill="${YELLOW}" opacity="${op}"/>`;
}).join("");

// tacche: gialle ogni 30°, crema medie ogni 10°, fini ogni 5° (più spesse che nell'app: l'icona è piccola)
const ticks = Array.from({ length: 72 }, (_, k) => {
  const deg = k * 5;
  const major = deg % 30 === 0;
  const mid = deg % 10 === 0;
  const len = major ? 16 : mid ? 10 : 6;
  const [x1, y1] = polar(R, deg - 90);
  const [x2, y2] = polar(R - len, deg - 90);
  const stroke = major ? YELLOW : CREAM;
  const op = major ? 1 : mid ? 0.6 : 0.4;
  const w = major ? 3.4 : mid ? 2.2 : 1.6;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
}).join("");

// puntini: stessi posti dello splash (raggio, angolo), colori delle card
const blips = [
  { r: 67, a: -141, color: "#ff6b5e" },
  { r: 58, a: 31, color: "#8fb7ff" },
  { r: 92, a: 90, color: "#7ee7a8" },
  { r: 114, a: -22, color: "#ffb36b" },
]
  .map(({ r, a, color }) => {
    const [x, y] = polar(r, a);
    return (
      `<circle cx="${x}" cy="${y}" r="16" fill="${color}" opacity="0.22"/>` +
      `<circle cx="${x}" cy="${y}" r="9" fill="${color}"/>`
    );
  })
  .join("");

const [tipX, tipY] = polar(R, ARM);

// scale = ingrandimento del radar nel quadrato 512 (il maschera tonda delle icone "maskable" taglia oltre il 40%)
const radar = (scale) => `
  <rect width="512" height="512" fill="${BG}"/>
  <g transform="translate(256 256) scale(${scale}) translate(${-C} ${-C})">
    <circle cx="${C}" cy="${C}" r="${R + 7.5}" fill="${CREAM}" fill-opacity="0.05"/>
    <circle cx="${C}" cy="${C}" r="${R}" fill="#0d0d0d"/>
    <g stroke="${CREAM}" stroke-width="1.6" opacity="0.28">
      <line x1="${C - R}" y1="${C}" x2="${C + R}" y2="${C}"/>
      <line x1="${C}" y1="${C - R}" x2="${C}" y2="${C + R}"/>
    </g>
    <g fill="none" stroke="${CREAM}" stroke-width="1.8" opacity="0.28">
      <circle cx="${C}" cy="${C}" r="${R / 4}"/>
      <circle cx="${C}" cy="${C}" r="${R / 2}"/>
      <circle cx="${C}" cy="${C}" r="${(R * 3) / 4}"/>
    </g>
    <circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="${CREAM}" stroke-opacity="0.65" stroke-width="3"/>
    <circle cx="${C}" cy="${C}" r="${R + 7.5}" fill="none" stroke="${CREAM}" stroke-opacity="0.2" stroke-width="1.4"/>
    ${ticks}
    ${trail}
    <line x1="${C}" y1="${C}" x2="${tipX}" y2="${tipY}" stroke="${YELLOW}" stroke-opacity="0.3" stroke-width="10" stroke-linecap="round"/>
    <line x1="${C}" y1="${C}" x2="${tipX}" y2="${tipY}" stroke="${YELLOW}" stroke-width="3.6" stroke-linecap="round"/>
    ${blips}
    <circle cx="${C}" cy="${C}" r="11" fill="${YELLOW}" opacity="0.28"/>
    <circle cx="${C}" cy="${C}" r="6.5" fill="${YELLOW}"/>
  </g>`;

const svg = (scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${radar(scale)}\n</svg>\n`;

const ANY = 1.6; // icona normale: il radar riempie quasi tutto il quadrato
const MASK = 1.36; // icona "maskable": il radar sta nella zona sicura (cerchio al 40%)

const png = (scale, size) => sharp(Buffer.from(svg(scale))).resize(size, size).png().toBuffer();

writeFileSync("public/icons/icon.svg", svg(ANY));
writeFileSync("public/icons/icon-512.png", await png(ANY, 512));
writeFileSync("public/icons/icon-192.png", await png(ANY, 192));
writeFileSync("public/icons/icon-maskable-512.png", await png(MASK, 512));
writeFileSync("public/icons/apple-touch-icon.png", await png(ANY, 180));

// favicon.ico: contiene direttamente dei PNG (16, 32, 48 px)
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(ANY, s)));
const head = Buffer.alloc(6);
head.writeUInt16LE(1, 2); // tipo: icona
head.writeUInt16LE(sizes.length, 4);
let offset = 6 + 16 * sizes.length;
const dir = sizes.map((s, i) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(s, 0);
  e.writeUInt8(s, 1);
  e.writeUInt16LE(1, 4); // piani
  e.writeUInt16LE(32, 6); // bit per pixel
  e.writeUInt32LE(images[i].length, 8);
  e.writeUInt32LE(offset, 12);
  offset += images[i].length;
  return e;
});
writeFileSync("src/app/favicon.ico", Buffer.concat([head, ...dir, ...images]));

console.log("Icone rifatte.");
