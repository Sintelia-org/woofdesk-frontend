import * as THREE from "three";

export type Vec3 = [number, number, number];

export type Kit = {
  sphere: THREE.BufferGeometry;
  cone: THREE.BufferGeometry;
  part: (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: Vec3,
    scale?: Vec3 | number,
    rotation?: Vec3,
  ) => THREE.Mesh;
  group: (position?: Vec3, ...children: THREE.Object3D[]) => THREE.Group;
  materials: Record<
    | "fur"
    | "furLight"
    | "furDeep"
    | "nose"
    | "eye"
    | "catchlight"
    | "brow"
    | "tongue"
    | "collar"
    | "tag"
    | "foam"
    | "bow"
    | "glint",
    THREE.Material
  >;
};

export type Leg = {
  hip: THREE.Group;
  knee: THREE.Group;
  front: boolean;
  /** Trot pairs move diagonally: front-left with back-right. */
  phase: number;
};
export type Ear = {
  base: THREE.Group;
  tip: THREE.Group;
  side: 1 | -1;
};

/**
 * The rig the choreography drives. The dog faces +x and stands on y = 0;
 * `+z` is its right side. Euler orders put yaw outermost so a head can turn,
 * nod and tilt independently.
 */
export type Golden = {
  root: THREE.Group;
  body: THREE.Group;
  chestSkin: THREE.Group;
  rumpSkin: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  tongue: THREE.Group;
  /** Index 0 is the right eye (+z), the one that winks. */
  eyes: THREE.Group[];
  brows: THREE.Mesh[];
  ears: Ear[];
  legs: Leg[];
  tailRoot: THREE.Group;
  tail: THREE.Group[];
  /** Extra volume the dryer blows up, ordered head to tail. */
  tufts: THREE.Mesh[];
  /** Hair sticking up on the head after the shake. */
  messy: THREE.Mesh[];
  foam: THREE.Mesh[];
  bow: THREE.Group;
  glints: THREE.Group;
};

// Points spread evenly over an ellipsoid (golden-angle spiral).
const spiral = (count: number, center: Vec3, radii: Vec3) =>
  Array.from({ length: count }, (_, index): Vec3 => {
    const y = 1 - (index / Math.max(count - 1, 1)) * 2;
    const ring = Math.sqrt(1 - y * y);
    const angle = index * 2.39996;
    return [
      center[0] + Math.cos(angle) * ring * radii[0],
      center[1] + y * radii[1],
      center[2] + Math.sin(angle) * ring * radii[2],
    ];
  });

/** An original golden retriever built from primitives, so it dithers well. */
export function buildGolden({ sphere, cone, part, group, materials }: Kit) {
  const m = materials;
  const root = group();
  const body = group();
  root.add(body);

  // ── Torso: two skins that roll separately so the shake travels as a wave.
  const chestSkin = group(
    [0.3, 1.0, 0],
    part(sphere, m.fur, [0, 0, 0], [0.42, 0.37, 0.32]),
    part(sphere, m.fur, [-0.26, 0, 0], [0.38, 0.29, 0.27]),
    // Feathered chest and the lighter ruff under it.
    part(sphere, m.furLight, [0.2, -0.18, 0], [0.24, 0.3, 0.28]),
    part(sphere, m.furLight, [0.22, -0.42, 0.07], [0.1, 0.12, 0.1]),
    part(sphere, m.furLight, [0.2, -0.43, -0.07], [0.1, 0.12, 0.1]),
  );
  const rumpSkin = group(
    [-0.38, 1.0, 0],
    part(sphere, m.fur, [0, 0, 0], [0.35, 0.32, 0.29]),
    part(sphere, m.fur, [0.22, -0.02, 0], [0.32, 0.26, 0.25]),
    // Feathering on the thighs and belly.
    part(sphere, m.furLight, [-0.06, -0.22, 0.2], [0.2, 0.2, 0.1]),
    part(sphere, m.furLight, [-0.06, -0.22, -0.2], [0.2, 0.2, 0.1]),
    part(sphere, m.furLight, [0.3, -0.3, 0], [0.32, 0.08, 0.2]),
  );
  for (const skin of [chestSkin, rumpSkin]) skin.rotation.order = "XYZ";
  body.add(chestSkin, rumpSkin);

  // ── Legs: hip and knee pivots, feathered at the back of the front legs.
  const legs: Leg[] = (
    [
      [0.32, 0.17, true, 0],
      [0.32, -0.17, true, Math.PI],
      [-0.42, 0.17, false, Math.PI],
      [-0.42, -0.17, false, 0],
    ] as const
  ).map(([x, z, front, phase]) => {
    const knee = group(
      [0, -0.41, 0],
      part(sphere, m.fur, [0, -0.17, 0], [0.065, 0.2, 0.065]),
      part(sphere, m.furLight, [0.04, -0.36, 0], [0.085, 0.05, 0.08]),
    );
    const hip = group(
      [x, 0.84, z],
      front
        ? part(sphere, m.fur, [0, -0.2, 0], [0.085, 0.24, 0.085])
        : part(sphere, m.fur, [0, -0.17, 0], [0.12, 0.26, 0.1]),
      front
        ? part(sphere, m.furLight, [-0.06, -0.2, 0], [0.05, 0.16, 0.06])
        : part(sphere, m.furLight, [-0.08, -0.24, 0], [0.06, 0.14, 0.07]),
      knee,
    );
    body.add(hip);
    return { hip, knee, front, phase };
  });

  // ── Tail: a feathered plume, segments bending sideways (x) and down (z).
  const tailRoot = group([-0.72, 1.12, 0]);
  tailRoot.rotation.order = "YZX";
  body.add(tailRoot);
  const tail: THREE.Group[] = [];
  let parent: THREE.Object3D = tailRoot;
  for (let index = 0; index < 6; index += 1) {
    const taper = 1 - index * 0.11;
    const plume = Math.sin(((index + 1) / 7) * Math.PI);
    const segment = group(
      [0, index === 0 ? 0 : 0.13, 0],
      part(sphere, m.fur, [0, 0.07, 0], [0.055 * taper, 0.09, 0.055 * taper]),
      // The plume hangs below the tail: local -x once the tail points back.
      part(
        sphere,
        index % 2 ? m.furLight : m.fur,
        [-0.05 - plume * 0.03, 0.07, 0],
        [0.06 + plume * 0.06, 0.1, 0.035],
      ),
    );
    parent.add(segment);
    tail.push(segment);
    parent = segment;
  }

  // ── Collar with the WoofDesk tag.
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.032, 10, 32),
    m.collar,
  );
  collar.position.set(0.56, 1.2, 0);
  collar.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0.45, 1, 0).normalize(),
  );
  collar.castShadow = true;
  body.add(collar, part(sphere, m.tag, [0.74, 1.08, 0], [0.025, 0.05, 0.05]));

  // ── Neck and head. The neck takes part of every head turn.
  const neck = group(
    [0.52, 1.18, 0],
    part(sphere, m.fur, [0.08, 0.14, 0], [0.24, 0.3, 0.24], [0, 0, -0.5]),
    part(sphere, m.furLight, [0.13, 0.0, 0], [0.22, 0.24, 0.25]),
  );
  neck.rotation.order = "YZX";
  body.add(neck);

  const head = group(
    [0.18, 0.36, 0],
    // Broad skull, a gentle stop and a lighter muzzle.
    part(sphere, m.fur, [0.02, 0.06, 0], [0.27, 0.25, 0.25]),
    part(sphere, m.furLight, [0.12, -0.04, 0.12], [0.13, 0.12, 0.1]),
    part(sphere, m.furLight, [0.12, -0.04, -0.12], [0.13, 0.12, 0.1]),
    part(sphere, m.fur, [0.2, 0.02, 0], [0.17, 0.09, 0.12]),
    part(sphere, m.furLight, [0.28, -0.05, 0], [0.2, 0.12, 0.14]),
    part(sphere, m.nose, [0.47, -0.01, 0], [0.055, 0.045, 0.065]),
  );
  head.rotation.order = "YZX";
  // A slightly big head reads better at the dither's resolution.
  head.scale.setScalar(1.1);
  neck.add(head);

  const tongue = group(
    [0.06, 0, 0],
    part(sphere, m.tongue, [0.1, -0.005, 0], [0.1, 0.022, 0.06]),
  );
  const jaw = group(
    [0.12, -0.13, 0],
    part(sphere, m.furLight, [0.14, -0.01, 0], [0.16, 0.05, 0.1]),
    tongue,
  );
  head.add(jaw);

  const eyes: THREE.Group[] = [];
  const brows: THREE.Mesh[] = [];
  for (const side of [1, -1]) {
    const eye = group(
      [0.19, 0.1, 0.135 * side],
      part(sphere, m.eye, [0, 0, 0], [0.05, 0.056, 0.045]),
      part(sphere, m.catchlight, [0.035, 0.022, 0.012 * side], 0.015),
    );
    eye.rotation.y = -0.35 * side;
    eyes.push(eye);
    const brow = part(
      sphere,
      m.brow,
      [0.19, 0.18, 0.12 * side],
      [0.034, 0.016, 0.06],
    );
    brows.push(brow);
    head.add(eye, brow);
  }

  // Long ears hanging from the skull, in two segments for follow-through.
  const ears: Ear[] = ([1, -1] as const).map((side) => {
    const tip = group(
      [0, -0.24, 0.01 * side],
      part(sphere, m.furDeep, [0, -0.09, 0], [0.12, 0.12, 0.05]),
      part(sphere, m.furLight, [-0.05, -0.13, 0], [0.07, 0.07, 0.04]),
    );
    const base = group(
      [-0.04, 0.12, 0.2 * side],
      part(sphere, m.furDeep, [0, -0.13, 0.03 * side], [0.13, 0.16, 0.055]),
      tip,
    );
    base.rotation.order = "XZY";
    head.add(base);
    return { base, tip, side };
  });

  const messy = (
    [
      [-0.02, 0.3, 0.04, 0.4, 0.2],
      [0.06, 0.29, -0.06, -0.3, -0.25],
      [-0.1, 0.27, -0.02, 0.1, 0.5],
      [0.02, 0.31, 0.1, 0.6, -0.1],
    ] as const
  ).map(([x, y, z, tiltX, tiltZ]) => {
    const tuft = part(
      sphere,
      m.furLight,
      [x, y, z],
      [0.035, 0.08, 0.035],
      [tiltX, 0, tiltZ],
    );
    tuft.castShadow = false;
    tuft.userData.size = tuft.scale.clone();
    tuft.scale.setScalar(0.001);
    head.add(tuft);
    return tuft;
  });

  // Fluff over the torso, sorted head to tail so it puffs up as a wave.
  const tufts = spiral(34, [-0.04, 1.02, 0], [0.6, 0.31, 0.28])
    .sort((left, right) => right[0] - left[0])
    .map((position, index) => {
      const tuft = part(sphere, index % 4 ? m.fur : m.furLight, position, 0.09);
      tuft.castShadow = false;
      tuft.scale.setScalar(0.001);
      body.add(tuft);
      return tuft;
    });

  // Shampoo foam on the head and back.
  const foam = [
    ...(
      [
        [-0.02, 0.3, 0, 0.12],
        [0.09, 0.28, 0.09, 0.09],
        [-0.11, 0.27, -0.08, 0.1],
        [0.05, 0.36, -0.05, 0.08],
        [-0.07, 0.36, 0.07, 0.07],
      ] as const
    ).map(([x, y, z, size]) => {
      const blob = part(sphere, m.foam, [x, y, z], size);
      head.add(blob);
      return blob;
    }),
    ...(
      [
        [0.3, 1.4, 0.05, 0.13],
        [0.05, 1.33, -0.08, 0.12],
        [-0.25, 1.35, 0.06, 0.12],
        [-0.45, 1.34, -0.04, 0.11],
        [0.15, 1.38, 0.12, 0.09],
      ] as const
    ).map(([x, y, z, size]) => {
      const blob = part(sphere, m.foam, [x, y, z], size);
      body.add(blob);
      return blob;
    }),
  ];
  for (const blob of foam) {
    blob.userData.size = blob.scale.x;
    blob.scale.setScalar(0.001);
  }

  // Finishing touch for the mirror: a bow by the right ear.
  const bow = group([-0.02, 0.24, 0.16]);
  for (const side of [1, -1]) {
    const loop = part(
      cone,
      m.bow,
      [0, 0, 0.09 * side],
      [1, 1, 0.55],
      [(-side * Math.PI) / 2, 0, 0],
    );
    bow.add(loop);
  }
  bow.add(part(sphere, m.bow, [0, 0, 0], 0.045));
  bow.rotation.x = 0.5;
  bow.scale.setScalar(0.001);
  head.add(bow);

  // Cartoon glints around the freshly groomed dog.
  const glints = group();
  for (const position of [
    [0.95, 2.05, 0.35],
    [-0.4, 1.75, 0.45],
    [0.3, 2.4, -0.25],
    [1.15, 1.3, -0.3],
    [-0.85, 1.3, -0.2],
  ] as const) {
    const glint = group(
      [...position],
      part(cone, m.glint, [0, 0.06, 0], [0.12, 0.45, 0.12]),
      part(cone, m.glint, [0, -0.06, 0], [0.12, 0.45, 0.12], [Math.PI, 0, 0]),
      part(
        cone,
        m.glint,
        [0.06, 0, 0],
        [0.12, 0.45, 0.12],
        [0, 0, -Math.PI / 2],
      ),
      part(
        cone,
        m.glint,
        [-0.06, 0, 0],
        [0.12, 0.45, 0.12],
        [0, 0, Math.PI / 2],
      ),
    );
    for (const child of glint.children) child.castShadow = false;
    glint.scale.setScalar(0.001);
    glints.add(glint);
  }
  root.add(glints);

  return {
    root,
    body,
    chestSkin,
    rumpSkin,
    neck,
    head,
    jaw,
    tongue,
    eyes,
    brows,
    ears,
    legs,
    tailRoot,
    tail,
    tufts,
    messy,
    foam,
    bow,
    glints,
  } satisfies Golden;
}
