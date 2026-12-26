import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/** Bakes a sky into a cube map once, so drawing it every frame is just a texture lookup. */
function bake(renderer, sky) {
  const target = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(0.1, 2000, target).update(renderer, new THREE.Scene().add(sky));
  sky.geometry.dispose();
  sky.material.dispose();
  return target;
}

/** A physically based sunny sky with clouds. */
export function createDaySky(renderer, sunDirection) {
  const sky = new Sky();
  sky.scale.setScalar(1000);
  const { uniforms } = sky.material;
  uniforms.sunPosition.value.copy(sunDirection);
  uniforms.cloudCoverage.value = 0.35;
  uniforms.cloudDensity.value = 0.5;
  return bake(renderer, sky);
}

/** A clear, starry sky with a full moon. */
export function createNightSky(renderer, moonDirection) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { moonDirection: { value: moonDirection.clone().normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 moonDirection;
      varying vec3 vDirection;

      const float MOON_RADIUS = 0.035; // radians; larger than life, so it reads as a moon

      float hash(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec2 o = vec2(0.0, 1.0);
        return mix(
          mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y),
          mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + o.yyy), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 dir = normalize(vDirection);
        float height = max(dir.y, 0.0);
        vec3 color = mix(vec3(0.10, 0.15, 0.27), vec3(0.012, 0.02, 0.05), pow(height, 0.45));

        // At most one star per cell of a grid that the sky sphere cuts through.
        vec3 p = dir * 120.0;
        vec3 cell = floor(p);
        if (hash(cell + 7.0) > 0.975) {
          vec3 star = cell + 0.3 + 0.4 * vec3(hash(cell + 11.0), hash(cell + 23.0), hash(cell + 37.0));
          float glow = smoothstep(0.28, 0.0, distance(p, star));
          color += glow * (1.0 + 7.0 * hash(cell + 51.0)) * smoothstep(0.0, 0.25, dir.y);
        }

        float angle = acos(clamp(dot(dir, moonDirection), -1.0, 1.0));
        color += vec3(0.30, 0.38, 0.55) * (exp(-angle * 22.0) + 0.25 * exp(-angle * 5.0));
        float disc = smoothstep(MOON_RADIUS, MOON_RADIUS - 0.0025, angle);
        vec3 surface = (dir - moonDirection) / MOON_RADIUS;
        float maria = smoothstep(0.4, 0.7, 0.7 * noise(surface * 2.2 + 5.0) + 0.3 * noise(surface * 7.0));
        color = mix(color, vec3(5.2, 5.1, 4.7) * (1.0 - 0.55 * maria), disc);

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  return bake(renderer, new THREE.Mesh(new THREE.SphereGeometry(1000, 64, 32), material));
}
