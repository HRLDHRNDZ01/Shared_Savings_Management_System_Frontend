<script setup lang="ts">
defineProps<{
  hidden: boolean
}>()

defineEmits<{
  toggle: []
}>()
</script>

<template>
  <button
    type="button"
    class="balance-toggle"
    :aria-label="hidden ? 'Show balance' : 'Hide balance'"
    @click="$emit('toggle')"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 12c1.7-4.2 5.6-7 10-7s8.3 2.8 10 7c-1.7 4.2-5.6 7-10 7s-8.3-2.8-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      <path v-if="hidden" d="M4 4l16 16" />
    </svg>
  </button>
</template>

<style scoped>
.balance-toggle {
  display: inline-grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border: 1px solid rgba(16, 35, 28, 0.1);
  border-radius: 0.55rem;
  background: transparent;
  color: #4d6359;
  cursor: pointer;
}

.balance-toggle svg {
  width: 1.05rem;
  height: 1.05rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
