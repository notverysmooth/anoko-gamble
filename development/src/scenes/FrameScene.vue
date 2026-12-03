<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import scenes from './sceneFrames.json'

const props = defineProps<{
  scene: keyof typeof scenes
  label: string
  reduced: boolean
  running: boolean
}>()

const emit = defineEmits<{ done: [] }>()
const frames = computed(() => scenes[props.scene])
const current = ref(0)
const last = computed(() => frames.value.length - 1)
let timer: number | undefined
let finished = false

function schedule() {
  clearTimeout(timer)
  if (props.reduced) current.value = last.value
  if (!props.running || finished) return
  timer = window.setTimeout(() => {
    if (current.value < last.value) {
      current.value += 1
      schedule()
    } else {
      finished = true
      emit('done')
    }
  }, frames.value[current.value].durationMs)
}

watch(() => [props.reduced, props.running] as const, schedule, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="frame-scene" role="img" :aria-label="label" :data-scene="scene" :data-frame="current + 1">
    <img v-for="(frame, index) in frames" v-show="index === current"
      :key="frame.src" :src="frame.src" width="768" height="512" alt="" />
  </div>
</template>

<style scoped>
.frame-scene { aspect-ratio:3/2; border-radius:8px; overflow:hidden; }
.frame-scene img { display:block; width:100%; height:100%; }
</style>
