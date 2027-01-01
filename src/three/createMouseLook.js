import { MathUtils } from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// Just short of straight up or down, where the heading would become ambiguous.
const MIN_POLAR_ANGLE = MathUtils.degToRad(1);

/** First-person look: click to capture the mouse, Esc to release it. */
export function createMouseLook(camera, domElement, { onInteract }) {
  const look = new PointerLockControls(camera, domElement);
  look.minPolarAngle = MIN_POLAR_ANGLE;
  look.maxPolarAngle = Math.PI - MIN_POLAR_ANGLE;

  const onClick = () => {
    if (!look.isLocked) look.lock();
  };
  look.addEventListener('lock', () => onInteract?.());
  domElement.addEventListener('click', onClick);

  return {
    dispose() {
      domElement.removeEventListener('click', onClick);
      look.dispose();
    },
  };
}
