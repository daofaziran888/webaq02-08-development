import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'verification'
export const ENTITY = '检定凭据'
export const NAME = '检定凭据'
export const OPERATION_TERM = '录入凭据'
export const FIELDS = ["证书编号", "仪器编号", "精度等级", "生效日期", "截止日期", "签认人员", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["证书编号", "仪器编号", "精度等级", "生效日期", "截止日期"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = { "录入凭据": "待确认", "确认凭据": "已确认", "撤回凭据": "已撤回" }

export function validate(values: Record<string, string>): string[] {
  const missing = REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
  if (missing.length) {
    return missing
  }
  if (String(values['截止日期']).trim() < String(values['生效日期']).trim()) {
    return ['截止日期']
  }
  return []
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

/** 一张检定凭据在指定观测日是否处于有效期内（含起止当日）。 */
export function certificateCoversDate(certificate: EntryRow, observedOn: string): boolean {
  const start = String(certificate['生效日期'] ?? '')
  const end = String(certificate['截止日期'] ?? '')
  return Boolean(start && end && observedOn) && start <= observedOn && observedOn <= end
}

/**
 * 某台仪器在观测当天可核对的有效检定凭据：
 * 只认「已确认」且有效期窗口覆盖观测日的证书；附近日期但不覆盖当天的合格证不算。
 */
export function findEligibleCertificates(instrumentNo: string, observedOn: string): EntryRow[] {
  const key = String(instrumentNo ?? '').trim()
  if (!key || !observedOn) {
    return []
  }
  return listRows(MODULE)
    .filter((row) =>
      row.status === '已确认' &&
      String(row['仪器编号']).trim() === key &&
      certificateCoversDate(row, observedOn),
    )
    .sort((a, b) => String(a['证书编号']).localeCompare(String(b['证书编号'])))
}

export type BasisCheck = {
  /** 无任何可核对凭据 */
  status: 'none'
  message: string
} | {
  /** 已有可采用的有效凭据 */
  status: 'eligible'
  message: string
  certificates: EntryRow[]
} | {
  /** 观测已办结，沿用当时落定的确切证书 */
  status: 'settled'
  message: string
  certificate: EntryRow
  grade: string
}

/**
 * 汇总一笔水准观测当前的检定核对结论。
 * 已经落定采用证书的，按当时依据回查；新补录或续检的证书不会改写历史结论。
 */
export function levelingBasis(leveling: EntryRow): BasisCheck {
  const observedOn = String(leveling['观测日期'] ?? '')
  const instrumentNo = String(leveling['仪器编号'] ?? '')
  const settledId = String(leveling['采用凭据编号'] ?? '').trim()

  if (settledId) {
    const certificate = listRows(MODULE).find((row) => String(row['证书编号']) === settledId)
    const grade = String(leveling['采用精度等级'] ?? (certificate ? certificate['精度等级'] : ''))
    if (!certificate) {
      return {
        status: 'settled',
        message: `历史办结依据 ${settledId}（${grade}）已不在台账，按当时落定依据回查`,
        certificate: { id: -1, status: '已确认', pending: false, abnormal: false, '证书编号': settledId, '精度等级': grade } as EntryRow,
        grade,
      }
    }
    return {
      status: 'settled',
      message: `已按 ${settledId}（${grade}）办结，续检不改变当时依据`,
      certificate,
      grade,
    }
  }

  const certificates = findEligibleCertificates(instrumentNo, observedOn)
  if (certificates.length === 0) {
    return {
      status: 'none',
      message: instrumentNo && observedOn
        ? `${instrumentNo} 在 ${observedOn} 没有覆盖当天且已确认的检定凭据，不能作为合格依据`
        : '缺少观测日期或仪器编号，无法核对检定凭据',
    }
  }
  return {
    status: 'eligible',
    message: `有 ${certificates.length} 张有效证书可采用：${certificates.map((c) => `${c['证书编号']}（${c['精度等级']}）`).join('、')}`,
    certificates,
  }
}

/** 按证书编号取凭据。 */
export function findCertificate(certificateNo: string): EntryRow | undefined {
  return listRows(MODULE).find((row) => String(row['证书编号']) === String(certificateNo).trim())
}
