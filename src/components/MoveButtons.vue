<script setup>
import { isTouch } from '../isTouch.js';

const emit = defineEmits(['move']);

const BUTTONS = [
  { direction: 'forward', label: 'Forward', key: 'W' },
  { direction: 'left', label: 'Left', key: 'A' },
  { direction: 'backward', label: 'Backward', key: 'S' },
  { direction: 'right', label: 'Right', key: 'D' },
  { direction: 'up', label: 'Up', key: 'Shift' },
  { direction: 'down', label: 'Down', key: 'Ctrl' },
];

function press(e, direction) {
  if (e.button !== 0) return;
  // Keeps the release coming here even if the pointer slides off the button.
  e.currentTarget.setPointerCapture(e.pointerId);
  emit('move', direction, true);
}
</script>

<template>
  <div class="pad">
    <!-- Not in the tab order: the keyboard has its own movement keys. -->
    <button
      v-for="{ direction, label, key } in BUTTONS"
      :key="direction"
      type="button"
      tabindex="-1"
      :style="{ gridArea: direction }"
      @pointerdown="press($event, direction)"
      @lostpointercapture="emit('move', direction, false)"
      @contextmenu.prevent
    >
      {{ label }}<span class="key"> / {{ key }}</span>
    </button>
  </div>
  <div class="caption">
    {{ isTouch ? 'Drag Screen to look around' : 'Click to look around · Esc to release mouse' }}
  </div>
</template>

<style scoped>
.pad {
  --width: min(104px, (100vw - 48px) / 4); /* narrower on phones, so four fit in a row */
  position: fixed;
  bottom: 12px;
  left: 12px;
  right: 12px;
  display: grid;
  grid-template:
    '. forward . . up' 52px
    'left backward right . down' 52px
    / var(--width) var(--width) var(--width) 1fr var(--width);
  gap: 6px;
  pointer-events: none; /* drags between the buttons still reach the scene */
}
button {
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: rgb(0 0 0 / 0.55);
  color: #fff;
  font: 14px system-ui, sans-serif;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
button:active {
  background: rgb(255 255 255 / 0.4);
}
/* Touch screens have no keyboard. */
@media (hover: none) {
  .key {
    display: none;
  }
}
.caption {
  position: fixed;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 10px;
  border-radius: 6px;
  background: rgb(0 0 0 / 0.55);
  color: #fff;
  font: 14px system-ui, sans-serif;
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
}
/* No room for the caption between the buttons, so they sit above it. */
@media (max-width: 1000px) {
  .pad {
    bottom: 50px;
  }
}
</style>
