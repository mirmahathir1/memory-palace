import { Euler, MathUtils } from 'three';

const DIRECTIONS = {
  forward: ['forward', 1],
  backward: ['forward', -1],
  right: ['right', 1],
  left: ['right', -1],
  up: ['up', 1],
  down: ['up', -1],
};

const KEY_DIRECTIONS = {
  KeyW: 'forward',
  KeyS: 'backward',
  KeyD: 'right',
  KeyA: 'left',
  ArrowUp: 'forward',
  ArrowDown: 'backward',
  ArrowRight: 'right',
  ArrowLeft: 'left',
  ShiftLeft: 'up',
  ShiftRight: 'up',
  ControlLeft: 'down',
  ControlRight: 'down',
};

// Just short of straight up or down, where the heading would become ambiguous.
const MAX_PITCH = MathUtils.degToRad(89);

/**
 * Fly controls for mouse and touch: drag to look around, WASD or the arrow keys
 * to move horizontally, Shift to rise, Ctrl to descend. On-screen buttons can
 * move the camera too, through `setMoving()`.
 */
export function createDragControls(camera, domElement, { speed, minHeight, onInteract }) {
  const pressed = new Map(); // key code or button -> direction
  const rotation = new Euler(0, 0, 0, 'YXZ'); // y is the heading, x the pitch
  let drag = null; // the pointer being dragged, and where it was last seen

  const releaseAll = () => pressed.clear();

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

  function onKeyDown(e) {
    // macOS swallows keyup events while Cmd is held, which would leave keys stuck.
    if (e.metaKey) {
      releaseAll();
      return;
    }
    // Leave keys alone while a menu is using them.
    if (!(e.code in KEY_DIRECTIONS) || e.target.closest?.('select')) return;
    e.preventDefault(); // Ctrl+S, Ctrl+D etc. while descending
    pressed.set(e.code, KEY_DIRECTIONS[e.code]);
    onInteract?.();
  }
  const onKeyUp = (e) => pressed.delete(e.code);
  const onContextMenu = (e) => e.preventDefault(); // Ctrl+click on macOS

  domElement.style.cursor = 'grab';
  domElement.style.touchAction = 'none'; // drags look around instead of scrolling the page
  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('lostpointercapture', onLostPointerCapture);
  domElement.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAll);

  return {
    /** Start or stop moving in a direction, for on-screen buttons. */
    setMoving(direction, moving) {
      if (moving) {
        pressed.set(`button:${direction}`, direction);
        onInteract?.();
      } else {
        pressed.delete(`button:${direction}`);
      }
    },
    /** Advance movement by `delta` seconds. */
    update(delta) {
      if (!pressed.size) return;
      const move = { forward: 0, right: 0, up: 0 };
      for (const direction of pressed.values()) {
        const [axis, sign] = DIRECTIONS[direction];
        move[axis] += sign;
      }
      // Normalize so diagonal movement isn't faster.
      const step = (speed * delta) / Math.max(1, Math.hypot(move.forward, move.right));
      // Move along the heading only, so looking up or down doesn't change the height.
      const heading = rotation.setFromQuaternion(camera.quaternion).y;
      const sin = Math.sin(heading);
      const cos = Math.cos(heading);
      camera.position.x += (move.right * cos - move.forward * sin) * step;
      camera.position.z += (-move.right * sin - move.forward * cos) * step;
      camera.position.y = Math.max(
        minHeight,
        camera.position.y + Math.sign(move.up) * speed * delta
      );
    },
    dispose() {
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('lostpointercapture', onLostPointerCapture);
      domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
    },
  };
}
