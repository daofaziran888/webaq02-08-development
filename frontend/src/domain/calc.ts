import type { EntryRow, ActionResult } from '@/data/types'
import { listRows } from '@/data/local-store'
import { certificateCoversDate, findCertificate, levelingBasis } from './verification'

export const MODULE = 'calc'
export const ENTITY = '平差计算'
export const NAME = '平差计算'
export const OPERATION_TERM = "执行计算"
export const FIELDS = ["项目编号", "平差方法", "闭合精度", "采用凭据编号", "采用精度等级", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["项目编号", "平差方法", "闭合精度"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"执行计算": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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

/** 按既有编号约定找关联水准：CALC-042 ↔ LEVE-042。 */
export function relatedLevelingRows(calc: EntryRow): EntryRow[] {
  const levelingCode = String(calc['项目编号']).replace('CALC-', 'LEVE-')
  return listRows('leveling').filter((row) => String(row['登记编号']).includes(levelingCode))
}

export type CalcGate = ActionResult & {
  /** 执行计算时落定到平差记录上的依据快照（全部关联观测都已受理时才有）。 */
  basis?: { certificateNo: string; grade: string }
}

/**
 * 平差受理闸口：
 * - 关联的每笔水准观测都必须已采用确切检定凭据；没有可核对有效凭据的观测不得当合格依据。
 * - 已办结的旧平差按当时落定的依据回查，续检或新补录证书不会把旧观测直接改成合格。
 */
export function guardAction(action: string, row: EntryRow): CalcGate | null {
  if (action !== '执行计算') {
    return null
  }
  const related = relatedLevelingRows(row)
  if (related.length === 0) {
    return null
  }

  const settled = related.filter((item) => String(item['采用凭据编号'] ?? '').trim() !== '')
  const unsettled = related.filter((item) => String(item['采用凭据编号'] ?? '').trim() === '')
  if (unsettled.length > 0) {
    return {
      ok: false,
      message: `存在未采用检定凭据的水准观测 ${unsettled.map((item) => item['登记编号']).join('、')}，平差不能把无凭据观测当成合格依据`,
    }
  }

  // 每张落定证书都重新按「同一张证书的日期与等级」核对，防止串证。
  for (const leveling of settled) {
    const certificateNo = String(leveling['采用凭据编号'])
    const grade = String(leveling['采用精度等级'])
    const certificate = findCertificate(certificateNo)
    if (!certificate) {
      return { ok: false, message: `水准 ${leveling['登记编号']} 的历史依据 ${certificateNo} 已不在台账，无法复核` }
    }
    if (String(certificate['精度等级']) !== grade) {
      return { ok: false, message: `证书 ${certificateNo} 的等级与水准 ${leveling['登记编号']} 落定等级不一致，禁止拿一张证书的日期套另一张的等级` }
    }
    if (!certificateCoversDate(certificate, String(leveling['观测日期']))) {
      return { ok: false, message: `证书 ${certificateNo} 不覆盖水准 ${leveling['登记编号']} 的观测日期 ${leveling['观测日期']}` }
    }
    if (String(certificate['仪器编号']).trim() !== String(leveling['仪器编号']).trim()) {
      return { ok: false, message: `证书 ${certificateNo} 的仪器与水准 ${leveling['登记编号']} 使用的仪器不一致` }
    }
    const basis = levelingBasis(leveling)
    if (basis.status !== 'settled') {
      return { ok: false, message: `水准 ${leveling['登记编号']} 的依据状态异常，无法受理` }
    }
  }

  const first = settled[0]
  return {
    ok: true,
    message: `关联 ${settled.length} 笔观测均有确切凭据，按 ${first['采用凭据编号']}（${first['采用精度等级']}）受理`,
    basis: { certificateNo: String(first['采用凭据编号']), grade: String(first['采用精度等级']) },
  }
}

/** 平差方法统计 */
export function adjustmentMethodStats(): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const r of listRows('calc')) {
    const method = String(r['平差方法'])
    stats[method] = (stats[method] || 0) + 1
  }
  return stats
}

/** 有效性检查：平差计算是否关联了控制点 */
export function calcControlBinding(projectId: string): boolean {
  const controls = listRows('control')
  return controls.some(c => String(c['登记编号']).includes(projectId))
}

/** 闭合精度统计 */
export function closurePrecisionStats(): { qualified: number; unqualified: number } {
  let qualified = 0
  let unqualified = 0
  for (const r of listRows('calc')) {
    const precision = parseFloat(String(r['闭合精度']))
    if (isNaN(precision)) { unqualified++; continue }
    if (precision < 0.05) qualified++
    else unqualified++
  }
  return { qualified, unqualified }
}
