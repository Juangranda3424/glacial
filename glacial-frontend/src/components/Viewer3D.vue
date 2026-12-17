<template>
  <div ref="container" class="viewer3d"></div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const props = defineProps<{
  color: string;
  shape: 'tub' | 'cone' | 'bar';
}>();

const emit = defineEmits<{ ready: [] }>();

const container = ref<HTMLDivElement | null>(null);

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let controls: OrbitControls | null = null;
let floatGroup: THREE.Group | null = null;
let resizeObserver: ResizeObserver | null = null;
let animationId = 0;
let disposed = false;
let readyEmitted = false;
const clock = new THREE.Clock();

function physical(color: string, overrides: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.3,
    metalness: 0.1,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
    ...overrides,
  });
}

function addMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: [number, number, number],
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildTub() {
  const group = new THREE.Group();
  group.position.y = -0.3;

  addMesh(group, new THREE.CylinderGeometry(1.2, 1.0, 1.6, 32), physical(props.color), [0, 0, 0]);
  addMesh(
    group,
    new THREE.CylinderGeometry(1.22, 1.22, 0.08, 32),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 }),
    [0, 0.82, 0],
  );
  addMesh(
    group,
    new THREE.CylinderGeometry(1.25, 1.25, 0.12, 32),
    physical('#0ea5e9', { roughness: 0.2, metalness: 0.3, clearcoat: 1 }),
    [0, 0.9, 0],
  );
  addMesh(
    group,
    new THREE.CylinderGeometry(1.201, 1.001, 0.5, 32),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }),
    [0, 0.2, 0],
  );
  addMesh(group, new THREE.SphereGeometry(0.35, 16, 16), physical(props.color, { roughness: 0.2, clearcoat: 1 }), [0, 1.1, 0]);
  addMesh(group, new THREE.SphereGeometry(0.22, 16, 16), physical(props.color, { roughness: 0.2, clearcoat: 1 }), [0, 1.35, 0]);
  addMesh(group, new THREE.SphereGeometry(0.12, 16, 16), physical(props.color, { roughness: 0.2, clearcoat: 1 }), [0, 1.52, 0]);
  addMesh(
    group,
    new THREE.SphereGeometry(0.08, 12, 12),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3 }),
    [0, 1.72, 0],
  );

  return group;
}

function buildCone() {
  const group = new THREE.Group();
  group.position.y = -0.2;

  addMesh(
    group,
    new THREE.ConeGeometry(0.7, 1.4, 24),
    new THREE.MeshStandardMaterial({ color: '#d4a574', roughness: 0.8 }),
    [0, -0.4, 0],
  );
  addMesh(group, new THREE.SphereGeometry(0.55, 24, 24), physical(props.color, { roughness: 0.2, clearcoat: 1 }), [0, 0.45, 0]);
  addMesh(group, new THREE.SphereGeometry(0.4, 24, 24), physical(props.color, { roughness: 0.2, clearcoat: 0.8 }), [0, 0.95, 0]);
  addMesh(
    group,
    new THREE.SphereGeometry(0.1, 12, 12),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3 }),
    [0, 1.3, 0],
  );

  return group;
}

function buildBar() {
  const group = new THREE.Group();

  addMesh(group, new THREE.BoxGeometry(1.2, 0.5, 0.3), physical(props.color, { roughness: 0.2, clearcoat: 1 }), [0, 0, 0]);
  addMesh(
    group,
    new THREE.BoxGeometry(0.1, 0.8, 0.08),
    new THREE.MeshStandardMaterial({ color: '#d4a574', roughness: 0.7 }),
    [0, -0.7, 0],
  );

  return group;
}

function buildModel() {
  if (props.shape === 'tub') return buildTub();
  if (props.shape === 'cone') return buildCone();
  return buildBar();
}

function disposeObject(object: THREE.Object3D) {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) {
      material.forEach((item) => item.dispose());
    } else if (material) {
      material.dispose();
    }
  });
}

function rebuildModel() {
  /* v8 ignore next -- @preserve */
  if (!scene) return;
  if (floatGroup) {
    scene.remove(floatGroup);
    disposeObject(floatGroup);
  }
  floatGroup = new THREE.Group();
  floatGroup.add(buildModel());
  scene.add(floatGroup);
}

function resize() {
  /* v8 ignore next -- @preserve */
  if (!container.value || !renderer || !camera) return;
  const width = container.value.clientWidth;
  const height = container.value.clientHeight;
  if (width === 0 || height === 0) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function animate() {
  if (disposed || !renderer || !scene || !camera) return;
  animationId = requestAnimationFrame(animate);

  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;

  /* v8 ignore else -- @preserve */
  if (floatGroup) {
    floatGroup.position.y = Math.sin(elapsed * 1.5) * 0.1;
    floatGroup.rotation.y += delta * 0.18;
  }

  controls?.update();
  renderer.render(scene, camera);

  if (!readyEmitted) {
    readyEmitted = true;
    emit('ready');
  }
}

onMounted(() => {
  /* v8 ignore next -- @preserve */
  if (!container.value) return;

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 2, 5);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  container.value.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 1.6));

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
  keyLight.position.set(5, 8, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -5;
  keyLight.shadow.camera.right = 5;
  keyLight.shadow.camera.top = 5;
  keyLight.shadow.camera.bottom = -5;
  keyLight.shadow.camera.near = 0.1;
  keyLight.shadow.camera.far = 30;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffffff, 0.9);
  fillLight.position.set(-5, 3, -5);
  scene.add(fillLight);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.ShadowMaterial({ color: 0x0f172a, opacity: 0.22 }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -1.8;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 3;
  controls.maxDistance = 8;
  controls.minPolarAngle = Math.PI / 6;
  controls.maxPolarAngle = Math.PI / 1.8;
  controls.target.set(0, 0, 0);

  rebuildModel();
  resize();

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container.value);

  animate();
});

onBeforeUnmount(() => {
  disposed = true;
  cancelAnimationFrame(animationId);
  resizeObserver?.disconnect();
  controls?.dispose();
  /* v8 ignore else -- @preserve */
  if (floatGroup) disposeObject(floatGroup);
  /* v8 ignore else -- @preserve */
  if (renderer) {
    renderer.dispose();
    renderer.domElement.remove();
  }
  scene = null;
  camera = null;
  renderer = null;
  controls = null;
  floatGroup = null;
});

watch(
  () => [props.color, props.shape],
  () => rebuildModel(),
);
</script>

<style scoped>
.viewer3d {
  width: 100%;
  height: 100%;
}
</style>
