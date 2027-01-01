import * as THREE from 'three';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { createDragControls } from './createDragControls.js';
import { createGround } from './createGround.js';
import { createDaySky, createNightSky } from './createSky.js';
import { loadLights, showNearestLights } from './loadLights.js';

// All distances are in centimetres; `modelScale` converts models in other units.
const EYE_HEIGHT = 165;
const MOVE_SPEED = 300; // per second
const GROUND_RADIUS = 20000;

const SUN_ELEVATION = 45; // degrees above the horizon
const SUN_AZIMUTH = -30; // degrees from +Z towards +X
const EXPOSURE = 0.25;

// Every shadowed light takes a texture slot in each material's shader, which GPUs
// often limit to 16. These are the others: sun shadow, colour map and normal map.
const RESERVED_TEXTURES = 3;

// The moon takes the sun's place at night, so one light serves as both.
const DAY = {
  sun: { color: 0xfff1dc, intensity: 9 },
  hemisphere: { color: 0xc4d8f2, groundColor: 0x7c8a66, intensity: 8 },
  fill: { color: 0xd6e4ff, intensity: 1 },
};
const NIGHT = {
  sun: { color: 0xb9caf2, intensity: 3.5 },
  hemisphere: { color: 0x8fa6d6, groundColor: 0x3c4450, intensity: 2 },
  fill: { color: 0x8fa8e0, intensity: 0.3 },
};

function applyLight(light, { color, groundColor, intensity }) {
  light.color.set(color);
  light.groundColor?.set(groundColor);
  light.intensity = intensity;
}

function disposeObject(root) {
  root.traverse((obj) => {
    obj.geometry?.dispose();
    obj.shadow?.dispose();
    obj.userData.dispose?.();
    for (const material of [obj.material ?? []].flat()) {
      material.map?.dispose();
      material.dispose();
    }
  });
}

/** Loads the OBJ with the Phong materials described by its MTL file. */
async function loadObj(modelUrl, materialUrl, doubleSided, onProgress) {
  const materials = await new MTLLoader().loadAsync(materialUrl);
  // Wait for textures too: the scene is only redrawn when the view changes.
  const textureManager = new THREE.LoadingManager();
  let hasTextures = false;
  textureManager.onStart = () => (hasTextures = true);
  const texturesLoaded = new Promise((resolve) => (textureManager.onLoad = resolve));
  materials.setManager(textureManager);
  materials.preload();
  for (const material of Object.values(materials.materials)) {
    // Pure white reflects all light, which no real wall does; tone it down.
    material.color.multiplyScalar(0.8);
    if (doubleSided) material.side = THREE.DoubleSide;
  }
  const model = await new OBJLoader().setMaterials(materials).loadAsync(modelUrl, onProgress);
  if (hasTextures) await texturesLoaded;
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.receiveShadow = true;
    // Glass lets the sun through.
    obj.castShadow = ![obj.material].flat().every((material) => material.transparent);
  });
  return model;
}

function createSun(direction, target, size, doubleSided) {
  const sun = new THREE.DirectionalLight();
  sun.position.copy(target).addScaledVector(direction, size * 2);
  sun.target.position.copy(target);
  sun.castShadow = true;
  sun.shadow.autoUpdate = false; // nothing moves, so draw it just once
  sun.shadow.needsUpdate = true;
  sun.shadow.mapSize.setScalar(doubleSided ? 4096 : 2048);
  // Double-sided surfaces also shadow themselves, which shows as stripes without more bias.
  sun.shadow.normalBias = doubleSided ? 4 : 1;
  Object.assign(sun.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
    near: 1,
    far: size * 4,
  });
  return sun;
}

/** A soft fill from the side opposite the sun, so walls in shade still differ in tone. */
function createFill(sunDirection) {
  const fill = new THREE.DirectionalLight();
  fill.position.set(sunDirection.z, 0.3, -sunDirection.x * 0.4);
  return fill;
}

/**
 * Renders an OBJ/MTL model on grass, under a sunny or moonlit sky. Call
 * `setNight()` on the result to switch between them, `setMoving()` to move the
 * camera from on-screen buttons, and `dispose()` to tear it down.
 */
export function createViewer(
  container,
  {
    modelUrl,
    materialUrl,
    lightsUrl,
    modelScale = 1,
    doubleSided = false,
    night = false,
    onProgress,
    onLoaded,
    onError,
    onInteract,
  }
) {
  let disposed = false;
  let ready = false;
  let skies;
  let lights;
  let roomLights;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = true;
  const maxRoomLights = renderer.capabilities.maxTextures - RESERVED_TEXTURES;
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 5, GROUND_RADIUS * 2);
  const controls = createDragControls(camera, renderer.domElement, {
    speed: MOVE_SPEED,
    minHeight: 10,
    onInteract,
  });

  let lastTime;
  const lastPosition = new THREE.Vector3();
  const lastQuaternion = new THREE.Quaternion();

  function renderFrame(time) {
    // Cap the step so returning to a background tab doesn't cause a jump.
    const delta = Math.min((time - (lastTime ?? time)) / 1000, 0.1);
    lastTime = time;
    controls.update(delta);

    // The scene is static, so only redraw when the view changes.
    if (camera.position.equals(lastPosition) && camera.quaternion.equals(lastQuaternion)) return;
    lastPosition.copy(camera.position);
    lastQuaternion.copy(camera.quaternion);
    showNearestLights(roomLights, camera.position, maxRoomLights);
    renderer.render(scene, camera);
  }

  function applyTimeOfDay() {
    const settings = night ? NIGHT : DAY;
    for (const [name, light] of Object.entries(lights)) applyLight(light, settings[name]);
    scene.background = (night ? skies.night : skies.day).texture;
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    if (ready) renderer.render(scene, camera); // setSize clears the canvas
  }
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  async function start() {
    const sunDirection = new THREE.Vector3().setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - SUN_ELEVATION),
      THREE.MathUtils.degToRad(SUN_AZIMUTH)
    );
    const [model, ground, pointLights] = await Promise.all([
      loadObj(modelUrl, materialUrl, doubleSided, (e) => {
        if (!disposed && e.total) onProgress?.(Math.round((e.loaded / e.total) * 100));
      }),
      createGround(GROUND_RADIUS, renderer.capabilities.getMaxAnisotropy()),
      loadLights(lightsUrl, doubleSided),
    ]);
    if (disposed) {
      disposeObject(model);
      disposeObject(ground);
      disposeObject(pointLights);
      renderer.dispose();
      return;
    }
    skies = {
      day: createDaySky(renderer, sunDirection),
      night: createNightSky(renderer, sunDirection),
    };

    model.scale.setScalar(modelScale);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3()).length();
    const center = box.getCenter(new THREE.Vector3());
    ground.position.x = center.x;
    ground.position.z = center.z;
    lights = {
      sun: createSun(sunDirection, center, size, doubleSided),
      hemisphere: new THREE.HemisphereLight(), // sky above, grass bounce below
      fill: createFill(sunDirection),
    };
    applyTimeOfDay();
    scene.add(model, ground, pointLights, lights.sun.target, ...Object.values(lights));

    // Start standing outside the model, looking at it.
    camera.position.set(center.x + size * 0.6, EYE_HEIGHT, center.z + size);
    camera.lookAt(center.x, EYE_HEIGHT, center.z);

    roomLights = pointLights;
    showNearestLights(roomLights, camera.position, maxRoomLights);

    ready = true;
    renderer.setAnimationLoop(renderFrame);
    onLoaded?.();
  }

  start().catch((err) => {
    if (!disposed) onError?.(err);
  });

  return {
    setMoving: controls.setMoving,
    setNight(value) {
      night = value;
      if (!ready) return; // start() applies it once loaded
      applyTimeOfDay();
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.remove();
      if (!ready) return; // start() cleans up after itself once loading settles
      renderer.setAnimationLoop(null);
      disposeObject(scene);
      skies.day.dispose();
      skies.night.dispose();
      renderer.dispose();
    },
  };
}
