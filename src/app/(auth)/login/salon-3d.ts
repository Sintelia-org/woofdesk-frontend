import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import {
  reactions,
  restPose,
  scenes,
  type Channel,
  type Cue,
  type LookTarget,
  type Pose,
  type Tracks,
} from "./choreography";
import { buildGolden, type Kit } from "./golden";
import {
  clamp,
  drift,
  ease,
  lerp,
  sample,
  spring,
  stepSpring,
  type Spring,
} from "./motion";

export type SalonMood = "idle" | "shy" | "sad" | "happy";
type Rgb = [number, number, number];
export type SalonPalette = Record<
  "neutral" | "ink" | "primary" | "secondary" | "base" | "accent" | "tongue",
  Rgb
>;
export type Salon = {
  goTo: (step: number) => void;
  /** While held (pointer over the panel) the scene does not move on. */
  setHold: (hold: boolean) => void;
  setMood: (mood: SalonMood) => void;
  dispose: () => void;
};
export type SalonOptions = {
  step: number;
  reducedMotion: () => boolean;
  onStep: (step: number) => void;
  /** Fraction of the current scene already played, every frame. */
  onProgress: (fraction: number) => void;
};

// 8×8 Bayer matrix for the ordered dither.
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36,
  14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23,
  61, 29, 53, 21,
];
const PALETTE_SIZE = 10;
const WIPE_SECONDS = 0.65;
const TAU = Math.PI * 2;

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

// The scene renders to a low-resolution target. This pass composes it over a
// static background, adds the pointer glow and click ripples, and dithers each
// pixel to the nearest theme color through a Bayer matrix anchored to the
// screen. Nothing here changes over time on its own, so the pattern only moves
// where the dog or the pointer does. During a scene change it sweeps a
// dithered edge from the held last frame of the old scene to the new one.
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
    uniform sampler2D uHeld;
    uniform vec2 uRes;
    uniform vec3 uMouse;
    uniform vec3 uRipples[4];
    uniform vec3 uPalette[${PALETTE_SIZE}];
    uniform float uSpread;
    uniform float uWipe;
    uniform float uWipeDir;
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
      float threshold = (texture2D(uBayer, px / 8.0).r * 255.0 / 4.0 + 0.5) / 64.0;

      if (uWipe >= 0.0) {
        float edge = (uWipeDir > 0.0 ? vUv.x : 1.0 - vUv.x) * 0.8 + (1.0 - vUv.y) * 0.2;
        float front = uWipe * 1.2 - 0.06;
        float ahead = edge + (threshold - 0.5) * 0.16 - front;
        if (ahead > 0.0) {
          gl_FragColor = texture2D(uHeld, vUv);
          return;
        }
        if (ahead > -0.03) {
          gl_FragColor = vec4(uPalette[2], 1.0);
          return;
        }
      }

      float vignette = 1.0 - clamp(distance(vUv, vec2(0.5, 0.6)) * 1.25, 0.0, 1.0);
      float light = 0.02 + vignette * 0.13;
      float radius = max(uRes.x, uRes.y) * 0.16;
      if (uMouse.z > 0.5) {
        float distanceToMouse = distance(px, uMouse.xy) / radius;
        if (distanceToMouse < 1.0) light += pow(1.0 - distanceToMouse, 2.0) * 0.3;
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
      vec3 color = mix(background, toSrgb(scene.rgb), clamp(scene.a, 0.0, 1.0));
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
type EarState = {
  swing: Spring;
  flap: Spring;
  tipSwing: Spring;
  tipFlap: Spring;
  swingVelocity: number;
  flapVelocity: number;
};

const entriesOf = (tracks: Tracks) =>
  (Object.keys(tracks) as Channel[]).flatMap((channel) => {
    const keys = tracks[channel];
    return keys ? [[channel, keys] as const] : [];
  });
const sceneTracks = scenes.map((scene) => entriesOf(scene.tracks));
const reactionTracks = reactions.map((reaction) => entriesOf(reaction.tracks));

// A blink closes fast and opens a little slower.
const blinkAmount = (time: number) =>
  time < 0
    ? 0
    : time < 0.07
      ? ease.out(time / 0.07)
      : time < 0.2
        ? 1 - ease.inOut((time - 0.07) / 0.13)
        : 0;

/**
 * Builds the WebGL salon on `canvas`: a golden retriever acting out a grooming
 * visit in four chained scenes. Everything three.js lives in here so it loads
 * in its own chunk.
 */
export function createSalon(
  canvas: HTMLCanvasElement,
  palette: SalonPalette,
  options: SalonOptions,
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

  const fur = mixRgb(palette.secondary, palette.primary, 0.15);
  const colors = {
    neutral: toColor(palette.neutral),
    ink: toColor(palette.ink),
    primary: toColor(palette.primary),
    secondary: toColor(palette.secondary),
    base: toColor(palette.base),
    accent: toColor(palette.accent),
    tongue: toColor(palette.tongue),
    // Golden coat from the brand's tan with a touch of coral; lighter muzzle
    // and feathering, deeper ears. Wet fur darkens.
    fur: toColor(fur),
    furLight: toColor(mixRgb(palette.secondary, palette.base, 0.55)),
    furDeep: toColor(mixRgb(palette.secondary, palette.primary, 0.45)),
    furWet: toColor(mixRgb(fur, palette.ink, 0.35)),
    furLightWet: toColor(mixRgb(palette.secondary, palette.primary, 0.25)),
    furDeepWet: toColor(mixRgb(palette.primary, palette.ink, 0.35)),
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
  const cone = new THREE.ConeGeometry(0.15, 0.27, 16);
  const octahedron = new THREE.OctahedronGeometry(1, 0);
  const geometries: THREE.BufferGeometry[] = [
    sphere,
    cylinder,
    cone,
    octahedron,
  ];
  const part: Kit["part"] = (
    geometry,
    mat,
    position,
    scale = 1,
    rotation = [0, 0, 0],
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
  const group: Kit["group"] = (position = [0, 0, 0], ...children) => {
    const created = new THREE.Group();
    created.position.set(...position);
    if (children.length) created.add(...children);
    return created;
  };

  // ── Stage ───────────────────────────────────────────────────────────────
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(colors.base, colors.ink, 1.4));
  const sun = new THREE.DirectionalLight(colors.base, 2.6);
  sun.position.set(3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -5,
    right: 5,
    top: 5,
    bottom: -5,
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
    new THREE.CircleGeometry(4.6, 64),
    material("floor", 0.95),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  geometries.push(floor.geometry);

  // ── Dog ─────────────────────────────────────────────────────────────────
  const furMaterial = material("fur");
  const furLightMaterial = material("furLight");
  const furDeepMaterial = material("furDeep");
  const dog = buildGolden({
    sphere,
    cone,
    part,
    group,
    materials: {
      fur: furMaterial,
      furLight: furLightMaterial,
      furDeep: furDeepMaterial,
      nose: material("neutral", 0.22),
      eye: material("neutral", 0.22),
      catchlight: material("base", 0.4, 0, 0.8),
      brow: material("ink"),
      tongue: material("tongue", 0.5),
      collar: material("ink", 0.6),
      tag: material("secondary", 0.3, 0.6),
      foam: material("base", 0.6),
      bow: material("accent", 0.3, 0.25, 0.35),
      glint: material("base", 0.4, 0, 1.2),
    },
  });
  scene.add(dog.root);

  // ── Props shared by scenes ──────────────────────────────────────────────
  const ball = group(
    [0, 0.17, 0],
    part(sphere, material("primary", 0.5), [0, 0, 0], 0.17),
  );
  const ballBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.03, 8, 32),
    material("base", 0.5),
  );
  geometries.push(ballBand.geometry);
  ballBand.castShadow = true;
  ball.add(ballBand);

  const wing = (side: 1 | -1) =>
    group(
      [0, 0, 0],
      part(
        sphere,
        material("primary", 0.6),
        [0.015, 0, 0.07 * side],
        [0.06, 0.008, 0.07],
      ),
      part(
        sphere,
        material("accent", 0.6),
        [-0.04, 0, 0.05 * side],
        [0.04, 0.008, 0.05],
      ),
    );
  const wings = [wing(1), wing(-1)];
  const butterfly = group(
    [0, 2, 0],
    part(sphere, material("ink"), [0, 0, 0], [0.07, 0.018, 0.018]),
    ...wings,
  );
  const escapedBubble = part(
    sphere,
    material("base", 0.2, 0, 0.35),
    [0, 0, 0],
    0.08,
  );
  escapedBubble.castShadow = false;
  scene.add(ball, butterfly, escapedBubble);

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
  const bubbles = createPool(sphere, material("base", 0.25, 0, 0.15), 56);
  const drops = createPool(sphere, material("accent", 0.3), 90);
  const sparks = createPool(octahedron, material("base", 0.4, 0, 0.9), 50);
  const emitVelocity = new THREE.Vector3();
  const burst = (
    pool: Pool,
    at: THREE.Vector3,
    count: number,
    speed: number,
    size: number,
    lift = 0,
  ) => {
    for (let index = 0; index < count; index += 1) {
      emitVelocity
        .set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(speed * (0.5 + Math.random() * 0.7));
      emitVelocity.y += lift;
      emit(
        pool,
        at,
        emitVelocity,
        0.6 + Math.random() * 0.6,
        size * (0.6 + Math.random() * 0.8),
      );
    }
  };

  // ── Stations ────────────────────────────────────────────────────────────
  const play = group();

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
    ).map(([x, z]) => part(sphere, material("ink"), [x, 0.09, z], 0.11)),
  );

  // Drying
  const dry = group();
  const tableTop = part(
    cylinder,
    material("secondary", 0.7),
    [0.2, 0.9, 0],
    [1.3, 0.08, 0.7],
  );
  dry.add(
    tableTop,
    ...(
      [
        [-0.8, 0.45],
        [-0.8, -0.45],
        [1.2, 0.45],
        [1.2, -0.45],
      ] as const
    ).map(([x, z]) =>
      part(cylinder, material("ink"), [x, 0.45, z], [0.05, 0.9, 0.05]),
    ),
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
    part(cylinder, material("ink"), [-2.0, 0.98, -0.2], [0.04, 1.95, 0.04]),
    part(cylinder, material("ink"), [-2.0, 0.03, -0.2], [0.35, 0.05, 0.35]),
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
      material("ink"),
      [0.35, -0.95, -0.08],
      [0.04, 0.95, 0.04],
      [0.08, 0, -0.1],
    ),
    part(
      cylinder,
      material("ink"),
      [-0.35, -0.95, -0.08],
      [0.04, 0.95, 0.04],
      [0.08, 0, 0.1],
    ),
  );
  const vanity = group();
  vanity.add(mirror);

  const stations = [play, bath, dry, vanity];
  scene.add(...stations);

  // ── Dither pass ─────────────────────────────────────────────────────────
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
  });
  // The last frame of the outgoing scene, held while the wipe crosses it.
  const held = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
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
      uHeld: { value: held.texture },
      uRes: { value: new THREE.Vector2(1, 1) },
      uMouse: { value: new THREE.Vector3() },
      uRipples: {
        value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -1)),
      },
      uPalette: {
        value: paletteRgb.map(
          ([r, g, b]) => new THREE.Vector3(r / 255, g / 255, b / 255),
        ),
      },
      uSpread: { value: 0.16 },
      uWipe: { value: -1 },
      uWipeDir: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
  geometries.push(postQuad.geometry);
  const postScene = new THREE.Scene();
  postScene.add(postQuad);
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // ── State ───────────────────────────────────────────────────────────────
  let sceneIndex = clamp(Math.round(options.step), 0, scenes.length - 1);
  let sceneTime = 0;
  let clock = 0;
  let hold = false;
  let idling = false;
  let mood: SalonMood = "idle";
  let reaction: { index: number; start: number } | null = null;
  let wipe: { start: number; direction: number } | null = null;
  // Springs jump straight to their targets on the next update (scene starts,
  // still frames) instead of swinging in from the previous pose.
  let snap = true;
  let stillDirty = true;
  let rendered = false;

  const pose: Pose = { ...restPose };
  const springs = {
    squash: spring(),
    pitch: spring(),
    headYaw: spring(),
    headPitch: spring(),
    headTilt: spring(),
    tailLift: spring(1.8),
    wag: spring(0.5),
    shake: spring(),
    headShake: spring(),
    gait: spring(),
    air: spring(),
    fluff: spring(),
    mess: spring(),
    bow: spring(),
    attention: spring(),
    shy: spring(),
    sad: spring(),
    happy: spring(),
    parallaxX: spring(),
    parallaxY: spring(),
  };
  const earStates: EarState[] = dog.ears.map(() => ({
    swing: spring(),
    flap: spring(0.12),
    tipSwing: spring(),
    tipFlap: spring(),
    swingVelocity: 0,
    flapVelocity: 0,
  }));
  const foamSprings = dog.foam.map(() => spring());
  const phases = { gait: 0, wag: 0, shake: 0, headShake: 0, hop: 0, wings: 0 };
  const blink = { next: 2.2, time: -1, twice: false };
  let twitchIn = 3;
  const emitters = { bubbles: 0, drips: 0, shake: 0, sparkle: 0 };
  const previous = {
    x: 0,
    z: 0,
    lift: 0,
    roll: 0,
    rollVelocity: 0,
    head: new THREE.Vector3(),
    headVelocity: new THREE.Vector3(),
    ball: new THREE.Vector3(),
    fly: new THREE.Vector3(),
  };

  const follow = (
    state: Spring,
    goal: number,
    frequency: number,
    damping: number,
    dt: number,
    force = 0,
  ) => {
    if (snap || dt <= 0) {
      state.value = goal;
      state.velocity = 0;
    } else stepSpring(state, goal, frequency, damping, dt, force);
    return state.value;
  };

  const clearParticles = () => {
    for (const pool of pools) for (const item of pool.items) item.life = 0;
  };
  const showStation = () => {
    stations.forEach((station, index) => {
      station.visible = index === sceneIndex;
    });
  };
  showStation();

  // ── Sizing and pointer ──────────────────────────────────────────────────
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
    held.setSize(width, height);
    camera.aspect = width / height;
    // Portrait panels pull the camera back so the scene's width still fits.
    camera.zoom = Math.min(1, camera.aspect / 1.5);
    camera.updateProjectionMatrix();
    (postMaterial.uniforms.uRes.value as THREE.Vector2).set(width, height);
    wipe = null;
    stillDirty = true;
  };
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  const pointer = {
    ndc: new THREE.Vector2(),
    px: new THREE.Vector2(),
    inside: false,
  };
  const ripples: { x: number; y: number; start: number }[] = [];
  const raycaster = new THREE.Raycaster();
  const readPointer = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    pointer.ndc.set(x * 2 - 1, -(y * 2 - 1));
    pointer.px.set(x * width, (1 - y) * height);
    pointer.inside = true;
  };
  const onMove = (event: PointerEvent) => readPointer(event);
  const onLeave = () => {
    pointer.inside = false;
  };
  const onDown = (event: PointerEvent) => {
    readPointer(event);
    ripples.push({ x: pointer.px.x, y: pointer.px.y, start: clock });
    if (ripples.length > 4) ripples.shift();
    if (!options.reducedMotion())
      reaction = { index: sceneIndex, start: clock };
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("pointerdown", onDown);

  let onScreen = true;
  const intersection = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
  });
  intersection.observe(canvas);

  // ── Scene changes ───────────────────────────────────────────────────────
  const startScene = (index: number, direction: number) => {
    // Hold the frame on screen; the wipe sweeps the new scene over it.
    if (rendered && !options.reducedMotion()) {
      // The pass must not sample the target it draws into (a feedback loop
      // makes WebGL drop the draw), so it reads another texture meanwhile.
      const uniforms = postMaterial.uniforms;
      uniforms.uWipe.value = -1;
      uniforms.uHeld.value = bayer;
      renderer.setRenderTarget(held);
      renderer.render(postScene, postCamera);
      renderer.setRenderTarget(null);
      uniforms.uHeld.value = held.texture;
      wipe = { start: clock, direction };
    }
    sceneIndex = index;
    sceneTime = 0;
    reaction = null;
    snap = true;
    stillDirty = true;
    clearParticles();
    showStation();
    options.onStep(index);
  };

  // ── Looking ─────────────────────────────────────────────────────────────
  const neckBase = new THREE.Vector3();
  const lookPoint = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const side = new THREE.Vector3();
  const mirrorCenter = new THREE.Vector3();
  const dryerCenter = new THREE.Vector3();
  mirror.updateMatrixWorld(true);
  mirror.getWorldPosition(mirrorCenter);
  dryerHead.getWorldPosition(dryerCenter);
  const angles = { yaw: 0, pitch: 0 };

  const locate = (name: LookTarget | "pointer", out: THREE.Vector3) => {
    const ground = scenes[sceneIndex].ground;
    switch (name) {
      case "ahead":
        return out
          .copy(neckBase)
          .addScaledVector(forward, 3)
          .setY(ground + 1.3);
      case "down":
        return out
          .copy(neckBase)
          .addScaledVector(forward, 1.1)
          .setY(ground + 0.1);
      case "up":
        return out
          .copy(neckBase)
          .addScaledVector(forward, 1)
          .setY(neckBase.y + 2.5);
      case "body":
        // Back at its own flank, on the side the camera sees.
        return out
          .copy(neckBase)
          .addScaledVector(forward, -1.2)
          .addScaledVector(side, side.z >= 0 ? 0.7 : -0.7)
          .setY(ground + 0.9);
      case "right":
        return out.set(6, neckBase.y, neckBase.z);
      case "camera":
        return out.copy(camera.position);
      case "ball":
        return out.copy(ball.position);
      case "fly":
        return out.copy(butterfly.position);
      case "bubble":
        return out.copy(escapedBubble.position);
      case "mirror":
        return out.copy(mirrorCenter);
      case "dryer":
        return out.copy(dryerCenter);
      case "pointer":
        raycaster.setFromCamera(pointer.ndc, camera);
        return raycaster.ray.at(camera.position.distanceTo(neckBase), out);
    }
  };
  // Head yaw and pitch, relative to the body, that point at `name`.
  const aim = (name: LookTarget | "pointer", yaw: number) => {
    locate(name, lookPoint).sub(neckBase);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const localX = lookPoint.x * cos - lookPoint.z * sin;
    const localZ = lookPoint.x * sin + lookPoint.z * cos;
    angles.yaw = clamp(Math.atan2(-localZ, localX), -1.6, 1.6);
    angles.pitch = clamp(
      Math.atan2(lookPoint.y, Math.hypot(localX, localZ)),
      -0.7,
      0.7,
    );
    return angles;
  };

  // ── Cues ────────────────────────────────────────────────────────────────
  const headWorld = new THREE.Vector3();
  const noseWorld = new THREE.Vector3();
  const mouthWorld = new THREE.Vector3();
  const dogCenter = new THREE.Vector3();
  const fire = (cue: Cue) => {
    if (cue === "splash") burst(drops, dogCenter, 26, 2.4, 0.035, 1.6);
    else if (cue === "pop") {
      burst(drops, escapedBubble.position, 8, 0.9, 0.025, 0.4);
      burst(sparks, escapedBubble.position, 5, 0.8, 0.04);
    } else if (cue === "fling") {
      lookPoint.copy(headWorld).setY(headWorld.y + 0.25);
      burst(bubbles, lookPoint, 12, 1.6, 0.06, 0.8);
    } else if (cue === "sneeze") burst(bubbles, noseWorld, 14, 1.8, 0.05, 0.4);
    else burst(sparks, headWorld, 18, 1.4, 0.06);
  };

  // ── Update ──────────────────────────────────────────────────────────────
  const up = new THREE.Vector3(0, 1, 0);
  const windQuaternion = new THREE.Quaternion();
  const windDirection = new THREE.Vector3();
  const windOrigin = new THREE.Vector3();
  const windPosition = new THREE.Vector3();
  const windScale = new THREE.Vector3();
  const emitPoint = new THREE.Vector3();
  const headVelocity = new THREE.Vector3();
  const headAcceleration = new THREE.Vector3();

  const update = (dt: number, still: boolean) => {
    const current = scenes[sceneIndex];
    const live = !still && dt > 0;

    // Pose: the scene's tracks, a click reaction on top, then the mood.
    Object.assign(pose, restPose);
    for (const [channel, keys] of sceneTracks[sceneIndex])
      pose[channel] = sample(keys, sceneTime);
    if (reaction && live) {
      const age = clock - reaction.start;
      const played = reactions[reaction.index];
      if (age > played.duration) reaction = null;
      else {
        for (const [channel, keys] of reactionTracks[reaction.index])
          pose[channel] += sample(keys, age);
        for (const [time, cue] of played.cues)
          if (age - dt < time && age >= time) fire(cue);
      }
    }
    const shy = follow(springs.shy, mood === "shy" ? 1 : 0, 2.2, 1, dt);
    const sad = follow(springs.sad, mood === "sad" ? 1 : 0, 2.2, 1, dt);
    const happy = follow(springs.happy, mood === "happy" ? 1 : 0, 2.2, 1, dt);
    if (shy > 0.001) {
      // Typing a hidden password: it shuts its eyes, looks away, lifts a paw.
      pose.eyes = lerp(pose.eyes, 0, shy);
      pose.headPitch -= 0.35 * shy;
      pose.headYaw += 0.45 * shy;
      pose.ears = lerp(pose.ears, -0.6, shy);
      pose.paw = Math.max(pose.paw, 0.7 * shy);
      pose.mouth = lerp(pose.mouth, 0, shy);
      pose.tongue = lerp(pose.tongue, 0, shy);
      pose.wag = lerp(pose.wag, 0.2, shy);
      pose.brows = lerp(pose.brows, -0.5, shy);
    }
    if (sad > 0.001) {
      pose.ears = lerp(pose.ears, -0.9, sad);
      pose.headPitch -= 0.3 * sad;
      pose.brows = lerp(pose.brows, -1, sad);
      pose.tailLift = lerp(pose.tailLift, -1, sad);
      pose.wag = lerp(pose.wag, 0.08, sad);
      pose.wagRate = lerp(pose.wagRate, 0.8, sad);
      pose.mouth = lerp(pose.mouth, 0, sad);
      pose.tongue = lerp(pose.tongue, 0, sad);
      pose.eyes = lerp(pose.eyes, 0.75, sad);
    }
    let hopSquash = 0;
    if (happy > 0.001) {
      if (live) phases.hop += TAU * 1.7 * dt;
      const hop = Math.sin(phases.hop);
      pose.lift += happy * 0.2 * Math.max(0, hop);
      hopSquash = happy * (hop > 0 ? 0.06 * hop : 0.12 * hop);
      pose.mouth = lerp(pose.mouth, 1, happy);
      pose.tongue = lerp(pose.tongue, 1, happy);
      pose.wag = lerp(pose.wag, 1, happy);
      pose.wagRate = lerp(pose.wagRate, 3.6, happy);
      pose.ears = lerp(pose.ears, 0.6, happy);
      pose.brows = lerp(pose.brows, 0.8, happy);
      pose.eyes = Math.max(pose.eyes, happy);
    }

    // ── Root and locomotion. Legs follow the real ground speed, so the
    // stride always matches the travel and feet do not slide.
    const ground = current.ground;
    const yaw = pose.yaw;
    forward.set(Math.cos(yaw), 0, -Math.sin(yaw));
    side.set(Math.sin(yaw), 0, Math.cos(yaw));
    let speed = 0;
    let liftSpeed = 0;
    if (live && !snap) {
      speed = Math.hypot(pose.x - previous.x, pose.z - previous.z) / dt;
      liftSpeed = (pose.lift - previous.lift) / dt;
    }
    previous.x = pose.x;
    previous.z = pose.z;
    previous.lift = pose.lift;
    dog.root.position.set(pose.x, ground, pose.z);
    dog.root.rotation.y = yaw;
    if (live) phases.gait += (TAU * speed * dt) / (0.55 + 0.12 * speed);
    const gait = follow(springs.gait, clamp(speed / 2.5, 0, 1), 3, 1, dt);
    const air = follow(
      springs.air,
      clamp((Math.abs(liftSpeed) - 0.6) / 1.5, 0, 1),
      5,
      1,
      dt,
    );

    if (live) {
      phases.shake += TAU * 5.2 * dt;
      phases.headShake += TAU * 7 * dt;
      phases.wag += TAU * pose.wagRate * dt;
    }
    const shake = follow(springs.shake, clamp(pose.shake, 0, 1.2), 4, 1, dt);
    const headShake = follow(
      springs.headShake,
      clamp(pose.headShake, 0, 1.2),
      5,
      1,
      dt,
    );
    const shakeWave = (lag: number) => Math.sin(phases.shake - lag) * shake;

    const squash = follow(
      springs.squash,
      pose.squash + hopSquash + shake * 0.03 * Math.sin(phases.shake * 2),
      5,
      0.35,
      dt,
    );
    const pitch =
      follow(springs.pitch, pose.pitch, 4, 0.6, dt) +
      pose.sit * 0.5 +
      gait * 0.03 * Math.sin(phases.gait * 2);
    const drop = clamp(pose.crouch, 0, 1) * 0.22;
    const bend = Math.acos(clamp(1 - drop / 0.82, -1, 1));
    // Pitch about the hips rather than the feet.
    const pivotX = -0.2;
    const pivotY = 0.84;
    const cos = Math.cos(pitch);
    const sin = Math.sin(pitch);
    dog.body.position.set(
      pivotX - (pivotX * cos - pivotY * sin),
      pivotY -
        (pivotX * sin + pivotY * cos) +
        pose.lift +
        gait * 0.045 * Math.abs(Math.sin(phases.gait)) -
        drop -
        pose.sit * 0.28 +
        shake * 0.015 * Math.abs(Math.sin(phases.shake * 2)),
      0,
    );
    dog.body.rotation.set(0.012 * drift(clock * 0.4, 4), 0, pitch);
    dog.body.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5);

    const sit = clamp(pose.sit, 0, 1);
    const paw = clamp(pose.paw, 0, 1);
    dog.legs.forEach((leg, index) => {
      const phase = phases.gait + leg.phase;
      let hip = Math.sin(phase) * 0.55 * gait - pitch;
      let knee = -Math.max(0, Math.cos(phase)) * gait * (leg.front ? 0.9 : 0.7);
      if (leg.front) {
        hip += bend + air * 0.7;
        knee += -2 * bend - air * 0.3;
        if (index === 0) {
          hip += paw * 1.1;
          knee -= paw * 1.4;
        }
      } else {
        hip += -bend - air * 0.8 + sit * 1.2;
        knee += 2 * bend + air * 0.3 - sit * 1.8;
      }
      leg.hip.rotation.z = hip;
      leg.knee.rotation.z = knee;
    });

    // ── Head. Look targets blend with an eased turn that dips through an
    // arc; a spring adds the settle. The neck takes part of every turn.
    neckBase.set(
      pose.x + forward.x * 0.7,
      ground + 1.5 + pose.lift,
      pose.z + forward.z * 0.7,
    );
    const looks = current.looks;
    let entry = 0;
    while (entry + 1 < looks.length && looks[entry + 1][0] <= sceneTime)
      entry += 1;
    const [lookStart, lookName, turn] = looks[entry];
    const from = aim(looks[Math.max(entry - 1, 0)][1], yaw);
    const fromYaw = from.yaw;
    const fromPitch = from.pitch;
    const to = aim(lookName, yaw);
    const blend = ease.inOut(clamp((sceneTime - lookStart) / turn, 0, 1));
    let lookYaw = lerp(fromYaw, to.yaw, blend);
    let lookPitch =
      lerp(fromPitch, to.pitch, blend) -
      0.15 *
        Math.sin(Math.PI * blend) *
        Math.min(1, Math.abs(to.yaw - fromYaw));
    // Holding the scene: it watches the pointer instead.
    const attention = follow(
      springs.attention,
      idling && pointer.inside ? 1 : 0,
      1.5,
      1,
      dt,
    );
    if (attention > 0.001) {
      const toPointer = aim("pointer", yaw);
      lookYaw = lerp(lookYaw, toPointer.yaw, attention);
      lookPitch = lerp(lookPitch, toPointer.pitch, attention);
    }
    const headYaw = follow(
      springs.headYaw,
      lookYaw + pose.headYaw + 0.05 * drift(clock * 0.6, 1),
      3,
      0.75,
      dt,
    );
    const headPitch = follow(
      springs.headPitch,
      lookPitch + pose.headPitch - pitch * 0.7 + 0.03 * drift(clock * 0.5, 2),
      3,
      0.75,
      dt,
    );
    const headTilt = follow(
      springs.headTilt,
      pose.headTilt + 0.03 * drift(clock * 0.4, 3),
      3,
      0.6,
      dt,
    );
    const roll =
      headTilt +
      headShake * 0.5 * Math.sin(phases.headShake) +
      0.55 * shakeWave(0);
    dog.neck.rotation.set(0, headYaw * 0.45, headPitch * 0.4);
    dog.head.rotation.set(roll, headYaw * 0.55, headPitch * 0.6);
    dog.chestSkin.rotation.x = 0.4 * shakeWave(0.8);
    dog.rumpSkin.rotation.x = 0.35 * shakeWave(1.6);

    dog.root.updateMatrixWorld(true);
    dog.head.getWorldPosition(headWorld);
    dog.head.localToWorld(noseWorld.set(0.47, 0, 0));
    dog.jaw.localToWorld(mouthWorld.set(0.24, 0, 0));
    dogCenter.set(pose.x, ground + 1.0 + pose.lift, pose.z);

    // Head motion drives the ears and tail: inertia, not keyframes.
    let rollAcceleration = 0;
    if (live && !snap) {
      headVelocity.copy(headWorld).sub(previous.head).divideScalar(dt);
      headAcceleration
        .copy(headVelocity)
        .sub(previous.headVelocity)
        .divideScalar(dt)
        .clampLength(0, 40);
      const rollVelocity = (roll - previous.roll) / dt;
      rollAcceleration = clamp(
        (rollVelocity - previous.rollVelocity) / dt,
        -900,
        900,
      );
      previous.rollVelocity = rollVelocity;
      previous.headVelocity.copy(headVelocity);
    } else {
      headAcceleration.set(0, 0, 0);
      previous.headVelocity.set(0, 0, 0);
      previous.rollVelocity = 0;
    }
    previous.head.copy(headWorld);
    previous.roll = roll;
    const forwardAcceleration = headAcceleration.dot(forward);

    // ── Face
    if (live) {
      blink.next -= dt;
      if (blink.next <= 0) {
        blink.time = 0;
        blink.twice = Math.random() < 0.2;
        blink.next = 1.6 + Math.random() * 3.6;
      } else if (blink.time >= 0) {
        blink.time += dt;
        if (blink.time > (blink.twice ? 0.42 : 0.2)) blink.time = -1;
      }
    } else blink.time = -1;
    const blinking =
      blink.time < 0
        ? 0
        : blinkAmount(blink.time > 0.22 ? blink.time - 0.22 : blink.time);
    const open = clamp(pose.eyes, 0, 1.25);
    const wink = clamp(pose.wink, 0, 1);
    dog.eyes.forEach((eye, index) => {
      const openness = open * (index === 0 ? 1 - wink : 1) * (1 - blinking);
      eye.scale.set(
        1 + Math.max(0, open - 1) * 0.5,
        Math.max(0.1, openness),
        1 + Math.max(0, open - 1) * 0.5,
      );
    });
    const brows = clamp(pose.brows, -1, 1);
    dog.brows.forEach((brow, index) => {
      const sideSign = index === 0 ? 1 : -1;
      brow.position.y =
        0.18 + 0.025 * brows + (index === 0 ? -0.02 : 0.02) * wink;
      // Worried brows lift at the inner end.
      brow.rotation.set(
        sideSign * Math.max(0, -brows) * 0.4,
        -0.35 * sideSign,
        0,
      );
    });
    const mouth = clamp(pose.mouth, 0, 1);
    const pant = mouth > 0.5 ? 0.06 * mouth * Math.sin(clock * TAU * 2.6) : 0;
    dog.jaw.rotation.z = -(0.45 * mouth + pant);
    const tongue = clamp(pose.tongue, 0, 1);
    const tip = Math.min(tongue, 0.3) / 0.3;
    const hang = Math.max(0, tongue - 0.3) / 0.7;
    const wind = clamp(pose.wind, 0, 1);
    dog.tongue.position.x = 0.06 + 0.12 * tip + 0.06 * hang;
    dog.tongue.rotation.z =
      -(0.25 + 0.65 * mouth) * hang +
      pant * 1.5 +
      wind * 0.25 * Math.sin(clock * TAU * 4.5);
    dog.tongue.scale.set(1 + 0.45 * hang, 1, 1 + 0.1 * hang);

    // Breathing never stops; panting adds a quicker beat.
    const breath =
      0.02 * Math.sin(clock * TAU * 0.3) +
      (mouth > 0.5 ? 0.012 * Math.sin(clock * TAU * 2.6) : 0);
    const wet = clamp(pose.wet, 0, 1);
    const slim = 1 - 0.07 * wet;
    dog.chestSkin.scale.set(1, slim * (1 + breath), slim * (1 + breath));
    dog.rumpSkin.scale.set(1, slim, slim);
    furMaterial.color.lerpColors(colors.fur, colors.furWet, wet);
    furLightMaterial.color.lerpColors(colors.furLight, colors.furLightWet, wet);
    furDeepMaterial.color.lerpColors(colors.furDeep, colors.furDeepWet, wet);

    // ── Ears: floppy springs pushed by the head's acceleration, with a
    // second, lagging spring for the tips.
    if (live) {
      twitchIn -= dt;
      if (twitchIn <= 0) {
        twitchIn = 2.5 + Math.random() * 4;
        const twitched = earStates[Math.random() < 0.5 ? 0 : 1];
        twitched.swing.velocity += 4;
        twitched.flap.velocity += 3;
      }
    }
    const ears = clamp(pose.ears, -1, 1);
    const mess = follow(springs.mess, pose.mess, 3, 0.4, dt);
    dog.ears.forEach((ear, index) => {
      const state = earStates[index];
      let swingGoal = ears > 0 ? 0.15 * ears : 0.55 * ears;
      let flapGoal =
        0.12 + (ears > 0 ? 0.28 * ears : -0.04 * ears) - 0.08 * wet;
      // After the shake the right ear stays flipped out.
      if (ear.side === 1) flapGoal += 0.9 * Math.max(0, mess);
      swingGoal = lerp(
        swingGoal,
        -1.25 + 0.15 * Math.sin(clock * 23 + ear.side),
        wind,
      );
      flapGoal = lerp(
        flapGoal,
        0.5 + 0.2 * Math.sin(clock * 19 + ear.side * 2),
        wind,
      );
      const frequency = lerp(3.2, 2.4, wet);
      const damping = lerp(0.18, 0.4, wet);
      follow(
        state.swing,
        swingGoal,
        frequency,
        damping,
        dt,
        -forwardAcceleration * 10,
      );
      follow(
        state.flap,
        flapGoal,
        frequency,
        damping,
        dt,
        -headAcceleration.y * 13 + ear.side * rollAcceleration * 0.7,
      );
      state.swing.value = clamp(state.swing.value, -1.6, 1);
      state.flap.value = clamp(state.flap.value, -0.3, 1.6);
      const swingAcceleration = live
        ? (state.swing.velocity - state.swingVelocity) / dt
        : 0;
      const flapAcceleration = live
        ? (state.flap.velocity - state.flapVelocity) / dt
        : 0;
      state.swingVelocity = state.swing.velocity;
      state.flapVelocity = state.flap.velocity;
      follow(state.tipSwing, 0, 4, 0.25, dt, -swingAcceleration * 0.5);
      follow(state.tipFlap, 0, 4, 0.25, dt, -flapAcceleration * 0.5);
      state.tipSwing.value = clamp(state.tipSwing.value, -0.8, 0.8);
      state.tipFlap.value = clamp(state.tipFlap.value, -0.8, 0.8);
      ear.base.rotation.set(-ear.side * state.flap.value, 0, state.swing.value);
      ear.tip.rotation.set(
        -ear.side * state.tipFlap.value,
        0,
        state.tipSwing.value,
      );
    });

    // ── Tail: the wag travels down the plume as a delayed wave. Its phase
    // accumulates, so changing speed never makes it jump.
    const wag = follow(springs.wag, clamp(pose.wag, 0, 1.2), 2, 1, dt);
    dog.tailRoot.rotation.y = wag * 0.55 * Math.sin(phases.wag);
    dog.tailRoot.rotation.z = follow(
      springs.tailLift,
      1.8 - 0.55 * pose.tailLift + 0.25 * wet,
      2.5,
      0.4,
      dt,
      headAcceleration.y * 6,
    );
    dog.tail.forEach((segment, index) => {
      segment.rotation.x =
        wag * 0.3 * Math.sin(phases.wag - (index + 1) * 0.6) +
        0.5 * shakeWave(2.4 + index * 0.3);
      segment.rotation.z = 0.12 - 0.08 * pose.tailLift + 0.06 * wet;
    });

    // ── Coat
    const fluff = follow(springs.fluff, pose.fluff, 2.6, 0.45, dt);
    dog.tufts.forEach((tuft, index) => {
      const amount = clamp(
        fluff * 1.4 - (index / dog.tufts.length) * 0.4,
        0,
        1.3,
      );
      tuft.scale.setScalar(
        0.001 +
          amount *
            (0.09 + 0.015 * Math.sin(index * 1.7)) *
            (1 + shake * 0.06 * Math.sin(phases.shake * 2 + index)),
      );
    });
    for (const tuft of dog.messy)
      tuft.scale
        .copy(tuft.userData.size as THREE.Vector3)
        .multiplyScalar(Math.max(0.001, mess));
    dog.foam.forEach((blob, index) => {
      const amount = follow(
        foamSprings[index],
        clamp(pose.foam * 1.6 - index * 0.06, 0, 1),
        4,
        0.45,
        dt,
      );
      blob.scale.setScalar(
        0.001 + Math.max(0, amount) * (blob.userData.size as number),
      );
    });
    const bow = follow(springs.bow, pose.bow, 3, 0.4, dt);
    dog.bow.scale.setScalar(0.001 + 0.6 * Math.max(0, bow));
    const glints = clamp(pose.glints, 0, 1);
    dog.glints.children.forEach((glint, index) => {
      // Slow twinkles; nothing flashes.
      const twinkle =
        Math.max(0, Math.sin(clock * (1.6 + index * 0.23) + index * 1.9)) ** 3;
      glint.scale.setScalar(0.001 + glints * twinkle * 1.1);
      glint.rotation.z = clock * 0.6 + index;
    });

    // ── Props
    ball.visible = pose.ball > 0.01;
    if (ball.visible) {
      ball.position.set(pose.ballX, pose.ballY, pose.ballZ);
      ball.position.lerp(mouthWorld, clamp(pose.ballMouth, 0, 1));
      const rolled = pose.ballMouth < 0.5 && live && !snap;
      if (rolled) {
        ball.rotation.z -= (ball.position.x - previous.ball.x) / 0.17;
        ball.rotation.x += (ball.position.z - previous.ball.z) / 0.17;
      }
      previous.ball.copy(ball.position);
    }
    butterfly.visible = pose.fly > 0.01;
    if (butterfly.visible) {
      butterfly.position.set(
        pose.flyX,
        pose.flyY + 0.08 * Math.sin(clock * 7.3),
        pose.flyZ + 0.05 * Math.sin(clock * 5.1),
      );
      const dx = butterfly.position.x - previous.fly.x;
      const dz = butterfly.position.z - previous.fly.z;
      if (Math.abs(dx) + Math.abs(dz) > 1e-4)
        butterfly.rotation.y = Math.atan2(-dz, dx);
      previous.fly.copy(butterfly.position);
      if (live) phases.wings += TAU * 7 * dt;
      const flap = 0.2 + 1.0 * (0.5 + 0.5 * Math.sin(phases.wings));
      wings[0].rotation.x = -flap;
      wings[1].rotation.x = flap;
      butterfly.scale.setScalar(1.6 * clamp(pose.fly, 0, 1));
    }
    escapedBubble.visible = pose.bubble > 0.01;
    if (escapedBubble.visible) {
      escapedBubble.position.set(
        pose.bubbleX + 0.06 * Math.sin(clock * 2.3),
        pose.bubbleY + 0.04 * Math.sin(clock * 3.1),
        pose.bubbleZ,
      );
      escapedBubble.scale.setScalar(0.11 * Math.max(0, pose.bubble));
    }

    if (sceneIndex === 1) {
      const amplitude = 0.015 + 0.05 * clamp(pose.splash, 0, 1);
      const positions = water.geometry.attributes.position;
      for (let index = 0; index < positions.count; index += 1) {
        const x = waterBase[index * 3];
        const y = waterBase[index * 3 + 1];
        const radius = Math.hypot(x, y);
        positions.setZ(
          index,
          Math.sin(x * 6 + clock * 3) *
            Math.cos(y * 5 + clock * 2) *
            0.4 *
            amplitude +
            Math.sin(radius * 10 - clock * 8) * pose.splash * 0.04,
        );
      }
      positions.needsUpdate = true;
    }
    if (sceneIndex === 2) {
      dryerHead.lookAt(dogCenter.x, dogCenter.y + 0.3, dogCenter.z);
      dryerHead.getWorldPosition(windOrigin);
      windDirection.copy(dogCenter).sub(windOrigin).normalize();
      windQuaternion.setFromUnitVectors(up, windDirection);
      for (let index = 0; index < 36; index += 1) {
        const phase = (clock * 1.3 + index / 36) % 1;
        const spread = phase * 0.5;
        windPosition
          .copy(windOrigin)
          .addScaledVector(windDirection, 0.5 + phase * 2.6);
        windPosition.x += Math.sin(index * 12.9) * spread;
        windPosition.y += Math.sin(index * 7.3 + clock * 4) * spread;
        windPosition.z += Math.cos(index * 5.1) * spread;
        const fade = Math.sin(phase * Math.PI) * wind;
        windScale.set(0.018 * fade, 0.16 * fade, 0.018 * fade);
        scratch.compose(windPosition, windQuaternion, windScale);
        windMesh.setMatrixAt(index, scratch);
      }
      windMesh.instanceMatrix.needsUpdate = true;
    }

    // ── Particles
    if (live) {
      if (sceneIndex === 1) {
        emitters.bubbles += dt;
        while (emitters.bubbles > 0.4) {
          emitters.bubbles -= 0.4;
          const angle = Math.random() * TAU;
          const radius = Math.sqrt(Math.random()) * 0.85;
          emitPoint.set(
            Math.cos(angle) * radius * 1.4,
            0.76,
            Math.sin(angle) * radius,
          );
          emitVelocity.set(0, 0.25 + Math.random() * 0.3, 0);
          emit(
            bubbles,
            emitPoint,
            emitVelocity,
            2.5 + Math.random() * 2,
            0.04 + Math.random() * 0.07,
          );
        }
        if (pointer.inside) {
          raycaster.setFromCamera(pointer.ndc, camera);
          const hit = raycaster.intersectObject(bubbles.mesh)[0];
          if (hit?.instanceId !== undefined) {
            const item = bubbles.items[hit.instanceId];
            burst(drops, item.position, 6, 0.8, 0.025, 0.6);
            item.life = 0;
          }
        }
      } else if (wet > 0.3) {
        emitters.drips += dt * wet * 6;
        while (emitters.drips > 1) {
          emitters.drips -= 1;
          emitPoint
            .copy(dogCenter)
            .addScaledVector(forward, (Math.random() - 0.4) * 1.1);
          emitPoint.y -= 0.35;
          emitVelocity.set(0, -0.3, 0);
          emit(
            drops,
            emitPoint,
            emitVelocity,
            0.8,
            0.02 + Math.random() * 0.015,
          );
        }
      }
      // Drops leave the coat tangentially to the roll of the shake.
      emitters.shake += dt * shake * 120 * Math.max(wet, 0.12);
      const spin = Math.sign(Math.cos(phases.shake - 0.8)) || 1;
      while (emitters.shake > 1) {
        emitters.shake -= 1;
        const around = Math.random() * TAU;
        const along = (Math.random() - 0.5) * 1.2;
        emitPoint
          .copy(dogCenter)
          .addScaledVector(forward, along)
          .addScaledVector(side, Math.sin(around) * 0.38);
        emitPoint.y += Math.cos(around) * 0.38;
        emitVelocity
          .copy(side)
          .multiplyScalar(Math.cos(around) * 3 * spin + Math.sin(around) * 1.5);
        emitVelocity.y =
          -Math.sin(around) * 3 * spin + Math.cos(around) * 1.5 + 1.2;
        emit(drops, emitPoint, emitVelocity, 0.9, 0.025 + Math.random() * 0.02);
      }
      if (glints > 0.5) {
        emitters.sparkle += dt;
        while (emitters.sparkle > 0.35) {
          emitters.sparkle -= 0.35;
          emitPoint
            .copy(dogCenter)
            .add(
              emitVelocity.set(
                (Math.random() - 0.5) * 1.8,
                (Math.random() - 0.3) * 1.2,
                (Math.random() - 0.5) * 1.2,
              ),
            );
          emit(
            sparks,
            emitPoint,
            emitVelocity.set(0, 0.15, 0),
            1.2,
            0.04 + Math.random() * 0.04,
          );
        }
      }
    }
    updatePool(bubbles, dt, (item) => {
      item.position.addScaledVector(item.velocity, dt);
      item.position.x += Math.sin(clock * 3 + item.position.y * 6) * 0.15 * dt;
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

    // ── Camera: the scene's framing plus a small, spring-smoothed parallax
    // from the pointer. No idle sway: the dog is what moves.
    const view = current.view;
    const parallaxX = follow(
      springs.parallaxX,
      pointer.inside ? pointer.ndc.x * 0.35 : 0,
      0.7,
      1,
      dt,
    );
    const parallaxY = follow(
      springs.parallaxY,
      pointer.inside ? pointer.ndc.y * 0.2 : 0,
      0.7,
      1,
      dt,
    );
    camera.position.set(
      view.camera[0] + pose.camX + parallaxX,
      view.camera[1] + pose.camY + parallaxY,
      view.camera[2] + pose.camZ,
    );
    camera.lookAt(
      view.look[0] + pose.camX * 0.5 + pose.aimX,
      view.look[1] + pose.aimY,
      view.look[2] + pose.aimZ,
    );

    snap = false;
  };

  const draw = () => {
    const uniforms = postMaterial.uniforms;
    const progress = wipe ? (clock - wipe.start) / WIPE_SECONDS : 1;
    if (wipe && progress >= 1) wipe = null;
    uniforms.uWipe.value = wipe ? ease.inOut(progress) : -1;
    uniforms.uWipeDir.value = wipe?.direction ?? 1;
    (uniforms.uMouse.value as THREE.Vector3).set(
      pointer.px.x,
      pointer.px.y,
      pointer.inside ? 1 : 0,
    );
    (uniforms.uRipples.value as THREE.Vector3[]).forEach((slot, index) => {
      const ripple = ripples[index];
      const age = ripple ? clock - ripple.start : -1;
      slot.set(ripple?.x ?? 0, ripple?.y ?? 0, ripple && age < 1.6 ? age : -1);
    });
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);
    rendered = true;
  };

  // Advances the choreography. At the end of the acting, a held scene idles
  // in place; otherwise the exit plays and the next scene starts.
  const advance = (dt: number) => {
    const current = scenes[sceneIndex];
    const before = sceneTime;
    let next = sceneTime + dt;
    if (hold && sceneTime <= current.main && next > current.main)
      next = current.main;
    sceneTime = next;
    idling = hold && sceneTime === current.main;
    update(dt, false);
    for (const [time, cue] of current.cues)
      if (before < time && sceneTime >= time) fire(cue);
    options.onProgress(Math.min(sceneTime / current.end, 1));
    if (sceneTime >= current.end)
      startScene((sceneIndex + 1) % scenes.length, current.exit);
  };

  const showStill = () => {
    sceneTime = scenes[sceneIndex].still;
    wipe = null;
    reaction = null;
    idling = false;
    snap = true;
    clearParticles();
    update(0, true);
    draw();
    stillDirty = false;
  };

  // ── Loop ────────────────────────────────────────────────────────────────
  let frame = 0;
  let last = 0;
  let wasStill = false;
  const render = (now: number) => {
    frame = requestAnimationFrame(render);
    if (!onScreen || document.hidden) {
      last = 0;
      return;
    }
    // Reduced motion: one still pose, redrawn only when something changes.
    if (options.reducedMotion()) {
      if (stillDirty || !wasStill) showStill();
      wasStill = true;
      last = 0;
      return;
    }
    if (wasStill) {
      wasStill = false;
      snap = true;
    }
    // After a pause, resume with one nominal frame instead of a jump.
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    clock += dt;
    advance(dt);
    draw();
  };
  frame = requestAnimationFrame(render);

  return {
    goTo(step) {
      const index = clamp(Math.round(step), 0, scenes.length - 1);
      if (index === sceneIndex) return;
      startScene(index, index > sceneIndex ? 1 : -1);
    },
    setHold(next) {
      hold = next;
    },
    setMood(next) {
      mood = next;
      stillDirty = true;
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
      held.dispose();
      renderer.dispose();
    },
  };
}
