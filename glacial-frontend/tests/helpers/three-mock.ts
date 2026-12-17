/**
 * Minimal stand-in for `three` (jsdom has no WebGL). Every class records its
 * construction so tests can assert how the scene is composed and torn down.
 */
export const tracker = {
  renderers: [] as FakeRenderer[],
  controls: [] as FakeControls[],
  scenes: [] as FakeObject[],
  meshes: [] as FakeObject[],
  disposed: { geometry: 0, material: 0 },
  reset() {
    this.renderers = [];
    this.controls = [];
    this.scenes = [];
    this.meshes = [];
    this.disposed = { geometry: 0, material: 0 };
  },
};

class Vec {
  x = 0;
  y = 0;
  z = 0;
  set(x: number, y: number, z: number) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
}

export class FakeObject {
  position = new Vec();
  rotation = new Vec();
  children: FakeObject[] = [];
  geometry?: { dispose: () => void };
  material?: { dispose: () => void };
  castShadow = false;
  receiveShadow = false;
  shadow = {
    mapSize: new Vec(),
    camera: { left: 0, right: 0, top: 0, bottom: 0, near: 0, far: 0 },
  };
  constructor(..._args: unknown[]) {}
  add(child: FakeObject) {
    this.children.push(child);
  }
  remove(child: FakeObject) {
    this.children = this.children.filter((c) => c !== child);
  }
  traverse(cb: (o: FakeObject) => void) {
    cb(this);
    this.children.forEach((c) => c.traverse(cb));
  }
}

class FakeGeometry {
  constructor(..._args: unknown[]) {}
  dispose() {
    tracker.disposed.geometry++;
  }
}

class FakeMaterial {
  constructor(public params: Record<string, unknown> = {}) {}
  dispose() {
    tracker.disposed.material++;
  }
}

export class FakeRenderer {
  domElement = document.createElement('canvas');
  shadowMap = { enabled: false, type: 0 };
  size: [number, number] | null = null;
  rendered = 0;
  disposed = false;
  pixelRatio = 0;
  toneMapping = 0;
  toneMappingExposure = 0;
  outputColorSpace = '';
  constructor(public options: unknown) {
    tracker.renderers.push(this);
  }
  setPixelRatio(value: number) {
    this.pixelRatio = value;
  }
  setClearColor() {}
  setSize(w: number, h: number) {
    this.size = [w, h];
  }
  render() {
    this.rendered++;
  }
  dispose() {
    this.disposed = true;
  }
}

export class FakeCamera extends FakeObject {
  aspect = 1;
  updated = 0;
  updateProjectionMatrix() {
    this.updated++;
  }
}

export class FakeControls {
  enablePan = true;
  enableDamping = false;
  dampingFactor = 0;
  minDistance = 0;
  maxDistance = 0;
  minPolarAngle = 0;
  maxPolarAngle = 0;
  target = new Vec();
  updates = 0;
  disposed = false;
  constructor(
    public camera: unknown,
    public element: unknown,
  ) {
    tracker.controls.push(this);
  }
  update() {
    this.updates++;
  }
  dispose() {
    this.disposed = true;
  }
}

class FakeScene extends FakeObject {
  constructor() {
    super();
    tracker.scenes.push(this);
  }
}

class FakeMesh extends FakeObject {
  constructor(geometry: { dispose: () => void }, material: { dispose: () => void }) {
    super();
    this.geometry = geometry;
    this.material = material;
    tracker.meshes.push(this);
  }
}

class FakeClock {
  elapsedTime = 1;
  getDelta() {
    return 0.016;
  }
}

export const threeMock = {
  Scene: FakeScene,
  PerspectiveCamera: FakeCamera,
  WebGLRenderer: FakeRenderer,
  Group: FakeObject,
  Mesh: FakeMesh,
  Clock: FakeClock,
  AmbientLight: FakeObject,
  DirectionalLight: FakeObject,
  CylinderGeometry: FakeGeometry,
  SphereGeometry: FakeGeometry,
  ConeGeometry: FakeGeometry,
  BoxGeometry: FakeGeometry,
  PlaneGeometry: FakeGeometry,
  MeshPhysicalMaterial: FakeMaterial,
  MeshStandardMaterial: FakeMaterial,
  ShadowMaterial: FakeMaterial,
  PCFSoftShadowMap: 2,
  ACESFilmicToneMapping: 4,
  SRGBColorSpace: 'srgb',
};
