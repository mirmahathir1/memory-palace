import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const MOVE_KEYS = {
  KeyW: ['forward', 1],
  KeyS: ['forward', -1],
  KeyD: ['right', 1],
  KeyA: ['right', -1],
  ShiftLeft: ['up', 1],
  ShiftRight: ['up', 1],
  ControlLeft: ['up', -1],
  ControlRight: ['up', -1],
};

/**
 * First-person fly controls: click to capture the mouse, WASD to move
 * horizontally, Shift to rise, Ctrl to descend, Esc to release the mouse.
 */
export function createFpsControls(camera, domElement, { speed, minHeight, onLockChange }) {
  const look = new PointerLockControls(camera, domElement);
  const pressed = new Set();
  const releaseKeys = () => pressed.clear();

  function onKeyDown(e) {
    // macOS swallows keyup events while Cmd is held, which would leave keys stuck.
    if (e.metaKey) {
      releaseKeys();
      return;
    }
    if (!look.isLocked || !(e.code in MOVE_KEYS)) return;
    e.preventDefault(); // Ctrl+S, Ctrl+D etc. while descending
    pressed.add(e.code);
  }
  const onKeyUp = (e) => pressed.delete(e.code);
  const onClick = () => {
    if (!look.isLocked) look.lock();
  };
  const onContextMenu = (e) => e.preventDefault(); // Ctrl+click on macOS

  look.addEventListener('lock', () => onLockChange?.(true));
  look.addEventListener('unlock', () => {
    releaseKeys();
    onLockChange?.(false);
  });
  domElement.addEventListener('click', onClick);
  domElement.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseKeys);

  return {
    /** Advance movement by `delta` seconds. */
    update(delta) {
      const move = { forward: 0, right: 0, up: 0 };
      for (const code of pressed) {
        const [axis, sign] = MOVE_KEYS[code];
        move[axis] += sign;
      }
      // Normalize so diagonal movement isn't faster.
      const step = (speed * delta) / Math.max(1, Math.hypot(move.forward, move.right));
      look.moveForward(move.forward * step);
      look.moveRight(move.right * step);
      camera.position.y = Math.max(
        minHeight,
        camera.position.y + Math.sign(move.up) * speed * delta
      );
    },
    dispose() {
      domElement.removeEventListener('click', onClick);
      domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseKeys);
      look.dispose();
    },
  };
}
