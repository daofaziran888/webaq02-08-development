import type { EntryRow, ActionResult } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'report'
export const ENTITY = '测绘报告'
export const NAME = '测绘报告'
export const OPERATION_TERM = "提交报告"
export const FIELDS = ["项目名称", "完成日期", "提交单位", "申报等级", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["项目名称", "完成日期", "提交单位"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交报告": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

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

/** 报告关联的平差记录：按项目名称里的 CALC-#### 编号片段匹配。 */
export function reportLinkedCalcRows(report: EntryRow): EntryRow[] {
  const name = String(report['项目名称'] ?? '')
  const code = name.split(/\s+/).find((token) => token.startsWith('CALC-'))
  if (!code) {
    return []
  }
  return listRows('calc').filter((calc) => String(calc['项目编号']).includes(code))
}

/**
 * 报告核对闸口：申报等级必须与平差实际采用的那张证书等级一致。
 * 采用一级证书才能按一级成果提交；采用二级证书的登记不能申报成一级，
 * 也不允许拿一张证书的日期去套另一张证书的等级。
 */
export function guardAction(action: string, row: EntryRow): ActionResult | null {
  if (action !== '提交报告') {
    return null
  }
  const declared = String(row['申报等级'] ?? '').trim()
  if (!declared) {
    return { ok: false, message: `报告 ${row['登记编号']} 未填写申报等级，无法核对` }
  }
  const calcs = reportLinkedCalcRows(row)
  if (calcs.length === 0) {
    return { ok: false, message: `报告 ${row['登记编号']} 未关联已办结平差，无检定依据可核对` }
  }
  for (const calc of calcs) {
    if (String(calc.status) !== '已确认') {
      return { ok: false, message: `关联平差 ${calc['项目编号']} 尚未办结，报告不能先提交` }
    }
    const grade = String(calc['采用精度等级'] ?? '').trim()
    const certificateNo = String(calc['采用凭据编号'] ?? '').trim()
    if (!grade || !certificateNo) {
      return { ok: false, message: `关联平差 ${calc['项目编号']} 没有落定检定凭据，报告无依据` }
    }
    if (grade !== declared) {
      return {
        ok: false,
        message: `报告申报「${declared}」，但平差 ${calc['项目编号']} 实际采用 ${certificateNo}（${grade}），只能按 ${grade} 成果发出`,
      }
    }
  }
  return null
}

/** 按提交单位统计 */
export function reportsByUnit(): Map<string, EntryRow[]> {
  const map = new Map<string, EntryRow[]>()
  for (const r of listRows('report')) {
    const unit = String(r['提交单位'])
    if (!map.has(unit)) map.set(unit, [])
    map.get(unit)!.push(r)
  }
  return map
}

/** 按完成日期排序的最近报告 */
export function recentReports(count: number = 5): EntryRow[] {
  return [...listRows('report')]
    .sort((a, b) => String(b['完成日期']).localeCompare(String(a['完成日期'])))
    .slice(0, count)
}

/** 报告关联的项目平差计算 */
export function reportLinkedCalcs(projectName: string): EntryRow[] {
  return listRows('calc').filter(c =>
    String(c['项目编号']).includes(projectName.replace('测绘报告样例', 'CALC-'))
  )
}
