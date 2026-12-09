<template>
  <section class="verification-panel" data-testid="verification-panel">
    <header class="verification-head">
      <h3>检定凭据核对</h3>
      <p class="page-desc">{{ panelHint }}</p>
    </header>

    <div v-if="moduleKey === 'leveling'">
      <article v-for="row in rows" :key="String(row.id)" class="verify-card" :data-testid="`verify-lev-${row.id}`">
        <div class="verify-card-head">
          <strong>{{ row['登记编号'] }}</strong>
          <span class="verify-meta">{{ row['仪器编号'] || '未填仪器' }} · 观测日 {{ row['观测日期'] || '未填' }}</span>
        </div>
        <template v-if="basisOf(row).status === 'settled'">
          <p class="verify-msg ok">
            已落定 {{ row['采用凭据编号'] }}（{{ row['采用精度等级'] }}），按当时依据回查，续检不改写结论。
          </p>
        </template>
        <template v-else-if="basisOf(row).status === 'eligible'">
          <p class="verify-msg warn">{{ basisOf(row).message }}</p>
          <div class="cert-options">
            <button
              v-for="cert in certificatesOf(row)"
              :key="String(cert.id)"
              class="btn small"
              type="button"
              :data-testid="`adopt-${row.id}-${cert['证书编号']}`"
              @click="adopt(row, cert)"
            >
              采用 {{ cert['证书编号'] }}（{{ cert['精度等级'] }}，{{ cert['生效日期'] }} 至 {{ cert['截止日期'] }}）
            </button>
          </div>
        </template>
        <template v-else>
          <p class="verify-msg bad">{{ basisOf(row).message }}</p>
        </template>
      </article>
    </div>

    <div v-else-if="moduleKey === 'calc'">
      <article v-for="row in rows" :key="String(row.id)" class="verify-card" :data-testid="`verify-calc-${row.id}`">
        <div class="verify-card-head">
          <strong>{{ row['项目编号'] }}</strong>
          <span class="verify-meta">{{ row['平差方法'] }} · 闭合精度 {{ row['闭合精度'] }}</span>
        </div>
        <p v-if="row['采用凭据编号']" class="verify-msg ok">
          已按 {{ row['采用凭据编号'] }}（{{ row['采用精度等级'] }}）办结，历史依据保持不变。
        </p>
        <ul v-else class="verify-checklist">
          <li v-for="lev in linkedLeveling(row)" :key="String(lev.id)" :class="lev['采用凭据编号'] ? 'ok' : 'bad'">
            {{ lev['登记编号'] }}（{{ lev['仪器编号'] }} · {{ lev['观测日期'] }}）：
            <template v-if="lev['采用凭据编号']">
              已采用 {{ lev['采用凭据编号'] }}（{{ lev['采用精度等级'] }}）
            </template>
            <template v-else>
              未采用检定凭据，执行计算将被拒绝
            </template>
          </li>
          <li v-if="linkedLeveling(row).length === 0" class="warn">未关联到水准观测记录</li>
        </ul>
      </article>
    </div>

    <div v-else-if="moduleKey === 'report'">
      <article v-for="row in rows" :key="String(row.id)" class="verify-card" :data-testid="`verify-report-${row.id}`">
        <div class="verify-card-head">
          <strong>{{ row['登记编号'] }}</strong>
          <span class="verify-meta">申报等级：{{ row['申报等级'] || '未填' }}</span>
        </div>
        <ul class="verify-checklist">
          <li v-for="calc in linkedCalcs(row)" :key="String(calc.id)" :class="calc['采用精度等级'] === row['申报等级'] ? 'ok' : 'bad'">
            关联平差 {{ calc['项目编号'] }} 实际采用 {{ calc['采用凭据编号'] || '无' }}
            （{{ calc['采用精度等级'] || '无等级' }}）：
            <template v-if="calc['采用精度等级'] === row['申报等级']">等级一致，可按申报等级发出</template>
            <template v-else>等级不一致，不能拿一张证书的日期套另一张的等级</template>
          </li>
          <li v-if="linkedCalcs(row).length === 0" class="bad">未关联已办结平差，报告无检定依据可核对</li>
        </ul>
      </article>
    </div>

    <div v-else-if="moduleKey === 'verification'">
      <article v-for="row in rows" :key="String(row.id)" class="verify-card" :data-testid="`verify-cert-${row.id}`">
        <div class="verify-card-head">
          <strong>{{ row['证书编号'] }}</strong>
          <span class="verify-meta">{{ row['仪器编号'] }} · {{ row['精度等级'] }} · {{ row.status }}</span>
        </div>
        <p class="verify-meta">有效期 {{ row['生效日期'] }} 至 {{ row['截止日期'] }}，签认：{{ row['签认人员'] }}</p>
        <p class="verify-msg" :class="row.status === '已确认' ? 'ok' : 'warn'">
          {{ row.status === '已确认' ? '已确认，可用于覆盖窗口内的观测核对' : '未确认前不能作为任何观测的资格依据' }}
        </p>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { adoptLevelingBasis } from '@/api/local-service'
import type { EntryRow } from '@/data/types'
import { levelingBasis } from '@/domain/verification'
import { relatedLevelingRows } from '@/domain/calc'
import { reportLinkedCalcRows } from '@/domain/report'

const props = defineProps<{ moduleKey: string; rows: EntryRow[] }>()
const emit = defineEmits<{ (event: 'reload'): void; (event: 'error', message: string): void }>()

const busy = ref(false)

const HINTS: Record<string, string> = {
  leveling: '按观测当天核对仪器检定凭据：仅已确认且有效期覆盖观测日的证书可采用，附近日期的合格证不自动适用。',
  calc: '平差受理前逐笔核对水准观测采用的确切证书；无凭据观测不得当合格依据，旧平差按当时依据回查。',
  report: '报告办件按平差实际采用的那张证书核对申报等级，禁止串用不同证书的日期与等级。',
  verification: '证书须经确认，并在生效—截止窗口内才具备核对资格。',
}
const panelHint = HINTS[props.moduleKey] ?? ''

function basisOf(row: EntryRow) {
  return levelingBasis(row)
}

function certificatesOf(row: EntryRow): EntryRow[] {
  const basis = levelingBasis(row)
  return basis.status === 'eligible' ? basis.certificates : []
}

function linkedLeveling(row: EntryRow) {
  return relatedLevelingRows(row)
}

function linkedCalcs(row: EntryRow) {
  return reportLinkedCalcRows(row)
}

async function adopt(row: EntryRow, certificate: EntryRow) {
  if (busy.value) return
  busy.value = true
  try {
    const result = await adoptLevelingBasis(Number(row.id), String(certificate['证书编号']))
    if (!result.ok) {
      emit('error', result.message)
      return
    }
    emit('reload')
  } finally {
    busy.value = false
  }
}
</script>
