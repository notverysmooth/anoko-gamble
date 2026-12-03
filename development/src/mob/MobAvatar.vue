<script setup lang="ts">
import { computed } from 'vue'
import { composeHatInnerSvg, composeMobBodyInnerSvg, type MobOutfit, type MobPose } from './mobWardrobe'

const props = withDefaults(defineProps<{
  outfit: MobOutfit
  pose?: MobPose
  label?: string
  variant?: 'timid' | 'bluff' | 'player'
}>(), {
  pose: 'idle',
  label: '모브',
  variant: 'player',
})

const bodySvg = computed(() => composeMobBodyInnerSvg(props.outfit, props.pose))
const hatSvg = computed(() => composeHatInnerSvg(props.outfit.hat))

const frameStyle = computed(() => {
  if (props.variant === 'timid') {
    return { bg: '#20323a', ring: '#7aa5b8' }
  }
  if (props.variant === 'bluff') {
    return { bg: '#37242a', ring: '#d88b6a' }
  }
  return { bg: '#1a2f2b', ring: '#e4c371' }
})
</script>

<template>
  <div class="mob-avatar" :class="['variant-' + variant, 'pose-' + pose]" role="img" :aria-label="label">
    <svg viewBox="0 0 320 320" class="avatar-svg" aria-hidden="true">
      <rect x="6" y="6" width="308" height="308" rx="52" :fill="frameStyle.bg" :stroke="frameStyle.ring" stroke-width="6" />
      <g v-html="bodySvg" />
      <g v-if="hatSvg" transform="translate(161 72)" v-html="hatSvg" />
    </svg>
  </div>
</template>

<style scoped>
.mob-avatar {
  width: clamp(78px, 11.5vw, 100px);
  height: clamp(78px, 11.5vw, 100px);
  border-radius: 14px;
  overflow: hidden;
  flex: none;
}
.avatar-svg {
  width: 100%;
  height: 100%;
  display: block;
}
.pose-fold,
.pose-bust {
  opacity: 0.72;
  filter: saturate(0.65);
}
</style>
