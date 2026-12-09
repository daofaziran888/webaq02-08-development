import type { EntryRow, ActionResult } from '@/data/types'
import { listRows } from '@/data/local-store'
import { findEligibleCertificates, findCertificate, levelingBasis } from './verification'

export const MODULE = 'leveling'
export const ENTITY = '水准观测'
export const NAME = '水准观测'
export const OPERATION_TERM = "记录观测"
export const FIELDS = ["起点号", "终点号", "高差值", "观测日期", "仪器编号", "登记编号", "采用凭据编号", "采用精度等级", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["起点号", "终点号", "高差值"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"记录观测": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}

/**
 * 动作前置核对：记录观测（确认）前必须已在检定核对中选定一张覆盖观测当天的
 * 有效证书作为本笔观测的确切依据。
 * - 无任何可核对凭据：附近日期的合格证、未确认证书、窗口不覆盖观测日的证书都不能放行。
 * - 有可采用证书但尚未选定：先在检定核对面板落定一张，再确认观测。
 * - 已落定采用证书的历史观测按当时依据放行，续检、新补录证书都不改写结论。
 */
export function guardAction(action: string, row: EntryRow): ActionResult | null {
  if (action !== '记录观测') {
    return null
  }
  const basis = levelingBasis(row)
  if (basis.status === 'none') {
    return { ok: false, message: `无法记录观测：${basis.message}` }
  }
  if (basis.status === 'eligible') {
    return {
      ok: false,
      message: `请先在检定核对中选定一张有效证书作为 ${row['登记编号']} 的确切依据，再记录观测`,
    }
  }
  return null
}

/**
 * 平差经办从可核对的证书中选定一张作为本笔观测的确切依据。
 * 只能采用覆盖观测当天、仪器匹配且已确认的证书；落定后写明证书编号与等级，
 * 后续报告核对不得再拿一张证书的日期套另一张的等级。
 */
export function adoptBasis(row: EntryRow, certificateNo: string): ActionResult & { fields?: Record<string, string> } {
  const observedOn = String(row['观测日期'] ?? '')
  const instrumentNo = String(row['仪器编号'] ?? '')
  const settledId = String(row['采用凭据编号'] ?? '').trim()
  if (settledId) {
    return { ok: false, message: `${row['登记编号']} 已按 ${settledId} 办结，不能更换依据` }
  }
  const certificate = findCertificate(certificateNo)
  if (!certificate) {
    return { ok: false, message: `证书 ${certificateNo} 不存在` }
  }
  const eligible = findEligibleCertificates(instrumentNo, observedOn)
  if (!eligible.some((item) => String(item['证书编号']) === String(certificateNo).trim())) {
    return {
      ok: false,
      message: `证书 ${certificateNo} 不覆盖 ${instrumentNo} 在 ${observedOn} 的观测，不能作为本次依据`,
    }
  }
  return {
    ok: true,
    message: `已采用 ${certificate['证书编号']}（${certificate['精度等级']}）作为 ${row['登记编号']} 的确切依据`,
    fields: {
      '采用凭据编号': String(certificate['证书编号']),
      '采用精度等级': String(certificate['精度等级']),
    },
  }
}

import { planarDistance } from './control'

/** 计算单一水准段的高差闭合 */
export function singleClosureError(levelingId: number): number | null {
  const lev = listRows('leveling').find(r => Number(r.id) === levelingId)
  if (!lev) return null
  const h = parseFloat(String(lev['高差值']))
  if (isNaN(h)) return null
  const dist = planarDistance(String(lev['起点号']), String(lev['终点号']))
  if (dist === null) return null
  // 容许误差 = sqrt(距离km) * 40mm → 转为米
  const allowable = Math.sqrt(dist / 1000) * 0.04
  return Math.abs(h - allowable)
}

/** 批量计算水准观测累计高差 */
export function cumulativeHeightDiff(): { totalH: number; count: number; maxH: number; minH: number } {
  const rows = listRows('leveling')
  let totalH = 0
  let count = 0
  let maxH = -Infinity
  let minH = Infinity
  for (const r of rows) {
    const h = parseFloat(String(r['高差值']))
    if (!isNaN(h)) {
      totalH += h
      count++
      if (h > maxH) maxH = h
      if (h < minH) minH = h
    }
  }
  return { totalH, count, maxH: count > 0 ? maxH : 0, minH: count > 0 ? minH : 0 }
}

/** 判断水准线路是否闭环 */
export function isClosedLoop(levelingIds: number[]): boolean {
  if (levelingIds.length < 2) return false
  const rows = listRows('leveling').filter(r => levelingIds.includes(Number(r.id)))
  if (rows.length < 2) return false
  const startPts = new Set(rows.map(r => String(r['起点号'])))
  const endPts = new Set(rows.map(r => String(r['终点号'])))
  return [...startPts].some(pt => endPts.has(pt))
}

/** 控制点有效的水准观测 */
export function validControlLeveling(): EntryRow[] {
  const controls = listRows('control')
  const controlPts = new Set(controls.map(c => String(c['点号'])))
  return listRows('leveling').filter(r =>
    controlPts.has(String(r['起点号'])) && controlPts.has(String(r['终点号']))
  )
}
