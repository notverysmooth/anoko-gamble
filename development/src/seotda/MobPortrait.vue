<script setup lang="ts">
import { computed } from 'vue'
import MobAvatar from '../mob/MobAvatar.vue'
import { defaultMobOutfit, type MobOutfit, type MobPose } from '../mob/mobWardrobe'
import { mobImageUrl, type MobPose as LegacyMobPose } from './seotdaArt'

const props = defineProps<{
  persona: 'timid' | 'bluff'
  pose: MobPose
  label: string
  outfit?: MobOutfit
}>()

const imgUrl = computed(() => {
  const mapped: LegacyMobPose = props.pose === 'bust' ? 'fold' : props.pose
  return mobImageUrl(props.persona, mapped)
})
const activeOutfit = computed(() => props.outfit ?? defaultMobOutfit)
</script>

<template>
  <div v-if="imgUrl" class="mob-portrait" :class="[persona, 'pose-' + pose]" role="img" :aria-label="label">
    <img :src="imgUrl" class="slot-img" alt="" draggable="false" />
  </div>
  <MobAvatar v-else :outfit="activeOutfit" :pose="pose" :label="label" :variant="persona" />
</template>

<style scoped>
.mob-portrait {
  width: clamp(78px, 11.5vw, 100px);
  height: clamp(78px, 11.5vw, 100px);
  border-radius: 14px;
  overflow: hidden;
  flex: none;
}
.slot-img {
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
