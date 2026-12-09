<template>
  <section class="cross-module-panel" data-testid="cross-module-panel">
    <header class="cross-module-toggle">
      <span>跨模块数据流分析（{{ relevantFlows.length }} 组关联）</span>
      <button class="btn small ghost" data-testid="close-cross-module" type="button" @click="emit('close')">
        收起
      </button>
    </header>
    <div class="cross-module-body">
      <div v-if="relevantFlows.length === 0" class="empty-state">
        当前模块暂无跨模块数据流关联
      </div>
      <div v-for="flow in relevantFlows" :key="flow.id" class="flow-card">
        <div class="flow-card-header">
          <h4>{{ flow.name }}</h4>
          <span class="flow-badge" :class="flow.statusClass">{{ flow.outputCount }} 条输出</span>
        </div>
        <p class="flow-desc">{{ flow.description }}</p>
        <ul class="flow-output-list">
          <li
            v-for="(output, oi) in flow.outputs.slice(0, 5)"
            :key="oi"
            class="flow-output-item"
            :class="`status-${output.status}`"
          >
            <span class="output-dot"></span>
            <span class="output-summary">{{ output.summary }}</span>
            <span class="output-meta">({{ output.sourceModule }}#{{ output.sourceId }} → {{ output.targetModule }}#{{ output.targetId }})</span>
          </li>
        </ul>
        <p v-if="flow.outputs.length > 5" class="flow-more">… 还有 {{ flow.outputs.length - 5 }} 条输出</p>
      </div>
      <button class="btn ghost" data-testid="refresh-cross-module" @click="refreshCrossModule">
        刷新跨模块分析
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import type { CrossModuleFlow } from '@/domain/cross-module'

const props = defineProps<{ moduleKey: string }>()
const emit = defineEmits<{ (event: 'close'): void }>()

// 跨模块分析模块体量较大，挂载本组件时才加载。
const allFlows = ref<CrossModuleFlow[]>([])

async function refreshCrossModule() {
  const { executeAllFlows } = await import('@/domain/cross-module')
  allFlows.value = executeAllFlows()
}

const relevantFlows = computed(() => {
  return allFlows.value
    .filter(flow => flow.consumer === props.moduleKey || flow.writer === props.moduleKey)
    .map(flow => ({
      ...flow,
      outputCount: flow.outputs.length,
      statusClass:
        flow.outputs.every(o => o.status === 'linked') ? 'all-linked'
        : flow.outputs.some(o => o.status === 'linked') ? 'partial-linked'
        : 'none-linked',
    }))
})

// 挂载即执行一次分析。
void refreshCrossModule()
</script>
