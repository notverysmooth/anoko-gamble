<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Mood, Reaction } from './mobReactions'

const props = defineProps<{
  cue?: Reaction
  reduced: boolean
  running: boolean
}>()

const completedId = ref<number>()
const active = computed(() => props.cue?.id === completedId.value ? undefined : props.cue)
const expressions: Record<Mood, string> = {
  deal: '✦',
  think: '…',
  nervous: '하앗…!',
  taunt: '하아?',
  raise: '↑',
  call: '✓',
  fold: '↘',
  win: '✦',
  lose: '흑흑…',
  tie: '＝',
}

function finish(id: number) {
  if (props.cue?.id === id) completedId.value = id
}
</script>

<template>
  <div class="reaction" :class="{ reduced, paused: !running }">
    <div :key="cue?.id" class="reaction-actor" :data-mood="cue?.mood">
      <slot />
    </div>
    <span v-if="active" :key="active.id" class="expression"
      :data-mob-reaction="active.mood" aria-hidden="true"
      @animationend.self="finish(active.id)">{{ expressions[active.mood] }}</span>
  </div>
</template>

<style scoped>
.reaction { position:relative; flex:none; width:fit-content; isolation:isolate; }
.reaction-actor { transform-origin:50% 95%; animation-duration:960ms; animation-timing-function:steps(1, end); }
.reaction-actor[data-mood="deal"], .reaction-actor[data-mood="raise"] { animation-name: lift; }
.reaction-actor[data-mood="think"] { animation-name: lean; }
.reaction-actor[data-mood="nervous"] { animation-name: flinch; }
.reaction-actor[data-mood="taunt"] { animation-name: jeer; }
.reaction-actor[data-mood="fold"], .reaction-actor[data-mood="lose"] { animation-name: droop; }
.reaction-actor[data-mood="win"] { animation-name: hop; }
.reaction-actor[data-mood="tie"], .reaction-actor[data-mood="call"] { animation-name: nod; }

.expression {
  position:absolute; z-index:1; right:1px; bottom:1px; pointer-events:none;
  display:grid; place-items:center; min-width:1.4rem; min-height:1.4rem; padding:0 3px;
  border:1px solid #171d19; border-radius:7px 7px 2px 7px;
  box-shadow:0 2px 6px #0008; background:#f3dab4; color:#342a21; font:800 .82rem/1 system-ui,sans-serif; white-space:nowrap;
  animation: badge 960ms steps(1, end) both;
}
.expression[data-mob-reaction="taunt"] { background:#ffb48d; }
.expression[data-mob-reaction="nervous"], .expression[data-mob-reaction="think"] { background:#bfe8f6; }
.expression[data-mob-reaction="win"], .expression[data-mob-reaction="call"] { background:#e6f1b3; }
.expression[data-mob-reaction="lose"], .expression[data-mob-reaction="fold"] { background:#dad4f0; }
.reduced .reaction-actor { animation-name:none; }
.reduced .expression { animation-name:still-badge; }
.paused .reaction-actor, .paused .expression { animation-play-state:paused; }

@keyframes lift { 25% { transform:translateY(-5px) scale(1.06); } 50% { transform:scaleY(.94); } }
@keyframes lean { 25% { transform:rotate(-6deg); } 50% { transform:rotate(-3deg); } }
@keyframes flinch { 0% { transform:translate(2px, 1px) scale(.92); } 25% { transform:translate(-4px, 3px) rotate(-6deg); } 50% { transform:translate(4px, 3px) rotate(5deg); } }
@keyframes jeer { 0% { transform:rotate(-7deg) translateY(-3px); } 25% { transform:rotate(6deg) translateY(-7px) scale(1.06); } 50% { transform:rotate(-5deg) translateY(-3px); } }
@keyframes droop { 0% { transform:rotate(-6deg) scaleY(.93); } 25% { transform:translateY(5px) scaleY(.85); } 50% { transform:translateY(2px) scaleY(.93); } }
@keyframes hop { 0% { transform:scaleY(.93); } 25% { transform:translateY(-8px) scale(1.05); } 50% { transform:translateY(1px) scaleY(.92); } }
@keyframes nod { 25% { transform:scaleY(.89); } 50% { transform:scaleY(1.03); } }
@keyframes badge { 0% { transform:translateY(4px) scale(.74); } 25% { transform:translateY(-2px) scale(1.12); } 50% { transform:none; } }
@keyframes still-badge { from, to { opacity:1; } }
</style>
