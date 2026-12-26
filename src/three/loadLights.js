import * as THREE from 'three';

const CM2_PER_M2 = 10000; // candela assume metres, but the scene is in centimetres

/**
 * Loads the point lights listed in a JSON file. Positions are in the viewer's
 * centimetres (Y up, floor at 0) and intensities in candela.
 */
export async function loadLights(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
  const { lights } = await response.json();

  const group = new THREE.Group();
  for (const { name, position, color, intensity } of lights) {
    const light = new THREE.PointLight(color, intensity * CM2_PER_M2);
    light.name = name;
    light.position.set(position.x, position.y, position.z);
    light.castShadow = true; // keeps the light from passing through walls
    light.shadow.mapSize.setScalar(1024);
    light.shadow.normalBias = 1;
    light.shadow.camera.near = 5;
    light.shadow.camera.far = 3000;
    group.add(light);
  }
  return group;
}
