import * as THREE from 'three';

/** Everything the 3D pages on the home page need. Loaded only in the browser, after the text is shown. */

const TEX_W = 1240;
const TEX_H = 1754;
const RATIO = TEX_W / TEX_H;
const FOV = 26;
const MARKS = 3;

type Rect = [x0: number, y0: number, x1: number, y1: number];
interface Printed {
  canvas: HTMLCanvasElement;
  marks: Rect[];
}
interface Pose {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  s: number;
  bend: number;
}
export interface Thread {
  from: { x: number; y: number };
  to: { x: number; y: number };
  amount: number;
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const span = (p: number, a: number, b: number) => smooth(clamp((p - a) / (b - a)));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** When each of the three matches is found, along the scroll. The text beside the pages uses the same points. */
export const MATCH_AT = [0.4, 0.54, 0.68] as const;
export const RESULT_AT = 0.84;

function print(font: string, draw: (pen: ReturnType<typeof makePen>) => void): Printed {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fdfdfb';
  g.fillRect(0, 0, TEX_W, TEX_H);
  const marks: Rect[] = [];
  draw(makePen(g, font, marks));
  return { canvas, marks };
}

function makePen(g: CanvasRenderingContext2D, font: string, marks: Rect[]) {
  const LEFT = 120;
  let y = 150;
  const text = (value: string, size: number, weight: number, color: string, x = LEFT) => {
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = color;
    g.textBaseline = 'alphabetic';
    g.fillText(value, x, y);
    return g.measureText(value).width;
  };
  return {
    gap(n: number) {
      y += n;
    },
    line(value: string, size = 40, weight = 400, color = '#30353a', mark = false, x = LEFT) {
      y += size * 1.42;
      const w = text(value, size, weight, color, x);
      if (mark) marks.push([(x - 12) / TEX_W, 1 - (y + size * 0.36) / TEX_H, (x + w + 14) / TEX_W, 1 - (y - size * 0.92) / TEX_H]);
    },
    right(value: string, size: number) {
      g.font = `400 ${size}px ${font}`;
      text(value, size, 400, '#5c646b', TEX_W - LEFT - g.measureText(value).width);
    },
    rule() {
      y += 26;
      g.fillStyle = '#c9ced2';
      g.fillRect(LEFT, y, TEX_W - LEFT * 2, 3);
      y += 14;
    },
    bullet(value: string, mark = false) {
      y += 60;
      g.fillStyle = '#30353a';
      g.beginPath();
      g.arc(LEFT + 9, y - 13, 6, 0, 7);
      g.fill();
      y -= 60;
      this.line(value, 42, 400, '#30353a', mark, LEFT + 38);
    },
  };
}

const INK = '#14181b';

const printJob = (font: string) =>
  print(font, (pen) => {
    pen.line('Job description', 38, 500, '#5c646b');
    pen.line('Java Developer', 104, 700, INK);
    pen.line('Pune. Full time.', 44, 400, '#5c646b');
    pen.rule();
    pen.gap(22);
    pen.line('What you will do', 52, 700, INK);
    pen.bullet('Build and support payment services');
    pen.bullet('Fix problems and write tests');
    pen.bullet('Work with the product team');
    pen.gap(34);
    pen.line('What you need', 52, 700, INK);
    pen.gap(12);
    pen.line('Java, 2 years or more', 54, 600, INK, true);
    pen.gap(34);
    pen.line('Spring Boot', 54, 600, INK, true);
    pen.gap(34);
    pen.line('PostgreSQL', 54, 600, INK, true);
    pen.gap(44);
    pen.line('Good to have', 52, 700, INK);
    pen.bullet('Docker');
    pen.bullet('Any cloud platform');
  });

const printResume = (font: string) =>
  print(font, (pen) => {
    pen.line('Person B', 108, 700, INK);
    pen.line('Java Developer, Pune', 46, 400, '#5c646b');
    pen.rule();
    pen.gap(20);
    pen.line('Work', 52, 700, INK);
    pen.gap(4);
    pen.line('Software Engineer, Company A', 46, 600, INK);
    pen.right('3 years', 42);
    pen.gap(10);
    pen.line('Built billing services in Java', 48, 500, INK, true);
    pen.gap(20);
    pen.line('Made 12 REST APIs with Spring Boot', 48, 500, INK, true);
    pen.gap(20);
    pen.line('Stored orders and payments in MySQL', 48, 500, INK, true);
    pen.gap(8);
    pen.bullet('Wrote unit tests for the payments page');
    pen.gap(26);
    pen.line('Project', 52, 700, INK);
    pen.bullet('Expense tracker with login and reports');
    pen.gap(26);
    pen.line('Skills', 52, 700, INK);
    pen.line('Java, Spring Boot, MySQL, Git, JUnit', 42);
    pen.gap(26);
    pen.line('Education', 52, 700, INK);
    pen.line('B.Tech, Computer Science', 42);
  });

/** Shape of a sheet that has been held: a long soft curve, and a little lift at one corner. */
function lift(u: number, v: number, bend: number) {
  const curve = (v - 0.5) * (v - 0.5) * 0.55 + Math.sin(u * 2.6 + v * 1.7) * 0.05;
  const corner = Math.pow(clamp(u + (1 - v) - 1.25), 2) * 0.9;
  return bend * (curve + corner);
}

class Sheet {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  marks: Rect[];
  private amounts = { value: new Array<number>(MARKS).fill(0) };
  private lastBend = NaN;

  constructor(printed: Printed, colors: string[], anisotropy: number) {
    this.marks = printed.marks;
    const map = new THREE.CanvasTexture(printed.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = anisotropy;
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.82, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRect = { value: printed.marks.map((r) => new THREE.Vector4(...r)) };
      shader.uniforms.uTint = { value: colors.map((c) => new THREE.Color(c)) };
      shader.uniforms.uAmount = this.amounts;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec4 uRect[${MARKS}];
          uniform vec3 uTint[${MARKS}];
          uniform float uAmount[${MARKS}];`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          for (int i = 0; i < ${MARKS}; i++) {
            vec4 r = uRect[i];
            float wobble = sin(vMapUv.x * 90.0 + float(i) * 2.0) * 0.0007;
            float inY = smoothstep(r.y - 0.001, r.y + 0.001, vMapUv.y + wobble) * (1.0 - smoothstep(r.w - 0.001, r.w + 0.001, vMapUv.y + wobble));
            float edge = mix(r.x, r.z, uAmount[i]);
            float inX = step(r.x, vMapUv.x) * (1.0 - smoothstep(edge - 0.004, edge, vMapUv.x));
            diffuseColor.rgb *= mix(vec3(1.0), uTint[i], inX * inY * step(0.001, uAmount[i]));
          }`,
        );
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(RATIO, 1, 30, 42), material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  pose(p: Pose, W: number) {
    const { mesh } = this;
    mesh.position.set(p.x * W, p.y, p.z);
    mesh.rotation.set(p.rx, p.ry, p.rz);
    mesh.scale.setScalar(p.s);
    if (Math.abs(p.bend - this.lastBend) > 0.0005 || Number.isNaN(this.lastBend)) {
      this.lastBend = p.bend;
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const uv = mesh.geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, lift(uv.getX(i), uv.getY(i), p.bend));
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    mesh.updateMatrixWorld();
  }

  setMark(i: number, amount: number) {
    this.amounts.value[i] = amount;
  }

  /** Where the left or right end of a marked line is, in the scene */
  end(i: number, side: 'left' | 'right') {
    const [x0, y0, x1, y1] = this.marks[i];
    const u = side === 'left' ? x0 : x1;
    const v = (y0 + y1) / 2;
    return new THREE.Vector3((u - 0.5) * RATIO, v - 0.5, lift(u, v, this.lastBend)).applyMatrix4(this.mesh.matrixWorld);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}

const GREEN = '#8fe3a8';
const AMBER = '#ffd07a';

const blend = (a: Pose, b: Pose, t: number): Pose => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  z: mix(a.z, b.z, t),
  rx: mix(a.rx, b.rx, t),
  ry: mix(a.ry, b.ry, t),
  rz: mix(a.rz, b.rz, t),
  s: mix(a.s, b.s, t),
  bend: mix(a.bend, b.bend, t),
});

/** Poses are in screen heights; x is a share of the screen width, from the middle. */
function poses(aspect: number) {
  if (aspect > 1.15) {
    const s = Math.min(0.74, 0.375 * aspect);
    const off = (s * RATIO * 0.5 + 0.045) / aspect;
    const mid = 0.183;
    return {
      resume: [
        { x: 0.22, y: -0.03, z: 0.12, rx: -0.2, ry: -0.62, rz: 0.12, s: 1.02, bend: 0.75 },
        { x: mid + off, y: 0, z: 0, rx: 0, ry: -0.07, rz: 0, s, bend: 0.1 },
      ],
      job: [
        { x: 0.4, y: 0.06, z: -0.5, rx: -0.1, ry: -0.95, rz: 0.2, s: 0.92, bend: 0.6 },
        { x: mid - off, y: 0, z: 0, rx: 0, ry: 0.07, rz: 0, s, bend: 0.1 },
      ],
    };
  }
  const s = Math.min(0.42, (aspect * 0.45) / RATIO);
  const y = -0.5 + s / 2 + 0.035;
  return {
    resume: [
      { x: 0.06, y: -0.27, z: 0.1, rx: -0.24, ry: -0.5, rz: 0.12, s: Math.min(0.6, aspect * 1.15), bend: 0.75 },
      { x: 0.245, y, z: 0, rx: 0, ry: -0.06, rz: 0, s, bend: 0.1 },
    ],
    job: [
      { x: 0.32, y: -0.2, z: -0.45, rx: -0.1, ry: -0.9, rz: 0.2, s: Math.min(0.55, aspect), bend: 0.6 },
      { x: -0.245, y, z: 0, rx: 0, ry: 0.06, rz: 0, s, bend: 0.1 },
    ],
  };
}

export interface PaperScene {
  /** progress: 0 to 1 along the scroll; arrive: 0 to 1 first appearance; tilt: pointer, -1 to 1 */
  render(progress: number, arrive: number, tilt: { x: number; y: number }): Thread[];
  resize(width: number, height: number): void;
  dispose(): void;
}

export function createPaperScene(canvas: HTMLCanvasElement, font: string): PaperScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 10);
  camera.position.z = 0.5 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  scene.add(new THREE.HemisphereLight('#ffffff', '#cfd8d6', 1.75));
  const key = new THREE.DirectionalLight('#fffdf9', 2.1);
  key.position.set(-1.3, 1.9, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 20;
  key.shadow.blurSamples = 18;
  key.shadow.bias = -0.0008;
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.3, bottom: -1.3, near: 0.5, far: 6 });
  scene.add(key);

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.ShadowMaterial({ color: '#0d2a24', opacity: 0.22 }));
  wall.position.z = -0.3;
  wall.receiveShadow = true;
  scene.add(wall);

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tints = [GREEN, GREEN, AMBER];
  const job = new Sheet(printJob(font), tints, aniso);
  const resume = new Sheet(printResume(font), tints, aniso);
  scene.add(job.mesh, resume.mesh);

  let width = 1;
  let height = 1;
  const toScreen = (v: THREE.Vector3) => {
    v.project(camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  };

  return {
    render(progress, arrive, tilt) {
      const aspect = width / height;
      const set = poses(aspect);
      const turn = span(progress, 0.04, 0.36);
      const jobTurn = span(progress, 0.08, 0.38);
      const inn = 1 - Math.pow(1 - arrive, 3);

      const r = blend(set.resume[0], set.resume[1], turn);
      r.y += Math.sin(turn * Math.PI) * 0.03 - (1 - inn) * 0.35;
      r.ry += (1 - inn) * -0.9 + tilt.x * mix(0.09, 0.03, turn);
      r.rx += tilt.y * mix(0.06, 0.02, turn);
      const j = blend(set.job[0], set.job[1], jobTurn);
      j.y -= (1 - inn) * 0.5;
      j.ry += tilt.x * 0.03;
      j.rx += tilt.y * 0.02;
      resume.pose(r, aspect);
      job.pose(j, aspect);
      wall.position.z = mix(-0.75, -0.12, jobTurn);

      // Reduced motion may draw a single frame, so positions must be right before the first render
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      const threads: Thread[] = [];
      MATCH_AT.forEach((at, i) => {
        const first = span(progress, at - 0.03, at + 0.02);
        const line = span(progress, at + 0.005, at + 0.06);
        const second = span(progress, at + 0.045, at + 0.1);
        job.setMark(i, first);
        resume.setMark(i, second);
        threads.push({ from: toScreen(job.end(i, 'right')), to: toScreen(resume.end(i, 'left')), amount: line });
      });
      renderer.render(scene, camera);
      return threads;
    },
    resize(w, h) {
      width = w;
      height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    dispose() {
      job.dispose();
      resume.dispose();
      wall.geometry.dispose();
      wall.material.dispose();
      renderer.dispose();
    },
  };
}
