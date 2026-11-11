/**
 * npm run icons
 * Draws the app icon, the Android adaptive icon layers and the splash image from one drawing of the
 * treasure-chest "mimic" and writes the PNGs into assets/images. Own artwork, made for this app.
 */
import { Resvg } from '@resvg/resvg-js';
import fs from 'fs';
import path from 'path';

const out = path.join(__dirname, '..', 'assets', 'images');

const C = {
  ink: '#1F1A17',
  crimson: '#8E1B2F',
  crimsonDark: '#5E1020',
  gold: '#E0B34F',
  goldDark: '#B8892B',
  cream: '#FBF7F2',
  tongue: '#E0566B',
  mouth: '#2A0A12',
};

/** The chest, drawn in a 1024 x 1024 box; the artwork sits between about 190 and 840. */
function chest(mono: boolean): string {
  // In the monochrome version every shape is white and every line and hole is black; the filter
  // below turns brightness into transparency, so the black parts become cut-outs.
  const fill = (color: string) => (mono ? '#FFFFFF' : color);
  const ink = mono ? '#000000' : C.ink;
  const mouth = mono ? '#000000' : C.mouth;
  const stroke = ink;
  const sw = 16;
  const teeth = (y: number, dir: 1 | -1, count: number, x0: number, x1: number) => {
    const w = (x1 - x0) / count;
    return Array.from({ length: count }, (_, i) => {
      const x = x0 + i * w;
      const tip = y + dir * 62;
      return `<path d="M${x} ${y} L${x + w / 2} ${tip} L${x + w} ${y} Z" fill="${fill(C.cream)}" stroke="${stroke}" stroke-width="${sw * 0.6}" stroke-linejoin="round"/>`;
    }).join('');
  };
  return `
  <g stroke-linejoin="round" stroke-linecap="round"${mono ? ' filter="url(#lum)"' : ''}>
    <!-- open lid -->
    <path d="M222 470 L262 318 Q512 232 762 318 L802 470 Z" fill="${fill(C.crimson)}" stroke="${stroke}" stroke-width="${sw}"/>
    <path d="M300 330 Q512 268 724 330" fill="none" stroke="${fill(C.crimsonDark)}" stroke-width="${mono ? 0 : 10}" opacity="0.55"/>
    <!-- gold bands on the lid -->
    <path d="M318 340 L304 470 L372 470 L378 322 Z" fill="${fill(C.gold)}" stroke="${stroke}" stroke-width="${sw * 0.75}"/>
    <path d="M706 340 L720 470 L652 470 L646 322 Z" fill="${fill(C.gold)}" stroke="${stroke}" stroke-width="${sw * 0.75}"/>
    <!-- mouth -->
    <rect x="236" y="458" width="552" height="82" fill="${mouth}"/>
    <!-- upper teeth (hang from the lid) -->
    ${teeth(468, 1, 7, 262, 762)}
    <!-- body -->
    <path d="M228 530 L796 530 L784 782 Q784 800 766 800 L258 800 Q240 800 240 782 Z" fill="${fill(C.crimson)}" stroke="${stroke}" stroke-width="${sw}"/>
    <!-- lower teeth (rise from the body) -->
    ${teeth(534, -1, 7, 262, 762)}
    <!-- gold bands on the body -->
    <path d="M300 534 L296 800 L364 800 L368 534 Z" fill="${fill(C.gold)}" stroke="${stroke}" stroke-width="${sw * 0.75}"/>
    <path d="M724 534 L728 800 L660 800 L656 534 Z" fill="${fill(C.gold)}" stroke="${stroke}" stroke-width="${sw * 0.75}"/>
    <!-- tongue -->
    <path d="M436 540 Q438 676 512 690 Q586 676 588 540 Z" fill="${fill(C.tongue)}" stroke="${stroke}" stroke-width="${sw * 0.8}"/>
    ${mono ? '' : `<path d="M512 548 L512 640" stroke="${C.crimsonDark}" stroke-width="8" opacity="0.6"/>`}
    <!-- eyes -->
    <circle cx="428" cy="392" r="38" fill="${C.gold}" stroke="${stroke}" stroke-width="${sw * 0.7}"/>
    <circle cx="596" cy="392" r="38" fill="${C.gold}" stroke="${stroke}" stroke-width="${sw * 0.7}"/>
    <circle cx="438" cy="398" r="15" fill="${ink}"/>
    <circle cx="586" cy="398" r="15" fill="${ink}"/>
  </g>`;
}

const lumToAlpha = `<defs><filter id="lum" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.2126 0.7152 0.0722 0 0"/></filter></defs>`;

const wrap = (body: string, size = 1024) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${lumToAlpha}${body}</svg>`;

const scaled = (inner: string, scale: number) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${inner}</g>`;

const gradient = `
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%">
      <stop offset="0" stop-color="#4A1522"/>
      <stop offset="1" stop-color="#1F0A10"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>`;

const files: Record<string, string> = {
  // Store / legacy icon: full square, the system applies the mask.
  'icon.png': wrap(`${gradient}${scaled(chest(false), 1.18)}`),
  // Adaptive icon layers: only the middle two thirds stay visible after masking.
  'android-icon-foreground.png': wrap(scaled(chest(false), 0.72)),
  'android-icon-background.png': wrap(gradient),
  'android-icon-monochrome.png': wrap(scaled(chest(true), 0.72)),
  // Splash: the chest on a transparent background (the colour comes from app.json).
  'splash-icon.png': wrap(scaled(chest(false), 0.9)),
  'favicon.png': wrap(`${gradient}${scaled(chest(false), 1.18)}`, 1024),
};

function render(svg: string, width: number): Buffer {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
}

fs.mkdirSync(out, { recursive: true });
for (const [name, svg] of Object.entries(files)) {
  const width = name === 'favicon.png' ? 96 : 1024;
  fs.writeFileSync(path.join(out, name), render(svg, width));
  console.log('wrote', name);
}
