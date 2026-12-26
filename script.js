import * as THREE from 'three';

// -------------------------------------------------
// Configuration
// -------------------------------------------------
const CONFIG = {
  objectCount: 24,
  spacing: 75,
  startZ: -100,
  cameraStartZ: 10,
  particleCount: 1500,
  fogColor: 0x050508,
  fogDensity: 0.018
};

// -------------------------------------------------
// Globals
// -------------------------------------------------
let scene, camera, renderer, clock;
let waypoints = [];
let particles;
let scrollProgress = 0;
let targetScrollProgress = 0;

const canvas = document.getElementById('bg-canvas');

// -------------------------------------------------
// Initialization
// -------------------------------------------------
function init() {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(CONFIG.fogColor, CONFIG.fogDensity);

  camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    2000
  );
  camera.position.set(0, 0, CONFIG.cameraStartZ);

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ReinhardToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambientLight);

  const fillLight = new THREE.PointLight(0x00f2ff, 80);
  fillLight.position.set(-20, 10, 20);
  scene.add(fillLight);

  const rimLight = new THREE.PointLight(0xbc13fe, 80);
  rimLight.position.set(20, -10, -20);
  scene.add(rimLight);

  const topLight = new THREE.PointLight(0xffffff, 40);
  topLight.position.set(0, 30, 0);
  scene.add(topLight);

  const waypointGroup = new THREE.Group();
  scene.add(waypointGroup);

  for (let i = 0; i < CONFIG.objectCount; i++) {
    const z = CONFIG.startZ + i * CONFIG.spacing;
    const waypoint = createWaypoint(z);
    waypointGroup.add(waypoint.mesh);
    waypoints.push(waypoint);
  }

  const particleGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(CONFIG.particleCount * 3);
  for (let i = 0; i < CONFIG.particleCount * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 900;
  }
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const particleMat = new THREE.PointsMaterial({
    size: 0.07,
    color: 0xaaaaaa,
    transparent: true,
    opacity: 0.7,
    sizeAttenuation: true
  });

  particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  window.addEventListener('resize', onWindowResize);
  window.addEventListener('scroll', onScroll);
  window.addEventListener('mousemove', onMouseMove);

  onScroll();

  clock = new THREE.Clock();
}

function onMouseMove(event) {
  mouseX = (event.clientX / window.innerWidth) - 0.5;
  mouseY = (event.clientY / window.innerHeight) - 0.5;
}

function createWaypoint(z) {
  const group = new THREE.Group();

  const index = Math.abs(Math.floor(z / CONFIG.spacing));
  let geometry;
  if (index % 3 === 0) {
    geometry = new THREE.TorusKnotGeometry(1.8, 0.7, 100, 16);
  } else if (index % 3 === 1) {
    geometry = new THREE.IcosahedronGeometry(1.6, 0);
  } else {
    geometry = new THREE.OctahedronGeometry(1.8, 0);
  }

  const color = new THREE.Color().setHSL(
    0.55 + (z / 2000),
    0.8,
    0.6
  );

  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.6,
    roughness: 0.25,
    emissive: 0x111111,
    emissiveIntensity: 0.5
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  group.add(mesh);

  const ringGeo = new THREE.RingGeometry(1.4, 2.0, 40);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.35
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  group.position.z = z;
  group.position.x = (Math.random() - 0.5) * 25;
  group.position.y = (Math.random() - 0.5) * 25;

  group.userData = { baseX: group.position.x, baseY: group.position.y };

  return { mesh: group, z };
}

function onScroll() {
  const scrollTop =
    window.pageYOffset ||
    document.documentElement.scrollTop ||
    document.body.scrollTop;

  const scrollHeight =
    document.documentElement.scrollHeight -
    window.innerHeight;

  targetScrollProgress = scrollHeight > 0 ? scrollTop / scrollHeight : 0;
  targetScrollProgress = Math.max(0, Math.min(1, targetScrollProgress));
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();

  scrollProgress += (targetScrollProgress - scrollProgress) * 0.08;

  const totalDepth = CONFIG.objectCount * CONFIG.spacing;
  camera.position.z =
    CONFIG.cameraStartZ + scrollProgress * totalDepth;

  camera.position.x += 0;
  camera.position.y = Math.cos(scrollProgress * Math.PI * 3) * 1;

  camera.lookAt(0, 0, camera.position.z + 15);

  const time = performance.now() * 0.001;
  waypoints.forEach((wp, i) => {
    const mesh = wp.mesh;

    mesh.rotation.x += 0.015 * delta * 60;
    mesh.rotation.y += 0.02 * delta * 60;
    mesh.rotation.z += 0.01 * delta * 60;

    const dist = Math.abs(camera.position.z - wp.z);
    const pulse = 1 + Math.sin(time * 3 + i) * 0.05;
    const depthScale = Math.max(0.6, 1 - dist / 600);
    mesh.scale.setScalar(pulse * depthScale);

    const ring = mesh.children[1];
    if (ring) {
      ring.rotation.z += 0.02 * delta * 60;
      ring.material.opacity = 0.2 + depthScale * 0.15;
    }
  });

  particles.rotation.y += 0.0005;
  particles.rotation.x += 0.0002;

  renderer.render(scene, camera);
}

init();