import { Euler, MathUtils } from 'three';

// Just short of straight up or down, where the heading would become ambiguous.
const MAX_PITCH = MathUtils.degToRad(89);

/** Look around by dragging across the scene. */
export function createDragLook(camera, domElement, { onInteract }) {
  const rotation = new Euler(0, 0, 0, 'YXZ'); // y is the heading, x the pitch
  let drag = null; // the pointer being dragged, and where it was last seen

  function onPointerDown(e) {
    // A second finger must not take over from the one already dragging.
    if (drag || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    domElement.setPointerCapture(e.pointerId);
    domElement.style.cursor = 'grabbing';
    onInteract?.();
  }
  function onPointerMove(e) {
    if (e.pointerId !== drag?.id) return;
    // Turn by the angle dragged across, so the view follows the pointer.
    const radiansPerPixel = MathUtils.degToRad(camera.fov) / domElement.clientHeight;
    rotation.setFromQuaternion(camera.quaternion);
    rotation.y -= (e.clientX - drag.x) * radiansPerPixel;
    rotation.x = MathUtils.clamp(
      rotation.x - (e.clientY - drag.y) * radiansPerPixel,
      -MAX_PITCH,
      MAX_PITCH
    );
    camera.quaternion.setFromEuler(rotation);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  // Fires however the drag ends: released, cancelled or interrupted.
  function onLostPointerCapture(e) {
    if (e.pointerId !== drag?.id) return;
    drag = null;
    domElement.style.cursor = 'grab';
  }

  domElement.style.cursor = 'grab';
  domElement.style.touchAction = 'none'; // drags look around instead of scrolling the page
  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('lostpointercapture', onLostPointerCapture);

  return {
    dispose() {
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('lostpointercapture', onLostPointerCapture);
    },
  };
}
