/**
 * The 3D dice scene: real polyhedra with numbers on every face, thrown onto a table. The throw is
 * a recorded rigid-body simulation (see physics.ts) that this file plays back and draws with
 * three.js on an expo-gl surface. Everything here is imperative on purpose (it owns the GL
 * context); the React side only starts and stops it.
 */
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';

import { durationOf, frameAt, simulateThrow, type DieTrack } from './physics';
import { d4CornerValues, faceLabels, polyhedron, relabel, type Vec3 } from './polyhedra';

// Droid Sans Bold, from the three.js examples (Apache License 2.0): the digits are filled shapes.
const FONT_DATA = require('three/examples/fonts/droid/droid_sans_bold.typeface.json');
let font: Font | null = null;

export interface DieSpec {
  /** 4, 6, 8, 10, 12 or 20. */
  sides: number;
  /** The face that must be on top, 1 .. sides. */
  value: number;
  /** The percentile die (10, 20 ... 00). */
  tens?: boolean;
  /** Dropped dice (the lower of two, with advantage) are drawn faded. */
  kept: boolean;
  tint: 'normal' | 'crit' | 'fumble';
}

export interface SceneColors {
  die: number;
  crit: number;
  fumble: number;
  ink: number;
  edge: number;
}

export interface SceneOptions {
  /** Skip the throw and show the dice already at rest (reduced motion). */
  instant: boolean;
  colors: SceneColors;
  onSettled?: () => void;
}

/** Circumradius of a die in world units. */
export const DIE_SIZE = 0.95;

interface Glyphs {
  /** x, y pairs, three vertices per triangle, in font units. */
  tri: number[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
const glyphCache = new Map<string, Glyphs>();

/** The filled outline of a number, triangulated. Cached per text. */
function glyphsFor(text: string): Glyphs {
  const hit = glyphCache.get(text);
  if (hit) return hit;
  font ??= new Font(FONT_DATA);
  const geometry = new THREE.ShapeGeometry(font.generateShapes(text, 1), 5);
  const p = geometry.attributes.position!;
  const index = geometry.index;
  const tri: number[] = [];
  const count = index ? index.count : p.count;
  for (let i = 0; i < count; i++) {
    const v = index ? index.getX(i) : i;
    tri.push(p.getX(v), p.getY(v));
  }
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  geometry.dispose();
  const result = { tri, minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y };
  glyphCache.set(text, result);
  return result;
}

interface DieObject {
  group: THREE.Group;
  shadow: THREE.Mesh;
  corners: THREE.Vector3[];
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
}

/** The tray size (half width, half depth) for a number of dice. */
export function trayFor(count: number): { halfX: number; halfZ: number } {
  return {
    halfX: Math.min(2.4 + 0.65 * count, 6.4),
    halfZ: Math.min(2.4 + 0.3 * count, 4),
  };
}

function buildDie(spec: DieSpec, track: DieTrack, colors: SceneColors): Omit<DieObject, 'shadow'> {
  const poly = polyhedron(spec.sides);
  const d4 = spec.sides === 4;
  const labels = d4
    ? []
    : relabel(poly, faceLabels(poly, spec.tens), track.upFace, spec.value, spec.tens);
  // The four-sided die has a number at each corner (the top one is the result).
  const corner = d4 ? d4CornerValues(track.apex, spec.value) : [];
  const fade = spec.kept ? 1 : 0.4;

  const pos: number[] = [];
  const nor: number[] = [];
  const digits: number[] = [];
  const edges: number[] = [];
  const v = (i: number): [number, number, number] => poly.vertices[i]!;

  /** Lay a number flat on a face around `at`, its top pointing along `up`. */
  const placeNumber = (
    text: string,
    n: Vec3,
    at: Vec3,
    up: Vec3,
    maxHeight: number,
    maxWidth: number,
  ) => {
    const g = glyphsFor(text);
    const gw = g.maxX - g.minX;
    const gh = g.maxY - g.minY;
    const scale = Math.min(maxHeight / gh, maxWidth / gw);
    const right: Vec3 = [
      up[1] * n[2] - up[2] * n[1],
      up[2] * n[0] - up[0] * n[2],
      up[0] * n[1] - up[1] * n[0],
    ];
    const cx = (g.minX + g.maxX) / 2;
    const cy = (g.minY + g.maxY) / 2;
    const lift = 0.006;
    const put = (x: number, y: number) => {
      const gx = (x - cx) * scale;
      const gy = (y - cy) * scale;
      digits.push(
        at[0] + n[0] * lift + right[0] * gx + up[0] * gy,
        at[1] + n[1] * lift + right[1] * gx + up[1] * gy,
        at[2] + n[2] * lift + right[2] * gx + up[2] * gy,
      );
    };
    for (let t = 0; t < g.tri.length; t += 2) put(g.tri[t]!, g.tri[t + 1]!);
    // A bar under 6 and 9 so they can be told apart upside down, like on real dice.
    if (/^[69]$|^[69]\d$|^\d[69]$/.test(text) && text.length < 3) {
      const y0 = g.minY - gh * 0.16;
      const y1 = y0 - gh * 0.07;
      const x0 = cx - gw * 0.3;
      const x1 = cx + gw * 0.3;
      for (const [x, y] of [
        [x0, y0],
        [x1, y0],
        [x0, y1],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ] as const)
        put(x, y);
    }
  };

  poly.faces.forEach((face, fi) => {
    const [a, ...rest] = face.indices;
    for (let k = 0; k + 1 < rest.length; k++) {
      for (const idx of [a!, rest[k]!, rest[k + 1]!]) {
        pos.push(...v(idx));
        nor.push(...face.normal);
      }
    }
    for (let k = 0; k < face.indices.length; k++) {
      const p = v(face.indices[k]!);
      const q = v(face.indices[(k + 1) % face.indices.length]!);
      edges.push(p[0], p[1], p[2], q[0], q[1], q[2]);
    }

    // Numbers lie flat on the face. A d4 has three, one near each corner and pointing at it.
    if (d4) {
      for (const idx of face.indices) {
        const vertex = v(idx);
        const toward: Vec3 = [
          vertex[0] - face.center[0],
          vertex[1] - face.center[1],
          vertex[2] - face.center[2],
        ];
        const l = Math.hypot(...toward);
        const at: Vec3 = [
          face.center[0] + toward[0] * 0.5,
          face.center[1] + toward[1] * 0.5,
          face.center[2] + toward[2] * 0.5,
        ];
        placeNumber(
          String(corner[idx]),
          face.normal,
          at,
          [toward[0] / l, toward[1] / l, toward[2] / l],
          face.inradius * 0.62,
          face.inradius * 0.8,
        );
      }
    } else {
      placeNumber(
        labels[fi]!.text,
        face.normal,
        face.center,
        face.up,
        face.inradius * 1.15,
        face.inradius * 1.75,
      );
    }
  });

  const bodyGeometry = new THREE.BufferGeometry();
  bodyGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bodyGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const digitGeometry = new THREE.BufferGeometry();
  digitGeometry.setAttribute('position', new THREE.Float32BufferAttribute(digits, 3));
  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));

  const tint =
    spec.tint === 'crit' ? colors.crit : spec.tint === 'fumble' ? colors.fumble : colors.die;
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.22,
    metalness: 0.15,
    transparent: fade < 1,
    opacity: fade,
  });
  const digitMaterial = new THREE.MeshBasicMaterial({
    color: colors.ink,
    side: THREE.DoubleSide,
    transparent: fade < 1,
    opacity: fade,
  });
  const edgeMaterial = new THREE.LineBasicMaterial({
    color: colors.edge,
    transparent: true,
    opacity: 0.4 * fade,
  });

  const group = new THREE.Group();
  group.add(new THREE.Mesh(bodyGeometry, bodyMaterial));
  group.add(new THREE.Mesh(digitGeometry, digitMaterial));
  group.add(new THREE.LineSegments(edgeGeometry, edgeMaterial));
  group.scale.setScalar(DIE_SIZE);

  return {
    group,
    corners: poly.vertices.map((p) => new THREE.Vector3(...p)),
    materials: [bodyMaterial, digitMaterial, edgeMaterial],
    geometries: [bodyGeometry, digitGeometry, edgeGeometry],
  };
}

export class DiceScene {
  private raf = 0;
  private disposed = false;
  private renderer: THREE.WebGLRenderer | null = null;
  private dice: DieObject[] = [];
  private shadowGeometry = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  private shadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });

  start(gl: ExpoWebGLRenderingContext, specs: DieSpec[], options: SceneOptions) {
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const canvas = {
      width,
      height,
      clientWidth: width,
      clientHeight: height,
      style: {},
      addEventListener: () => {},
      removeEventListener: () => {},
      getContext: () => gl,
    } as unknown as HTMLCanvasElement;
    // three.js refuses a context that is an instance of the global WebGLRenderingContext, and
    // expo-gl's context counts as one although it supports WebGL 2. Hide the global while the
    // renderer is built so that check does not trip.
    const g = globalThis as { WebGLRenderingContext?: unknown };
    const hidden = g.WebGLRenderingContext;
    g.WebGLRenderingContext = undefined;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl as unknown as WebGLRenderingContext,
        antialias: true,
        alpha: true,
      });
    } finally {
      g.WebGLRenderingContext = hidden;
    }
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x404060, 0.9));
    const key = new THREE.DirectionalLight(0xfff2e0, 2.4);
    key.position.set(4, 10, 6);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xa0b8ff, 0.8);
    fill.position.set(-6, 5, -3);
    scene.add(fill);

    // Throw the dice first (a recorded simulation), then play it back.
    const { halfX, halfZ } = trayFor(specs.length);
    const polys = specs.map((s) => polyhedron(s.sides));
    const tracks: DieTrack[] = simulateThrow(polys, { halfX, halfZ, size: DIE_SIZE });

    const aspect = width / height;
    const tanHalf = Math.tan((38 * Math.PI) / 360);
    const needX = halfX * 2 + 1.8;
    const needZ = halfZ * 2 + 1.8;
    const distance = Math.max(8, Math.max(needX / (2 * tanHalf * aspect), needZ / (2 * tanHalf)));
    const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 200);
    camera.position.set(0, distance * 0.95, distance * 0.3);
    camera.lookAt(0, 0, 0);

    specs.forEach((spec, i) => {
      const built = buildDie(spec, tracks[i]!, options.colors);
      const shadow = new THREE.Mesh(this.shadowGeometry, this.shadowMaterial.clone());
      shadow.position.y = 0.01;
      scene.add(shadow, built.group);
      this.dice.push({ ...built, shadow });
    });

    const begin = Date.now();
    const total = durationOf(tracks) + 0.15;
    const tmp = new THREE.Vector3();
    let settledCalled = false;

    const frame = () => {
      if (this.disposed) return;
      const t = options.instant ? total : (Date.now() - begin) / 1000;
      this.dice.forEach((die, i) => {
        const f = frameAt(tracks[i]!, t);
        die.group.position.set(f.pos[0], f.pos[1], f.pos[2]);
        die.group.quaternion.set(f.quat[0], f.quat[1], f.quat[2], f.quat[3]);
        // Height of the lowest corner above the table drives the shadow.
        let lowest = Infinity;
        for (const c of die.corners) {
          tmp.copy(c).applyQuaternion(die.group.quaternion);
          lowest = Math.min(lowest, tmp.y);
        }
        const lift = Math.max(0, f.pos[1] + lowest * DIE_SIZE);
        die.shadow.position.x = f.pos[0];
        die.shadow.position.z = f.pos[2];
        die.shadow.scale.setScalar(DIE_SIZE * 1.05 * (1 / (1 + lift * 0.3)));
        (die.shadow.material as THREE.MeshBasicMaterial).opacity = 0.34 / (1 + lift * 0.7);
      });
      renderer.render(scene, camera);
      gl.endFrameEXP();
      if (t >= total) {
        if (!settledCalled) {
          settledCalled = true;
          options.onSettled?.();
        }
        return;
      }
      this.raf = requestAnimationFrame(frame);
    };
    frame();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    for (const die of this.dice) {
      die.geometries.forEach((g) => g.dispose());
      die.materials.forEach((m) => m.dispose());
      (die.shadow.material as THREE.Material).dispose();
    }
    this.shadowGeometry.dispose();
    this.shadowMaterial.dispose();
    this.dice = [];
    this.renderer?.dispose();
    this.renderer = null;
  }
}
