/** @jest-environment node */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..', '..');
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;

function png(file: string) {
  const buf = fs.readFileSync(path.join(root, file));
  const isPng = buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  return { isPng, width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

/** Every image path mentioned in the config. */
function referencedImages(): string[] {
  const found: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string' && /^\.\/assets\/.+\.(png|jpg)$/.test(v)) found.push(v.slice(2));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(app);
  return [...new Set(found)];
}

describe('app icon and splash', () => {
  it('every image the app config refers to exists and is a PNG', () => {
    const images = referencedImages();
    expect(images.length).toBeGreaterThanOrEqual(5);
    for (const file of images) {
      expect(fs.existsSync(path.join(root, file))).toBe(true);
      expect(png(file).isPng).toBe(true);
    }
  });

  it('the icon and the adaptive icon layers are 1024 x 1024 squares', () => {
    for (const file of [
      app.icon,
      app.android.adaptiveIcon.foregroundImage,
      app.android.adaptiveIcon.backgroundImage,
      app.android.adaptiveIcon.monochromeImage,
    ]) {
      const { width, height } = png(file.slice(2));
      expect([width, height]).toEqual([1024, 1024]);
    }
  });

  it('is not the Expo template artwork any more', () => {
    const leftovers = fs.readdirSync(path.join(root, 'assets', 'images'));
    for (const name of leftovers)
      expect(name).not.toMatch(/react-logo|expo-logo|expo-badge|tutorial|logo-glow/);
    expect(fs.existsSync(path.join(root, 'assets', 'expo.icon'))).toBe(false);
    // The drawing is generated from scripts/make-icons.ts, so the icon has real content.
    expect(png('assets/images/icon.png').bytes).toBeGreaterThan(5_000);
  });

  it('has a light and a dark splash', () => {
    const splash = app.plugins.find(
      (p: unknown) => Array.isArray(p) && p[0] === 'expo-splash-screen',
    )[1];
    expect(splash.backgroundColor).toBe('#FBF7F2');
    expect(splash.dark.backgroundColor).toBe('#161211');
    expect(fs.existsSync(path.join(root, splash.image.slice(2)))).toBe(true);
  });
});
