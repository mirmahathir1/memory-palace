<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { createViewer } from '../three/createViewer.js';
import MoveButtons from './MoveButtons.vue';

const props = defineProps({
  modelUrl: { type: String, required: true },
  materialUrl: { type: String, required: true },
  lightsUrl: { type: String, required: true },
  modelScale: { type: Number, default: 1 },
  doubleSided: { type: Boolean, default: false },
  night: { type: Boolean, default: false },
});
const emit = defineEmits(['progress', 'loaded', 'error', 'interact']);

const container = ref(null);
let viewer; // deliberately not reactive: Vue proxies break three.js objects

onMounted(() => {
  try {
    viewer = createViewer(container.value, {
      modelUrl: props.modelUrl,
      materialUrl: props.materialUrl,
      lightsUrl: props.lightsUrl,
      modelScale: props.modelScale,
      doubleSided: props.doubleSided,
      night: props.night,
      onProgress: (percent) => emit('progress', percent),
      onLoaded: () => emit('loaded'),
      onError: (err) => emit('error', err),
      onInteract: () => emit('interact'),
    });
  } catch (err) {
    emit('error', err); // e.g. WebGL unavailable
  }
});

watch(() => props.night, (night) => viewer?.setNight(night));

onBeforeUnmount(() => viewer?.dispose());
</script>

<template>
  <div ref="container" class="viewer"></div>
  <MoveButtons @move="(direction, moving) => viewer?.setMoving(direction, moving)" />
</template>

<style scoped>
.viewer {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
