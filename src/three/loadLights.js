import * as THREE from 'three';

const CM2_PER_M2 = 10000; // candela assume metres, but the scene is in centimetres

/**
 * Loads the point lights listed in a JSON file. Positions are in the viewer's
 * centimetres (Y up, floor at 0) and intensities in candela.
 */
export async function loadLights(url, doubleSided) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
  const { lights } = await response.json();

  const group = new THREE.Group();
  for (const { name, position, color, intensity } of lights) {
    const light = new THREE.PointLight(color, intensity * CM2_PER_M2);
    light.name = name;
    light.position.set(position.x, position.y, position.z);
    light.castShadow = true; // keeps the light from passing through walls
    light.shadow.autoUpdate = false; // nothing moves, so draw each shadow just once
    light.shadow.needsUpdate = true;
    light.shadow.mapSize.setScalar(1024);
    // Offsetting along the normal would push the back of a flat sheet through to its
    // other side, leaving it in its own shadow, so those are offset in depth instead.
    if (doubleSided) light.shadow.bias = -0.0004;
    else light.shadow.normalBias = 1;
    light.shadow.camera.near = 5;
    light.shadow.camera.far = 3000;
    group.add(light);
  }
  return group;
}

/** Turns on only the `max` lights nearest to `position`. */
export function showNearestLights(group, position, max) {
  if (group.children.length <= max) return;
  const nearest = new Set(
    [...group.children]
      .sort((a, b) => a.position.distanceToSquared(position) - b.position.distanceToSquared(position))
      .slice(0, max)
  );
  for (const light of group.children) light.visible = nearest.has(light);
}
