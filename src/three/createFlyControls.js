import { Euler } from 'three';
import { isTouch } from '../isTouch.js';
import { createDragLook } from './createDragLook.js';
import { createMouseLook } from './createMouseLook.js';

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

/**
 * Fly controls: WASD or the arrow keys to move horizontally, Shift to rise, Ctrl
 * to descend. On-screen buttons can move the camera too, through `setMoving()`.
 * Look around by dragging on touch screens, or like a first-person game elsewhere.
 */
export function createFlyControls(camera, domElement, { speed, minHeight, onInteract }) {
  const pressed = new Map(); // key code or button -> direction
  const rotation = new Euler(0, 0, 0, 'YXZ'); // y is the heading
  const createLook = isTouch ? createDragLook : createMouseLook;
  const look = createLook(camera, domElement, { onInteract });

  const releaseAll = () => pressed.clear();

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
      look.dispose();
      domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
    },
  };
}
