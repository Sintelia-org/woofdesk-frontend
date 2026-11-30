import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

export type SalonMood = "idle" | "shy" | "sad" | "happy";
type Rgb = [number, number, number];
export type SalonPalette = Record<
  "neutral" | "ink" | "primary" | "secondary" | "base" | "accent" | "tongue",
  Rgb
>;
export type Salon = {
  setStep: (step: number) => void;
  setMood: (mood: SalonMood) => void;
  dispose: () => void;
};
type Vec3 = [number, number, number];

// 8×8 Bayer matrix for the ordered dither.
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36,
  14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23,
  61, 29, 53, 21,
];
const FRAME_MS = 1000 / 30;
const PALETTE_SIZE = 10;

const mixRgb = (left: Rgb, right: Rgb, amount: number): Rgb => [
  left[0] + (right[0] - left[0]) * amount,
  left[1] + (right[1] - left[1]) * amount,
  left[2] + (right[2] - left[2]) * amount,
];
const toColor = (rgb: Rgb) =>
  new THREE.Color().setRGB(
    rgb[0] / 255,
    rgb[1] / 255,
    rgb[2] / 255,
    THREE.SRGBColorSpace,
  );
const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);
const damp = (current: number, target: number, rate: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

// The scene renders to a low-resolution target; this pass adds the moving
// background, the pointer glow and click ripples, then dithers every pixel to
// the nearest theme color through the Bayer matrix.
const ditherShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uScene;
    uniform sampler2D uBayer;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec3 uMouse;
    uniform vec3 uRipples[4];
    uniform vec3 uPalette[${PALETTE_SIZE}];
    uniform float uFade;
    uniform float uSpread;
    varying vec2 vUv;

    vec3 toSrgb(vec3 color) {
      return mix(
        color * 12.92,
        1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055,
        step(0.0031308, color)
      );
    }

    void main() {
      vec2 px = gl_FragCoord.xy;
      float ny = 1.0 - vUv.y;
      float wave =
        sin(vUv.x * 7.0 + uTime * 0.6 + sin(ny * 4.0 + uTime * 0.4) * 1.6) +
        sin(ny * 10.0 - uTime * 0.5 + sin(vUv.x * 3.0 - uTime * 0.3) * 2.0);
      float light = 0.02 + (wave * 0.25 + 0.5) * 0.15;
      float radius = max(uRes.x, uRes.y) * 0.16;
      if (uMouse.z > 0.5) {
        float distanceToMouse = distance(px, uMouse.xy) / radius;
        if (distanceToMouse < 1.0) light += pow(1.0 - distanceToMouse, 2.0) * 0.38;
      }
      for (int index = 0; index < 4; index++) {
        vec3 ripple = uRipples[index];
        if (ripple.z >= 0.0) {
          float ring = abs(distance(px, ripple.xy) - ripple.z * radius * 2.2);
          if (ring < 3.0) light += (1.0 - ring / 3.0) * 0.35 * (1.0 - ripple.z / 1.6);
        }
      }
      vec3 background = light < 0.3
        ? mix(uPalette[0], uPalette[1], light / 0.3)
        : mix(uPalette[1], uPalette[2], clamp((light - 0.3) / 0.25, 0.0, 1.0));

      vec4 scene = texture2D(uScene, vUv);
      vec3 color = mix(background, toSrgb(scene.rgb), clamp(scene.a, 0.0, 1.0) * uFade);
      float threshold = (texture2D(uBayer, px / 8.0).r * 255.0 / 4.0 + 0.5) / 64.0;
      color += (threshold - 0.5) * uSpread;

      vec3 best = uPalette[0];
      float bestDistance = 1e9;
      for (int index = 0; index < ${PALETTE_SIZE}; index++) {
        vec3 delta = color - uPalette[index];
        float score = dot(delta * delta, vec3(0.3, 0.59, 0.11));
        if (score < bestDistance) {
          bestDistance = score;
          best = uPalette[index];
        }
      }
      gl_FragColor = vec4(best, 1.0);
    }
  `,
};

type Particle = {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  max: number;
  size: number;
};
type Pool = { mesh: THREE.InstancedMesh; items: Particle[] };

type Dog = {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  tongue: THREE.Mesh;
  eyes: THREE.Group[];
  brows: THREE.Mesh[];
  ears: THREE.Group[];
  legs: THREE.Group[];
  tailRoot: THREE.Group;
  tail: THREE.Group[];
  fluff: THREE.Group;
  foam: THREE.Group;
  bow: THREE.Group;
  glints: THREE.Group;
  blinkIn: number;
  blinkFor: number;
};

type Drive = {
  look: THREE.Vector3 | null;
  moving: number;
  excited: boolean;
  eyesClosed: boolean;
  mouthOpen: boolean;
  wind: number;
  shakeHead: number;
  shakeBody: number;
  fluff: number;
};

/**
 * Builds the WebGL salon on `canvas`. Returns controls for the React layer;
 * everything three.js lives in here so it loads in its own chunk.
 */
export function createSalon(
  canvas: HTMLCanvasElement,
  palette: SalonPalette,
  reducedMotion: () => boolean,
): Salon {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const colors = {
    neutral: toColor(palette.neutral),
    ink: toColor(palette.ink),
    primary: toColor(palette.primary),
    secondary: toColor(palette.secondary),
    base: toColor(palette.base),
    accent: toColor(palette.accent),
    tongue: toColor(palette.tongue),
    fur: toColor(mixRgb(palette.primary, palette.secondary, 0.45)),
    furLight: toColor(mixRgb(palette.secondary, palette.base, 0.4)),
    floor: toColor(mixRgb(palette.neutral, palette.ink, 0.22)),
    glass: toColor(mixRgb(palette.base, palette.accent, 0.45)),
  };
  type ColorName = keyof typeof colors;
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const material = (
    name: ColorName,
    roughness = 0.85,
    metalness = 0,
    emissive = 0,
  ) => {
    const key = `${name}-${roughness}-${metalness}-${emissive}`;
    let found = materials.get(key);
    if (!found) {
      found = new THREE.MeshStandardMaterial({
        color: colors[name],
        roughness,
        metalness,
        emissive: colors[name],
        emissiveIntensity: emissive,
      });
      materials.set(key, found);
    }
    return found;
  };

  const sphere = new THREE.SphereGeometry(1, 32, 24);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24);
  const octahedron = new THREE.OctahedronGeometry(1, 0);
  const geometries: THREE.BufferGeometry[] = [sphere, cylinder, octahedron];
  const part = (
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    position: Vec3,
    scale: Vec3 | number = 1,
    rotation: Vec3 = [0, 0, 0],
  ) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(...position);
    if (typeof scale === "number") mesh.scale.setScalar(scale);
    else mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const group = (position: Vec3 = [0, 0, 0], ...children: THREE.Object3D[]) => {
    const created = new THREE.Group();
    created.position.set(...position);
    if (children.length) created.add(...children);
    return created;
  };

  // ── Stage ───────────────────────────────────────────────────────────────
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 2.4, 6.2);
  scene.add(new THREE.HemisphereLight(colors.base, colors.ink, 1.4));
  const sun = new THREE.DirectionalLight(colors.base, 2.6);
  sun.position.set(3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -4,
    right: 4,
    top: 4,
    bottom: -4,
    near: 0.5,
    far: 20,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  // Warm rim light from behind gives the figures a readable silhouette.
  const rim = new THREE.DirectionalLight(colors.primary, 1.4);
  rim.position.set(-4, 3, -4);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 64),
    material("floor", 0.95),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  geometries.push(floor.geometry);

  // ── Dog: an apricot toy poodle ──────────────────────────────────────────
  const fur = material("fur");
  const furLight = material("furLight");
  const cream = material("base");
  const dark = material("ink");
  const glossy = material("neutral", 0.22);
  // Sage contrasts with the apricot coat, so the bow reads at a glance.
  const shiny = material("accent", 0.3, 0.25, 0.35);

  // A poodle coat: an ellipsoid core covered in small curls (golden-spiral
  // spread) so the texture survives the dither. Only the core casts shadow.
  const curls = (center: Vec3, radii: Vec3, count: number, size: number) => {
    const cluster = group();
    const core = part(sphere, fur, center, [
      radii[0] * 0.9,
      radii[1] * 0.9,
      radii[2] * 0.9,
    ]);
    cluster.add(core);
    for (let index = 0; index < count; index += 1) {
      const y = 1 - (index / Math.max(count - 1, 1)) * 2;
      const ring = Math.sqrt(1 - y * y);
      const angle = index * 2.39996;
      const curl = part(
        sphere,
        index % 3 === 0 ? furLight : fur,
        [
          center[0] + Math.cos(angle) * ring * radii[0],
          center[1] + y * radii[1],
          center[2] + Math.sin(angle) * ring * radii[2],
        ],
        size * (0.8 + ((index * 7) % 5) / 10),
      );
      curl.castShadow = false;
      cluster.add(curl);
    }
    return cluster;
  };

  const dog: Dog = (() => {
    const root = group();
    const body = group();
    root.add(body);
    body.add(
      // Chest "mane", slimmer loin and rounded hindquarters.
      curls([0.28, 1.08, 0], [0.4, 0.38, 0.33], 36, 0.12),
      part(sphere, fur, [-0.1, 1.02, 0], [0.42, 0.26, 0.25]),
      curls([-0.42, 1.04, 0], [0.27, 0.27, 0.27], 22, 0.1),
      part(sphere, cream, [0.05, 0.86, 0], [0.3, 0.1, 0.18]),
    );

    // Long legs with the clip's pom-pom bracelets.
    const legs = (
      [
        [0.32, 0.17, 0],
        [0.32, -0.17, Math.PI],
        [-0.44, 0.17, Math.PI / 2],
        [-0.44, -0.17, (Math.PI * 3) / 2],
      ] as const
    ).map(([x, z, phase]) => {
      const pivot = group(
        [x, 0.8, z],
        part(sphere, fur, [0, -0.36, 0], [0.065, 0.38, 0.065]),
        curls([0, -0.58, 0], [0.1, 0.09, 0.1], 10, 0.055),
        part(sphere, fur, [0.03, -0.74, 0], [0.08, 0.05, 0.09]),
      );
      pivot.userData.phase = phase;
      body.add(pivot);
      return pivot;
    });

    // Short upright tail ending in a pom-pom.
    const tailRoot = group([-0.62, 1.18, 0]);
    body.add(tailRoot);
    const tail: THREE.Group[] = [];
    let parent: THREE.Object3D = tailRoot;
    for (let index = 0; index < 3; index += 1) {
      const segment = group(
        [0, index === 0 ? 0 : 0.1, 0],
        part(sphere, fur, [0, 0.05, 0], [0.04, 0.07, 0.04]),
      );
      parent.add(segment);
      tail.push(segment);
      parent = segment;
    }
    parent.add(curls([0, 0.2, 0], [0.13, 0.13, 0.13], 16, 0.07));

    body.add(curls([0.48, 1.36, 0], [0.18, 0.3, 0.19], 18, 0.08));
    // Collar with the WoofDesk dog tag.
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.035, 10, 32),
      material("ink", 0.6),
    );
    geometries.push(collar.geometry);
    collar.position.set(0.5, 1.3, 0);
    collar.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0.35, 1, 0).normalize(),
    );
    collar.castShadow = true;
    body.add(
      collar,
      part(
        cylinder,
        material("secondary", 0.3, 0.6),
        [0.68, 1.2, 0],
        [0.055, 0.018, 0.055],
        [0, 0, Math.PI / 2],
      ),
    );

    // Extra volume the dryer blows up.
    const fluff = group();
    for (let index = 0; index < 30; index += 1) {
      const y = 1 - (index / 29) * 2;
      const ring = Math.sqrt(1 - y * y);
      const angle = index * 2.39996;
      fluff.add(
        part(
          sphere,
          furLight,
          [
            0.05 + Math.cos(angle) * ring * 0.6,
            1.05 + y * 0.36,
            Math.sin(angle) * ring * 0.34,
          ],
          0.13,
        ),
      );
    }
    fluff.scale.setScalar(0.001);
    body.add(fluff);

    const head = group([0.6, 1.66, 0]);
    body.add(head);
    head.add(
      part(sphere, fur, [0, 0, 0], [0.24, 0.23, 0.22]),
      // The poodle topknot.
      curls([-0.03, 0.22, 0], [0.24, 0.19, 0.22], 26, 0.08),
      // Long, clean muzzle.
      part(sphere, fur, [0.25, -0.06, 0], [0.24, 0.1, 0.11]),
      part(sphere, furLight, [0.12, -0.08, 0.1], [0.1, 0.08, 0.07]),
      part(sphere, furLight, [0.12, -0.08, -0.1], [0.1, 0.08, 0.07]),
      part(sphere, glossy, [0.48, -0.03, 0], [0.052, 0.044, 0.06]),
    );
    const jaw = group([0.14, -0.12, 0]);
    const tongue = part(
      sphere,
      material("tongue", 0.5),
      [0.18, -0.01, 0],
      [0.08, 0.024, 0.06],
    );
    jaw.add(part(sphere, fur, [0.12, -0.02, 0], [0.17, 0.05, 0.09]), tongue);
    head.add(jaw);

    const eyes: THREE.Group[] = [];
    const brows: THREE.Mesh[] = [];
    for (const side of [1, -1]) {
      const eye = group(
        [0.17, 0.05, 0.13 * side],
        part(sphere, glossy, [0, 0, 0], [0.045, 0.05, 0.04]),
        part(
          sphere,
          material("base", 0.4, 0, 0.8),
          [0.03, 0.022, 0.01 * side],
          0.014,
        ),
      );
      eyes.push(eye);
      const brow = part(
        sphere,
        dark,
        [0.17, 0.12, 0.12 * side],
        [0.055, 0.015, 0.03],
      );
      brows.push(brow);
      head.add(eye, brow);
    }

    // Long curly ears hanging from the topknot.
    const ears = [1, -1].map((side) => {
      const ear = group(
        [-0.04, 0.1, 0.2 * side],
        curls([0, -0.24, 0.03 * side], [0.1, 0.26, 0.07], 18, 0.065),
      );
      ear.userData.side = side;
      head.add(ear);
      return ear;
    });

    const foam = group(
      [0, 0, 0],
      ...(
        [
          [-0.02, 0.44, 0, 0.12],
          [0.1, 0.42, 0.09, 0.09],
          [-0.12, 0.41, -0.07, 0.1],
          [0.06, 0.5, -0.06, 0.08],
          [-0.06, 0.51, 0.07, 0.07],
        ] as const
      ).map(([x, y, z, size]) => part(sphere, cream, [x, y, z], size)),
    );
    foam.visible = false;
    head.add(foam);

    // Finishing touch for the mirror: a shiny bow on the topknot.
    const bow = group([0.02, 0.47, 0]);
    for (const side of [1, -1]) {
      const loop = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.27, 16),
        shiny,
      );
      geometries.push(loop.geometry);
      loop.rotation.x = (-side * Math.PI) / 2;
      loop.position.z = 0.13 * side;
      loop.scale.set(1, 1, 0.55);
      loop.castShadow = true;
      bow.add(loop);
    }
    bow.add(part(sphere, shiny, [0, 0, 0], 0.065));
    bow.visible = false;
    head.add(bow);

    // Cartoon glints that twinkle around the freshly groomed dog.
    const glints = group();
    const glintMaterial = material("base", 0.4, 0, 1.2);
    for (const position of [
      [0.85, 2.0, 0.3],
      [-0.35, 1.7, 0.4],
      [0.25, 2.35, -0.25],
      [1.05, 1.3, -0.3],
      [-0.75, 1.25, -0.2],
      [0.55, 0.6, 0.45],
    ] as const) {
      const glint = group(
        [...position],
        part(octahedron, glintMaterial, [0, 0, 0], [0.018, 0.13, 0.018]),
        part(octahedron, glintMaterial, [0, 0, 0], [0.13, 0.018, 0.018]),
      );
      for (const child of glint.children) child.castShadow = false;
      glints.add(glint);
    }
    glints.visible = false;
    root.add(glints);

    return {
      root,
      body,
      head,
      jaw,
      tongue,
      eyes,
      brows,
      ears,
      legs,
      tailRoot,
      tail,
      fluff,
      foam,
      bow,
      glints,
      blinkIn: 2,
      blinkFor: 0,
    };
  })();
  scene.add(dog.root);

  let mood: SalonMood = "idle";
  const driveDog = (drive: Drive, t: number, dt: number) => {
    const sad = mood === "sad";
    const shy = mood === "shy";
    const excited = drive.excited || mood === "happy";
    dog.body.scale.y = 1 + Math.sin(t * 3) * 0.012;

    let yaw = 0;
    let pitch = 0;
    if (drive.look) {
      const local = dog.body.worldToLocal(drive.look.clone());
      const dx = local.x - dog.head.position.x;
      const dz = local.z - dog.head.position.z;
      yaw = clamp(Math.atan2(-dz, dx), -0.8, 0.8);
      pitch = clamp(
        Math.atan2(local.y - dog.head.position.y, Math.hypot(dx, dz)),
        -0.35,
        0.45,
      );
    }
    if (sad) pitch -= 0.3;
    if (shy) {
      pitch = -0.4;
      yaw *= 0.3;
    }
    dog.head.rotation.y = damp(dog.head.rotation.y, yaw, 6, dt);
    dog.head.rotation.z = damp(dog.head.rotation.z, pitch, 6, dt);
    dog.head.rotation.x = Math.sin(t * 38) * 0.35 * drive.shakeHead;
    dog.body.rotation.x = Math.sin(t * 44) * 0.16 * drive.shakeBody;

    const wagSpeed = sad ? 4 : excited ? 24 : 12;
    const wag = sad ? 0.08 : excited ? 0.75 : 0.4;
    dog.tailRoot.rotation.z = damp(
      dog.tailRoot.rotation.z,
      sad ? 2.3 : 0.6,
      4,
      dt,
    );
    dog.tailRoot.rotation.y = Math.sin(t * wagSpeed) * wag;
    dog.tail.forEach((segment, index) => {
      if (index === 0) return;
      segment.rotation.z =
        0.4 + Math.sin(t * wagSpeed - index * 0.7) * 0.15 * wag;
    });

    const earLift = drive.wind
      ? -1.15 + Math.sin(t * 26) * 0.3
      : sad
        ? 0.25
        : excited
          ? -0.35
          : 0;
    for (const ear of dog.ears) {
      ear.rotation.z = damp(
        ear.rotation.z,
        earLift + Math.sin(t * 9) * 0.04,
        10,
        dt,
      );
      ear.rotation.x = damp(
        ear.rotation.x,
        (ear.userData.side as number) * (sad ? 0.1 : 0.28),
        6,
        dt,
      );
    }
    dog.brows.forEach((brow, index) => {
      brow.rotation.x = damp(
        brow.rotation.x,
        (sad ? 0.45 : excited ? -0.2 : 0) * (index === 0 ? 1 : -1),
        8,
        dt,
      );
    });

    dog.blinkIn -= dt;
    if (dog.blinkIn < 0) {
      dog.blinkIn = 2.5 + Math.random() * 2.5;
      dog.blinkFor = 0.14;
    }
    dog.blinkFor -= dt;
    const closed = drive.eyesClosed || shy || dog.blinkFor > 0;
    for (const eye of dog.eyes)
      eye.scale.y = damp(eye.scale.y, closed ? 0.12 : 1, 25, dt);

    dog.jaw.rotation.z = damp(
      dog.jaw.rotation.z,
      drive.mouthOpen ? -0.42 : 0,
      10,
      dt,
    );
    dog.tongue.visible = dog.jaw.rotation.z < -0.15;

    for (const leg of dog.legs)
      leg.rotation.z =
        Math.sin(t * 16 + (leg.userData.phase as number)) * 0.7 * drive.moving;

    const fluff = damp(dog.fluff.scale.x, Math.max(drive.fluff, 0.001), 5, dt);
    dog.fluff.scale.setScalar(fluff);
  };

  // ── Particles ───────────────────────────────────────────────────────────
  const pools: Pool[] = [];
  const createPool = (
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number,
  ): Pool => {
    const mesh = new THREE.InstancedMesh(geometry, mat, count);
    mesh.frustumCulled = false;
    const items = Array.from({ length: count }, () => ({
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      life: 0,
      max: 1,
      size: 0,
    }));
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let index = 0; index < count; index += 1)
      mesh.setMatrixAt(index, zero);
    scene.add(mesh);
    const pool = { mesh, items };
    pools.push(pool);
    return pool;
  };
  const emit = (
    pool: Pool,
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    life: number,
    size: number,
  ) => {
    const item =
      pool.items.find((candidate) => candidate.life <= 0) ??
      pool.items.reduce((oldest, candidate) =>
        candidate.life < oldest.life ? candidate : oldest,
      );
    item.position.copy(position);
    item.velocity.copy(velocity);
    item.life = life;
    item.max = life;
    item.size = size;
  };
  const scratch = new THREE.Matrix4();
  const updatePool = (
    pool: Pool,
    dt: number,
    step: (item: Particle) => number,
  ) => {
    pool.items.forEach((item, index) => {
      if (item.life > 0) item.life -= dt;
      const scale = item.life > 0 ? step(item) : 0;
      scratch.makeScale(scale, scale, scale).setPosition(item.position);
      pool.mesh.setMatrixAt(index, scratch);
    });
    pool.mesh.instanceMatrix.needsUpdate = true;
  };
  const bubbles = createPool(sphere, material("base", 0.25, 0, 0.15), 48);
  const drops = createPool(sphere, material("accent", 0.3), 60);
  const sparks = createPool(octahedron, material("base", 0.4, 0, 0.9), 60);
  const burst = (
    pool: Pool,
    at: THREE.Vector3,
    count: number,
    speed: number,
    size: number,
    lift = 0,
  ) => {
    for (let index = 0; index < count; index += 1) {
      const direction = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.3,
        Math.random() - 0.5,
      ).normalize();
      emit(
        pool,
        at,
        direction
          .multiplyScalar(speed * (0.5 + Math.random() * 0.7))
          .setY(direction.y + lift),
        0.6 + Math.random() * 0.6,
        size * (0.6 + Math.random() * 0.8),
      );
    }
  };

  // ── Scenes ──────────────────────────────────────────────────────────────
  // Play
  const play = group();
  const ball = group(
    [1.4, 0.17, 0.6],
    part(sphere, material("primary", 0.5), [0, 0, 0], 0.17),
  );
  const ballBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.03, 8, 32),
    material("base", 0.5),
  );
  geometries.push(ballBand.geometry);
  ballBand.castShadow = true;
  ball.add(ballBand);
  play.add(ball);
  const ballVelocity = new THREE.Vector3(-1.5, 3.5, 0.4);
  let ballRestSince = 0;

  // Bath
  const bath = group();
  const tub = new THREE.Mesh(
    new THREE.LatheGeometry(
      (
        [
          [0, 0.16],
          [0.82, 0.16],
          [1.0, 0.32],
          [1.08, 0.64],
          [1.12, 0.94],
          [1.06, 0.99],
          [0.98, 0.93],
          [0.94, 0.66],
          [0.86, 0.36],
          [0.7, 0.24],
          [0, 0.24],
        ] as const
      ).map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    ),
    material("base", 0.46),
  );
  // The lathe is a thin shell: its inside must render too.
  (tub.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  geometries.push(tub.geometry);
  tub.scale.set(1.45, 1, 1);
  tub.castShadow = true;
  tub.receiveShadow = true;
  const water = new THREE.Mesh(
    new THREE.RingGeometry(0, 0.97, 40, 8),
    material("accent", 0.25),
  );
  geometries.push(water.geometry);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.74;
  water.scale.set(1.45, 1, 1);
  water.receiveShadow = true;
  const waterBase = Float32Array.from(water.geometry.attributes.position.array);
  const faucet = group(
    [1.62, 0, -0.45],
    part(
      cylinder,
      material("secondary", 0.3, 0.6),
      [0, 0.75, 0],
      [0.05, 1.5, 0.05],
    ),
    part(
      cylinder,
      material("secondary", 0.3, 0.6),
      [-0.2, 1.5, 0],
      [0.045, 0.4, 0.045],
      [0, 0, Math.PI / 2],
    ),
    part(sphere, material("secondary", 0.3, 0.6), [0, 1.5, 0], 0.07),
  );
  bath.add(
    tub,
    water,
    faucet,
    ...(
      [
        [1.2, 0.6],
        [1.2, -0.6],
        [-1.2, 0.6],
        [-1.2, -0.6],
      ] as const
    ).map(([x, z]) => part(sphere, dark, [x, 0.09, z], 0.11)),
  );
  let bubbleClock = 0;

  // Drying
  const dry = group();
  const tableTop = part(
    cylinder,
    material("secondary", 0.7),
    [0.2, 0.9, 0],
    [1, 0.08, 1],
  );
  tableTop.scale.set(1.3, 0.08, 0.7);
  dry.add(
    tableTop,
    ...(
      [
        [-0.8, 0.45],
        [-0.8, -0.45],
        [1.2, 0.45],
        [1.2, -0.45],
      ] as const
    ).map(([x, z]) => part(cylinder, dark, [x, 0.45, z], [0.05, 0.9, 0.05])),
  );
  const dryerHead = group([-2.0, 1.95, -0.2]);
  dryerHead.add(
    part(
      cylinder,
      material("ink", 0.5),
      [0, 0, 0],
      [0.2, 0.5, 0.2],
      [Math.PI / 2, 0, 0],
    ),
    part(
      cylinder,
      material("primary", 0.5),
      [0, 0, 0.36],
      [0.13, 0.26, 0.13],
      [Math.PI / 2, 0, 0],
    ),
    part(sphere, material("secondary", 0.4), [0, 0, -0.26], [0.17, 0.17, 0.08]),
  );
  dry.add(
    part(cylinder, dark, [-2.0, 0.98, -0.2], [0.04, 1.95, 0.04]),
    part(cylinder, dark, [-2.0, 0.03, -0.2], [0.35, 0.05, 0.35]),
    dryerHead,
  );
  const windMesh = new THREE.InstancedMesh(
    sphere,
    material("base", 0.5, 0, 0.4),
    36,
  );
  windMesh.frustumCulled = false;
  dry.add(windMesh);

  // Mirror: a real reflection of the dog.
  const mirror = group([1.5, 1.42, -0.7]);
  mirror.rotation.y = -0.75;
  const reflector = new Reflector(new THREE.CircleGeometry(0.72, 48), {
    textureWidth: 256,
    textureHeight: 320,
    color: colors.glass,
    clipBias: 0.003,
  });
  reflector.scale.y = 1.35;
  const mirrorFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.07, 12, 64),
    material("primary", 0.5),
  );
  geometries.push(reflector.geometry, mirrorFrame.geometry);
  mirrorFrame.scale.y = 1.35;
  mirrorFrame.castShadow = true;
  mirror.add(
    reflector,
    mirrorFrame,
    part(
      cylinder,
      dark,
      [0.35, -0.95, -0.08],
      [0.04, 0.95, 0.04],
      [0.08, 0, -0.1],
    ),
    part(
      cylinder,
      dark,
      [-0.35, -0.95, -0.08],
      [0.04, 0.95, 0.04],
      [0.08, 0, 0.1],
    ),
  );
  const vanity = group();
  vanity.add(mirror);

  const sceneGroups = [play, bath, dry, vanity];
  scene.add(...sceneGroups);

  const views: { camera: Vec3; look: Vec3 }[] = [
    { camera: [0, 2.8, 6.6], look: [0, 0.85, 0] },
    { camera: [0.6, 2.9, 5.0], look: [0, 1.05, 0] },
    { camera: [0.2, 2.9, 5.8], look: [-0.3, 1.45, 0] },
    { camera: [-2.3, 2.7, 6.3], look: [0.25, 1.3, -0.1] },
  ];

  // ── State ───────────────────────────────────────────────────────────────
  let step = 0;
  let stepStart = 0;
  let time = 0;
  let shakeUntil = 0;
  let jumpUntil = 0;
  let spinUntil = 0;
  let sparkClock = 0;
  const pointer = {
    ndc: new THREE.Vector2(),
    px: new THREE.Vector2(),
    inside: false,
  };
  const ripples: { x: number; y: number; start: number }[] = [];
  const raycaster = new THREE.Raycaster();
  const lookAt = new THREE.Vector3(0, 0.8, 0);
  const cameraLook = new THREE.Vector3(...views[0].look);
  const headWorld = new THREE.Vector3();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const scratchPoint = new THREE.Vector3();

  const placeDog = () => {
    dog.foam.visible = step === 1;
    dog.bow.visible = step === 3;
    dog.glints.visible = step === 3;
    dog.root.rotation.set(0, 0, 0);
    if (step === 0) dog.root.position.set(-0.6, 0, 0);
    if (step === 1) {
      dog.root.position.set(-0.15, -0.12, 0);
      dog.root.rotation.y = 0.35;
    }
    if (step === 2) {
      dog.root.position.set(0.25, 0.94, 0);
      dog.root.rotation.y = 0.3;
    }
    if (step === 3) {
      dog.root.position.set(-0.95, 0, 0.55);
      dog.root.rotation.y = Math.atan2(1.25, 2.45) - 0.15;
    }
    sceneGroups.forEach((sceneGroup, index) => {
      sceneGroup.visible = index === step;
    });
    for (const pool of pools) for (const item of pool.items) item.life = 0;
  };
  placeDog();

  // ── Dither pass ─────────────────────────────────────────────────────────
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
  });
  const bayerData = new Uint8Array(64 * 4);
  BAYER.forEach((value, index) => {
    bayerData[index * 4] = value * 4;
    bayerData[index * 4 + 3] = 255;
  });
  const bayer = new THREE.DataTexture(bayerData, 8, 8);
  bayer.magFilter = THREE.NearestFilter;
  bayer.minFilter = THREE.NearestFilter;
  bayer.wrapS = THREE.RepeatWrapping;
  bayer.wrapT = THREE.RepeatWrapping;
  bayer.needsUpdate = true;
  const paletteRgb: Rgb[] = [
    palette.neutral,
    palette.ink,
    palette.primary,
    palette.secondary,
    palette.base,
    palette.accent,
    mixRgb(palette.primary, palette.secondary, 0.5),
    mixRgb(palette.neutral, palette.ink, 0.5),
    mixRgb(palette.ink, palette.primary, 0.5),
    mixRgb(palette.secondary, palette.base, 0.5),
  ];
  const postMaterial = new THREE.ShaderMaterial({
    ...ditherShader,
    uniforms: {
      uScene: { value: target.texture },
      uBayer: { value: bayer },
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector3() },
      uRipples: {
        value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -1)),
      },
      uPalette: {
        value: paletteRgb.map(
          ([r, g, b]) => new THREE.Vector3(r / 255, g / 255, b / 255),
        ),
      },
      uFade: { value: 1 },
      uSpread: { value: 0.16 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
  geometries.push(postQuad.geometry);
  const postScene = new THREE.Scene();
  postScene.add(postQuad);
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let width = 1;
  let height = 1;
  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    // CSS pixels per dithered pixel: chunky, but fine enough for the dog.
    const pixel = bounds.width < 640 ? 2 : 3;
    width = Math.max(1, Math.round(bounds.width / pixel));
    height = Math.max(1, Math.round(bounds.height / pixel));
    renderer.setSize(width, height, false);
    target.setSize(width, height);
    camera.aspect = width / height;
    // Portrait panels pull the camera back so the scene's width still fits.
    camera.zoom = Math.min(1, camera.aspect / 1.5);
    camera.updateProjectionMatrix();
    (postMaterial.uniforms.uRes.value as THREE.Vector2).set(width, height);
  };
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  // ── Pointer ─────────────────────────────────────────────────────────────
  const readPointer = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    pointer.ndc.set(x * 2 - 1, -(y * 2 - 1));
    pointer.px.set(x * width, (1 - y) * height);
    pointer.inside = true;
  };
  // Point under the pointer at the depth of the dog's head.
  const pointerAtDog = () => {
    raycaster.setFromCamera(pointer.ndc, camera);
    dog.head.getWorldPosition(headWorld);
    return raycaster.ray.at(
      camera.position.distanceTo(headWorld),
      new THREE.Vector3(),
    );
  };
  const onMove = (event: PointerEvent) => {
    readPointer(event);
    if (step === 3 && !reducedMotion() && Math.random() < 0.4)
      emit(
        sparks,
        pointerAtDog(),
        new THREE.Vector3(0, 0.3, 0),
        0.7,
        0.05 + Math.random() * 0.03,
      );
  };
  const onLeave = () => {
    pointer.inside = false;
  };
  const onDown = (event: PointerEvent) => {
    readPointer(event);
    ripples.push({ x: pointer.px.x, y: pointer.px.y, start: time });
    if (ripples.length > 4) ripples.shift();
    raycaster.setFromCamera(pointer.ndc, camera);
    if (step === 0) {
      const hit = raycaster.ray.intersectPlane(floorPlane, scratchPoint);
      const aim = hit
        ? hit.clone().sub(ball.position).setY(0)
        : new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5);
      const distance = Math.min(aim.length() * 1.6, 5);
      aim.normalize().multiplyScalar(distance || 2);
      ballVelocity.set(aim.x, 5, aim.z);
      ball.position.y = Math.max(ball.position.y, 0.2);
      jumpUntil = time + 0.5;
    } else if (step === 1) {
      const at = pointerAtDog();
      for (let index = 0; index < 12; index += 1)
        emit(
          bubbles,
          at,
          new THREE.Vector3(
            (Math.random() - 0.5) * 0.8,
            0.4 + Math.random() * 0.6,
            (Math.random() - 0.5) * 0.8,
          ),
          2 + Math.random(),
          0.05 + Math.random() * 0.07,
        );
      shakeUntil = time + 0.7;
    } else if (step === 2) {
      shakeUntil = time + 0.9;
      burst(
        drops,
        dog.root.position.clone().setY(dog.root.position.y + 1.1),
        26,
        2.4,
        0.035,
        1.5,
      );
    } else {
      burst(sparks, pointerAtDog(), 22, 1.6, 0.07);
      spinUntil = time + 0.8;
      jumpUntil = time + 0.8;
    }
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("pointerdown", onDown);

  let visible = true;
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  intersection.observe(canvas);

  // ── Loop ────────────────────────────────────────────────────────────────
  const up = new THREE.Vector3(0, 1, 0);
  const windQuaternion = new THREE.Quaternion();
  const windDirection = new THREE.Vector3();
  const windOrigin = new THREE.Vector3();
  const windAim = new THREE.Vector3();
  const windPosition = new THREE.Vector3();
  const windScale = new THREE.Vector3();
  const dogCenter = new THREE.Vector3();

  const update = (dt: number) => {
    const t = time;
    const shaking = t < shakeUntil;
    const jumping = t < jumpUntil || mood === "happy";
    raycaster.setFromCamera(pointer.ndc, camera);
    const hoverDog =
      pointer.inside && raycaster.intersectObject(dog.root, true).length > 0;
    const drive: Drive = {
      look: pointer.inside ? pointerAtDog() : null,
      moving: 0,
      excited: hoverDog || jumping,
      eyesClosed: false,
      mouthOpen: hoverDog || jumping,
      wind: 0,
      shakeHead: 0,
      shakeBody: 0,
      fluff: 0,
    };
    let bodyLift = jumping ? Math.abs(Math.sin(t * 9)) * 0.35 : 0;

    if (step === 0) {
      ballVelocity.y -= 12 * dt;
      ball.position.addScaledVector(ballVelocity, dt);
      if (ball.position.y < 0.17) {
        ball.position.y = 0.17;
        ballVelocity.y =
          Math.abs(ballVelocity.y) < 1 ? 0 : -ballVelocity.y * 0.6;
        ballVelocity.x *= 0.8;
        ballVelocity.z *= 0.8;
      }
      const reach = Math.hypot(ball.position.x, ball.position.z);
      if (reach > 2.6) {
        const normal = new THREE.Vector3(
          ball.position.x,
          0,
          ball.position.z,
        ).normalize();
        ballVelocity.reflect(normal).multiplyScalar(0.7);
        ball.position.x = normal.x * 2.6;
        ball.position.z = normal.z * 2.6;
      }
      ball.rotation.z -= ballVelocity.x * dt * 3;
      ball.rotation.x += ballVelocity.z * dt * 3;
      const resting = ballVelocity.lengthSq() < 0.05;
      if (!resting) ballRestSince = t;
      else if (t - ballRestSince > 2.4 && dt > 0) {
        const angle = Math.random() * Math.PI * 2;
        ballVelocity.set(Math.cos(angle) * 2.4, 4.5, Math.sin(angle) * 1.4);
      }
      const toBall = ball.position.clone().sub(dog.root.position).setY(0);
      const distance = toBall.length();
      const yaw = Math.atan2(-toBall.z, toBall.x);
      let delta = yaw - dog.root.rotation.y;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      dog.root.rotation.y += delta * (1 - Math.exp(-6 * dt));
      const speed = distance > 1.05 ? Math.min(2.6, (distance - 1.05) * 3) : 0;
      const heading = new THREE.Vector3(
        Math.cos(dog.root.rotation.y),
        0,
        -Math.sin(dog.root.rotation.y),
      );
      dog.root.position.addScaledVector(heading, speed * dt);
      drive.moving = speed / 2.6;
      drive.look = ball.position.clone();
      drive.mouthOpen = true;
      drive.excited = drive.excited || speed > 0.5;
      bodyLift += Math.abs(Math.sin(t * 16)) * 0.06 * drive.moving;
    } else if (step === 1) {
      const positions = water.geometry.attributes.position;
      for (let index = 0; index < positions.count; index += 1) {
        const x = waterBase[index * 3];
        const y = waterBase[index * 3 + 1];
        positions.setZ(
          index,
          Math.sin(x * 6 + t * 3) * Math.cos(y * 5 + t * 2) * 0.025,
        );
      }
      positions.needsUpdate = true;
      bubbleClock += dt;
      while (bubbleClock > 0.18) {
        bubbleClock -= 0.18;
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.sqrt(Math.random()) * 0.85;
        emit(
          bubbles,
          new THREE.Vector3(
            Math.cos(angle) * radius * 1.4,
            0.76,
            Math.sin(angle) * radius,
          ),
          new THREE.Vector3(0, 0.25 + Math.random() * 0.3, 0),
          2.5 + Math.random() * 2,
          0.04 + Math.random() * 0.07,
        );
      }
      if (pointer.inside) {
        const hit = raycaster.intersectObject(bubbles.mesh)[0];
        if (hit?.instanceId !== undefined) {
          const item = bubbles.items[hit.instanceId];
          burst(drops, item.position, 6, 0.8, 0.025, 0.6);
          item.life = 0;
        }
      }
      drive.shakeHead = shaking ? 1 : 0;
      drive.mouthOpen = drive.mouthOpen || shaking;
      bodyLift = 0;
    } else if (step === 2) {
      dryerHead.getWorldPosition(windOrigin);
      dog.body.getWorldPosition(dogCenter);
      dogCenter.y += 1.0;
      if (pointer.inside) {
        raycaster.ray.at(camera.position.distanceTo(dogCenter), windAim);
      } else windAim.copy(dogCenter);
      dryerHead.lookAt(windAim);
      windDirection.copy(windAim).sub(windOrigin).normalize();
      const toDog = dogCenter.clone().sub(windOrigin);
      const along = toDog.dot(windDirection);
      const miss = toDog
        .clone()
        .addScaledVector(windDirection, -along)
        .length();
      const onDog = along > 0 && miss < 0.75;
      for (let index = 0; index < 36; index += 1) {
        const phase = (t * 1.3 + index / 36) % 1;
        const spread = phase * 0.5;
        windPosition
          .copy(windOrigin)
          .addScaledVector(windDirection, 0.5 + phase * 2.8)
          .add(
            new THREE.Vector3(
              Math.sin(index * 12.9) * spread,
              Math.sin(index * 7.3 + t * 4) * spread,
              Math.cos(index * 5.1) * spread,
            ),
          );
        windQuaternion.setFromUnitVectors(up, windDirection);
        const fade = Math.sin(phase * Math.PI);
        windScale.set(0.018 * fade, 0.16 * fade, 0.018 * fade);
        scratch.compose(windPosition, windQuaternion, windScale);
        windMesh.setMatrixAt(index, scratch);
      }
      windMesh.instanceMatrix.needsUpdate = true;
      drive.fluff = onDog ? 1 + Math.sin(t * 22) * 0.08 : 0;
      drive.wind = onDog ? 1 : 0;
      drive.eyesClosed = onDog;
      drive.mouthOpen = drive.mouthOpen || onDog;
      drive.shakeBody = shaking ? 1 : 0;
      bodyLift = 0;
    } else {
      sparkClock += dt;
      while (sparkClock > 0.3) {
        sparkClock -= 0.3;
        emit(
          sparks,
          dog.root.position
            .clone()
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 1.8,
                0.5 + Math.random() * 1.2,
                (Math.random() - 0.5) * 1.2,
              ),
            ),
          new THREE.Vector3(0, 0.15, 0),
          1,
          0.04 + Math.random() * 0.04,
        );
      }
      if (!pointer.inside)
        drive.look = mirror.getWorldPosition(new THREE.Vector3());
      const spin = t < spinUntil ? 1 - (spinUntil - t) / 0.8 : 0;
      dog.root.rotation.y = Math.atan2(1.25, 2.45) - 0.15 + spin * Math.PI * 2;
      dog.glints.children.forEach((glint, index) => {
        const twinkle = Math.max(0, Math.sin(t * 2.6 + index * 1.7)) ** 4;
        glint.scale.setScalar(0.001 + twinkle * 1.2);
        glint.rotation.z = t * 0.8 + index;
      });
      dog.bow.rotation.x = Math.sin(t * 3) * 0.08;
    }
    // Fresh from the salon, the coat and the bow glow softly in the mirror.
    const glow = step === 3 ? 0.14 + Math.sin(t * 4) * 0.08 : 0;
    fur.emissiveIntensity = glow;
    furLight.emissiveIntensity = glow;
    shiny.emissiveIntensity = step === 3 ? 0.45 + Math.sin(t * 5) * 0.25 : 0.35;

    dog.root.position.y =
      (step === 2 ? 0.94 : step === 1 ? -0.12 : 0) + bodyLift;
    driveDog(drive, t, dt);

    updatePool(bubbles, dt, (item) => {
      item.position.addScaledVector(item.velocity, dt);
      item.position.x += Math.sin(t * 3 + item.position.y * 6) * 0.15 * dt;
      return item.size * Math.min(1, (item.max - item.life) * 4);
    });
    updatePool(drops, dt, (item) => {
      item.velocity.y -= 9 * dt;
      item.position.addScaledVector(item.velocity, dt);
      return item.size;
    });
    updatePool(sparks, dt, (item) => {
      item.velocity.multiplyScalar(0.94);
      item.position.addScaledVector(item.velocity, dt);
      return item.size * Math.sin((item.life / item.max) * Math.PI);
    });

    const view = views[step];
    const parallaxX = pointer.inside
      ? pointer.ndc.x * 0.45
      : Math.sin(t * 0.3) * 0.2;
    const parallaxY = pointer.inside ? pointer.ndc.y * 0.25 : 0;
    camera.position.x = damp(
      camera.position.x,
      view.camera[0] + parallaxX,
      3,
      dt || 1,
    );
    camera.position.y = damp(
      camera.position.y,
      view.camera[1] + parallaxY,
      3,
      dt || 1,
    );
    camera.position.z = damp(camera.position.z, view.camera[2], 3, dt || 1);
    lookAt.set(...view.look);
    cameraLook.lerp(lookAt, 1 - Math.exp(-3 * (dt || 1)));
    camera.lookAt(cameraLook);
  };

  let frame = 0;
  let last = 0;
  const render = (now: number) => {
    frame = requestAnimationFrame(render);
    if (!visible || now - last < FRAME_MS) return;
    const animate = !reducedMotion();
    const dt = animate ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    time += dt;
    update(dt);

    const uniforms = postMaterial.uniforms;
    uniforms.uTime.value = time;
    uniforms.uFade.value = animate ? Math.min(1, (time - stepStart) / 0.45) : 1;
    (uniforms.uMouse.value as THREE.Vector3).set(
      pointer.px.x,
      pointer.px.y,
      pointer.inside ? 1 : 0,
    );
    (uniforms.uRipples.value as THREE.Vector3[]).forEach((slot, index) => {
      const ripple = ripples[index];
      const age = ripple ? time - ripple.start : -1;
      slot.set(ripple?.x ?? 0, ripple?.y ?? 0, ripple && age < 1.6 ? age : -1);
    });

    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);
  };
  frame = requestAnimationFrame(render);

  return {
    setStep(next) {
      if (next === step) return;
      step = next;
      stepStart = time;
      shakeUntil = 0;
      spinUntil = 0;
      placeDog();
    },
    setMood(next) {
      mood = next;
    },
    dispose() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerdown", onDown);
      for (const geometry of geometries) geometry.dispose();
      for (const mat of materials.values()) mat.dispose();
      for (const pool of pools) pool.mesh.dispose();
      windMesh.dispose();
      reflector.dispose();
      postMaterial.dispose();
      bayer.dispose();
      target.dispose();
      renderer.dispose();
    },
  };
}
