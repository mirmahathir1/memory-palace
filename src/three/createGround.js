import * as THREE from 'three';

const TILE_SIZE = 800; // the grass texture covers 8 m × 8 m

/** A large grass-textured disc, just below y = 0. */
export async function createGround(radius, anisotropy) {
  const loader = new THREE.TextureLoader();
  const [map, normalMap] = await Promise.all([
    loader.loadAsync(`${import.meta.env.BASE_URL}textures/grass/color.jpg`),
    loader.loadAsync(`${import.meta.env.BASE_URL}textures/grass/normal.jpg`),
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [map, normalMap]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar((radius * 2) / TILE_SIZE);
    texture.anisotropy = anisotropy;
  }

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 96),
    new THREE.MeshPhongMaterial({ map, normalMap, specular: 0x1c1e18, shininess: 12 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.3; // just below the model's floor, to avoid z-fighting
  ground.receiveShadow = true;
  ground.userData.dispose = () => {
    map.dispose();
    normalMap.dispose();
  };
  return ground;
}
