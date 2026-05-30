<template>
  <div class="view-switch" role="tablist" aria-label="View switch">
    <button
      v-for="option in options"
      :key="option.value"
      class="view-switch-button"
      :class="{ active: modelValue === option.value }"
      type="button"
      role="tab"
      :aria-selected="modelValue === option.value"
      @click="$emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup>
defineProps({
  modelValue: {
    type: String,
    required: true,
  },
  options: {
    type: Array,
    required: true,
  },
})

defineEmits(['update:modelValue'])
</script>

<style scoped lang="scss">
.view-switch {
  width: 224px;
  height: 52px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
}

.view-switch-button {
  box-sizing: border-box;
  appearance: none;
  width: 112px;
  height: 52px;
  margin: 0;
  border: 0;
  padding: 0;
  display: grid;
  place-items: center;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 16px;
  font-weight: 900;
  line-height: 1;
  cursor: pointer;

  &.active {
    background: var(--text);
    color: var(--bg);
  }
}

@media (max-width: 1180px) and (min-width: 861px) {
  .view-switch {
    width: 184px;
  }

  .view-switch-button {
    width: 92px;
    font-size: 14px;
  }
}

@media (max-width: 860px) {
  .view-switch {
    width: 152px;
    height: 46px;
  }

  .view-switch-button {
    width: 76px;
    height: 46px;
    font-size: 14px;
  }
}
</style>
