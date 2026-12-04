/**
 * The 3D dice scene: real polyhedra with numbers on every face, thrown onto a table and lit like
 * the real thing. Drawn with three.js on an expo-gl surface. Everything here is imperative on
 * purpose (it owns the GL context); the React side only starts and stops it.
 */
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';

import { strokeTriangles, textStrokes, textWidth } from './glyphs';
import { layout, poseAt, THROW_SECONDS, type Throw } from './motion';
import { faceFor, faceLabels, polyhedron } from './polyhedra';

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

const SIZE = 0.95;
const UP = new THREE.Vector3(0, 1, 0);

interface DieObject {
  group: THREE.Group;
  shadow: THREE.Mesh;
  throwing: Throw;
  corners: THREE.Vector3[];
  final: THREE.Quaternion;
  axis: THREE.Vector3;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function buildDie(spec: DieSpec, colors: SceneColors): Omit<DieObject, 'throwing' | 'shadow'> {
  const poly = polyhedron(spec.sides);
  const labels = faceLabels(poly, spec.tens);
  const target = poly.faces[faceFor(labels, spec.value)]!;
  const fade = spec.kept ? 1 : 0.4;

  const pos: number[] = [];
  const nor: number[] = [];
  const digits: number[] = [];
  const edges: number[] = [];
  const v = (i: number): [number, number, number] => poly.vertices[i]!;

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
    // The number: stroke triangles in the plane of the face, top pointing to a corner.
    const text = labels[fi]!.text;
    const strokes = textStrokes(text);
    const width = textWidth(text);
    const height = Math.min(face.inradius * 1.25, (face.inradius * 1.9) / width);
    const tri = strokeTriangles(strokes, 0.16);
    const n = face.normal;
    const up = face.up;
    const right: [number, number, number] = [
      up[1] * n[2] - up[2] * n[1],
      up[2] * n[0] - up[0] * n[2],
      up[0] * n[1] - up[1] * n[0],
    ];
    const lift = 0.004;
    for (let t = 0; t < tri.length; t += 2) {
      const gx = tri[t]! * height;
      const gy = tri[t + 1]! * height;
      digits.push(
        face.center[0] + n[0] * lift + right[0] * gx + up[0] * gy,
        face.center[1] + n[1] * lift + right[1] * gx + up[1] * gy,
        face.center[2] + n[2] * lift + right[2] * gx + up[2] * gy,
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
    roughness: 0.3,
    metalness: 0.2,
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
    opacity: 0.55 * fade,
  });

  const group = new THREE.Group();
  group.add(new THREE.Mesh(bodyGeometry, bodyMaterial));
  group.add(new THREE.Mesh(digitGeometry, digitMaterial));
  group.add(new THREE.LineSegments(edgeGeometry, edgeMaterial));
  group.scale.setScalar(SIZE);

  // Resting orientation: the chosen face up, turned by a random amount about the vertical.
  const n = new THREE.Vector3(...target.normal);
  const final = new THREE.Quaternion()
    .setFromUnitVectors(n, UP)
    .premultiply(new THREE.Quaternion().setFromAxisAngle(UP, rand(0, Math.PI * 2)));

  return {
    group,
    corners: poly.vertices.map((p) => new THREE.Vector3(...p)),
    final,
    axis: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(),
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
    scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(4, 10, 6);
    scene.add(sun);

    const perRow = 4;
    const spacing = 2.5;
    const spots = layout(specs.length, perRow, spacing);
    const rows = Math.ceil(specs.length / perRow);
    const cols = Math.min(perRow, specs.length);
    const extentX = (cols - 1) * spacing + 2.8;
    const extentZ = (rows - 1) * spacing + 2.8;
    const aspect = width / height;
    const tanHalf = Math.tan((38 * Math.PI) / 360);
    const distance = Math.max(
      8,
      Math.max(extentX / (2 * tanHalf * aspect), extentZ / (2 * tanHalf)) * 1.2 + 1.5,
    );
    const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 200);
    camera.position.set(0, distance * 0.93, distance * 0.37);
    camera.lookAt(0, 0, 0);

    specs.forEach((spec, i) => {
      const built = buildDie(spec, options.colors);
      const shadow = new THREE.Mesh(this.shadowGeometry, this.shadowMaterial.clone());
      shadow.position.y = 0.01;
      scene.add(shadow, built.group);
      const to = spots[i]!;
      this.dice.push({
        ...built,
        shadow,
        throwing: {
          from: [-extentX / 2 - 6, rand(-extentZ / 2 - 1, extentZ / 2)],
          to,
          delay: i * 0.09,
          axis: [built.axis.x, built.axis.y, built.axis.z],
          turns: rand(2, 3.5) * (Math.random() < 0.5 ? -1 : 1),
          bounce: rand(2.2, 3),
        },
      });
    });

    const begin = Date.now();
    const total = THROW_SECONDS + specs.length * 0.09 + 0.1;
    const tmp = new THREE.Vector3();
    const spin = new THREE.Quaternion();
    let settledCalled = false;

    const frame = () => {
      if (this.disposed) return;
      const t = options.instant ? total : (Date.now() - begin) / 1000;
      for (const die of this.dice) {
        const pose = poseAt(die.throwing, t);
        spin.setFromAxisAngle(die.axis, pose.spin);
        die.group.quaternion.copy(spin).multiply(die.final);
        // Rest the lowest corner on the table (plus the bounce height) so it never sinks in.
        let lowest = Infinity;
        for (const c of die.corners) {
          tmp.copy(c).applyQuaternion(die.group.quaternion);
          lowest = Math.min(lowest, tmp.y);
        }
        const y = pose.lift - lowest * SIZE;
        die.group.position.set(pose.x, y, pose.z);
        die.shadow.position.x = pose.x;
        die.shadow.position.z = pose.z;
        const high = Math.max(0, pose.lift);
        die.shadow.scale.setScalar(SIZE * 1.05 * (1 / (1 + high * 0.35)));
        (die.shadow.material as THREE.MeshBasicMaterial).opacity = 0.32 / (1 + high * 0.8);
      }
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
