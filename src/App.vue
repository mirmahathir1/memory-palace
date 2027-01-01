<script setup>
import { computed, ref, watch } from 'vue';
import SceneViewer from './components/SceneViewer.vue';
import { isTouch } from './isTouch.js';

// Each model lives in public/models/<id>/<id>.obj, with its .mtl alongside,
// and its point lights in public/lights/<id>/lights.json.
// `scale` converts the model's units to the viewer's centimetres.
// `doubleSided` is for models whose walls are flat sheets with no thickness.
const MODELS = [
  { id: 'SLC_home', name: 'SLC Home', scale: 1 },
  { id: 'house', name: 'House', scale: 100, doubleSided: true },
];
const BASE_URL = import.meta.env.BASE_URL;

const selectedId = ref(MODELS[0].id);
const model = computed(() => MODELS.find(({ id }) => id === selectedId.value));
const loadingText = () => `Loading ${model.value.name}…`;

const night = ref(true);
const status = ref(loadingText());
const showHint = ref(true); // until the camera is first moved
const hint = isTouch
  ? 'Hold a button to move'
  : 'WASD or arrows to move · Shift up · Ctrl down';

watch(selectedId, () => {
  status.value = loadingText();
});

function onProgress(percent) {
  status.value = `${loadingText()} ${percent}%`;
}

function onError(err) {
  status.value = 'Failed to load model (see console)';
  console.error(err);
}
</script>

<template>
  <SceneViewer
    :key="model.id"
    :model-url="`${BASE_URL}models/${model.id}/${model.id}.obj`"
    :material-url="`${BASE_URL}models/${model.id}/${model.id}.mtl`"
    :lights-url="`${BASE_URL}lights/${model.id}/lights.json`"
    :model-scale="model.scale"
    :double-sided="model.doubleSided"
    :night="night"
    @progress="onProgress"
    @loaded="status = ''"
    @error="onError"
    @interact="showHint = false"
  />
  <div class="controls">
    <select v-model="night" aria-label="Time of day">
      <option :value="false">Day</option>
      <option :value="true">Night</option>
    </select>
    <select v-model="selectedId" aria-label="Model">
      <option v-for="{ id, name } in MODELS" :key="id" :value="id">{{ name }}</option>
    </select>
  </div>
  <div v-if="status" class="status">{{ status }}</div>
  <div v-else-if="showHint" class="status">{{ hint }}</div>
</template>

<style scoped>
.status {
  position: fixed;
  top: 12px;
  left: 12px;
  padding: 6px 10px;
  border-radius: 6px;
  background: rgb(0 0 0 / 0.55);
  color: #fff;
  pointer-events: none;
  font: 14px system-ui, sans-serif;
}
.controls {
  position: fixed;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 8px;
}
.controls select {
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: rgb(0 0 0 / 0.55);
  color: #fff;
  font: 14px system-ui, sans-serif;
}
.controls option {
  color: #000;
  background: #fff;
}
/* Phones have no room for the status beside the menus. */
@media (max-width: 700px) {
  .status {
    top: 56px;
    right: 12px;
    width: fit-content;
  }
}
</style>
