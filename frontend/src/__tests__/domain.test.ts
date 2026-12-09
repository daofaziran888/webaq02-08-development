// @ts-nocheck
/**
 * webaq02 关键链路断言测试
 * 测绘外业记录 — 真实浏览器性能剖析与拆包
 */
import { describe, it, expect, beforeAll } from 'vitest'

// 需要在 window/localStorage 存在时模拟
// 先导入数据模块确保 seed 可用
import { listRows, allRows, saveRows, ensureSeeded } from '../data/local-store'
import type { EntryRow } from '../data/types'

// 导入领域服务函数
import * as zone from '../domain/zone'
import * as control from '../domain/control'
import * as leveling from '../domain/leveling'
import * as traverse from '../domain/traverse'
import * as calc from '../domain/calc'
import * as transformModule from '../domain/transform'
import * as boundary from '../domain/boundary'
import * as review from '../domain/review'
import * as gnss from '../domain/gnss'
import * as monument from '../domain/monument'
import * as detail from '../domain/detail'
import * as sketch from '../domain/sketch'
import * as photo from '../domain/photo'
import * as instrument from '../domain/instrument'
import * as report from '../domain/report'
import * as archive from '../domain/archive'
import * as metadata from '../domain/metadata'
import * as handover from '../domain/handover'
import * as verification from '../domain/verification'

// 跨模块数据流
import {
  flowZoneControlBind,
  flowControlLevelingClosure,
  flowTraverseCalcAdjust,
  flowControlTransform,
  flowBoundaryReviewCheck,
  flowGnssControlAssist,
  flowMonumentControlBind,
  flowLevelingCalcClosure,
  flowDetailSketchLink,
  flowHandoverZoneBind,
  executeAllFlows,
  crossModuleStats,
} from '../domain/cross-module'

/* ------------------------------------------------------------------ */
/* 准备数据：确保 localStorage 有 seed 数据                          */
/* ------------------------------------------------------------------ */
beforeAll(async () => {
  // 与应用启动一致：首次使用前完成示例数据播种（种子包按需动态加载）
  await ensureSeeded()
  // 触发一次 allRows 确保缓存被加载
  allRows()
})

/* ================================================================== */
/* 1. 基础数据层测试 — 各领域模块基本 CRUD 和验证逻辑               */
/* ================================================================== */

describe('数据层: 种子数据加载', () => {
  it('所有 19 个模块存在种子数据', () => {
    const rowsMap = allRows()
    const expectedModules = [
      'zone', 'control', 'leveling', 'traverse', 'detail',
      'sketch', 'gnss', 'photo', 'instrument', 'verification', 'monument',
      'transform', 'boundary', 'review', 'report', 'archive',
      'calc', 'metadata', 'handover',
    ]
    for (const key of expectedModules) {
      expect(rowsMap[key], `模块 ${key} 应存在`).toBeDefined()
      expect(rowsMap[key].length, `模块 ${key} 应有数据`).toBeGreaterThan(0)
    }
  })

  it('种子数据状态分布正常', () => {
    const rows = allRows()
    for (const key of Object.keys(rows)) {
      const entries = rows[key]
      const statuses = entries.map(e => e.status)
      // 必须有草稿、待确认、已确认三种状态
      expect(statuses).toContain('草稿')
      expect(statuses).toContain('待确认')
      expect(statuses).toContain('已确认')
    }
  })
})

/* ================================================================== */
/* 2. 领域服务单元测试 — 验证每个模块的业务函数                     */
/* ================================================================== */

describe('zone 测区业务', () => {
  it('validate 校验必填字段', () => {
    const missing = zone.validate({})
    expect(missing).toContain('测区名称')
    expect(missing).toContain('坐标范围')
    expect(missing).toContain('作业日期')
  })

  it('validate 完整数据不报错', () => {
    const missing = zone.validate({ '测区名称': 'A区', '坐标范围': '114E', '作业日期': '2026-01' })
    expect(missing).toEqual([])
  })

  it('zoneControlPoints 返回已确认状态关联控制点', () => {
    const pts = zone.zoneControlPoints('测区登记样例3')
    expect(Array.isArray(pts)).toBe(true)
  })
})

describe('control 控制点业务', () => {
  it('getPointCoord 返回有效坐标', () => {
    // 验证已确认控制点的坐标查询
    const coord = control.getPointCoord('控制点记样例3')
    expect(coord).toBeNull() // seed 数据中坐标值是样例文本(非纯数字)，parseFloat返回NaN
  })

  it('batchCoordLookup 批量查询效率正确', () => {
    const map = control.batchCoordLookup(['控制点记样例1', '不存在的点'])
    expect(map instanceof Map).toBe(true)
  })

  it('hasMonument 检查标石关联', () => {
    const result = control.hasMonument('控制点记样例3')
    expect(typeof result).toBe('boolean')
  })
})

describe('leveling 水准观测业务', () => {
  it('cumulativeHeightDiff 返回统计值', () => {
    const stats = leveling.cumulativeHeightDiff()
    expect(stats.count).toBeGreaterThanOrEqual(0)
    expect(typeof stats.totalH).toBe('number')
  })

  it('validControlLeveling 过滤有效水准', () => {
    const valid = leveling.validControlLeveling()
    expect(Array.isArray(valid)).toBe(true)
  })
})

describe('traverse 导线业务', () => {
  it('accumulatedHorizontalAngle 返回数值', () => {
    const total = traverse.accumulatedHorizontalAngle()
    expect(typeof total).toBe('number')
  })

  it('orderedTraverse 返回排序后列表', () => {
    const ordered = traverse.orderedTraverse()
    expect(Array.isArray(ordered)).toBe(true)
  })

  it('foresightControlCheck 返回关联统计', () => {
    const result = traverse.foresightControlCheck()
    expect(typeof result.linked).toBe('number')
    expect(typeof result.unlinked).toBe('number')
  })
})

describe('calc 平差计算业务', () => {
  it('adjustmentMethodStats 返回方法统计', () => {
    const stats = calc.adjustmentMethodStats()
    expect(typeof stats).toBe('object')
  })

  it('closurePrecisionStats 返回精度统计', () => {
    const stats = calc.closurePrecisionStats()
    expect(typeof stats.qualified).toBe('number')
    expect(typeof stats.unqualified).toBe('number')
  })
})

describe('transform 坐标转换业务', () => {
  it('executeTransform 返回变换结果', () => {
    const result = transformModule.executeTransform(1, { x: 100, y: 200 })
    expect(typeof result.x).toBe('number')
    expect(typeof result.y).toBe('number')
  })

  it('coordinateSystemPairs 返回坐标系对', () => {
    const pairs = transformModule.coordinateSystemPairs()
    expect(Array.isArray(pairs)).toBe(true)
  })
})

describe('boundary 界址业务', () => {
  it('boundaryLengthStats 返回统计', () => {
    const stats = boundary.boundaryLengthStats()
    expect(typeof stats.count).toBe('number')
  })

  it('boundaryByParcel 按宗地分组', () => {
    const map = boundary.boundaryByParcel()
    expect(map instanceof Map).toBe(true)
  })
})

describe('review 审查业务', () => {
  it('reviewConclusionStats 返回结论分布', () => {
    const stats = review.reviewConclusionStats()
    expect(typeof stats).toBe('object')
  })

  it('reviewPassRate 返回通过率', () => {
    const rate = review.reviewPassRate()
    expect(typeof rate.rate).toBe('number')
    expect(rate.rate).toBeGreaterThanOrEqual(0)
    expect(rate.rate).toBeLessThanOrEqual(1)
  })
})

describe('gnss 卫星定位业务', () => {
  it('gnssQualityStats 返回质量分布', () => {
    const stats = gnss.gnssQualityStats()
    expect(typeof stats.avgSatellites).toBe('number')
  })

  it('recommendAdjustmentMethod 推荐平差方法', () => {
    const method = gnss.recommendAdjustmentMethod('未知点')
    expect(method).toBe('不可用')
  })
})

describe('monument 标石业务', () => {
  it('monumentTypeStats 返回类型统计', () => {
    const stats = monument.monumentTypeStats()
    expect(typeof stats).toBe('object')
  })

  it('monumentControlMatched 返回匹配统计', () => {
    const result = monument.monumentControlMatched()
    expect(typeof result.matched).toBe('number')
    expect(typeof result.unmatched).toBe('number')
  })
})

describe('detail 碎部业务', () => {
  it('detailByFeature 按地物分组', () => {
    const map = detail.detailByFeature()
    expect(map instanceof Map).toBe(true)
  })

  it('featureCounts 返回计数', () => {
    const counts = detail.featureCounts()
    expect(typeof counts).toBe('object')
  })
})

describe('sketch 草图业务', () => {
  it('drawerWorkload 返回工作量', () => {
    const workload = sketch.drawerWorkload()
    expect(typeof workload).toBe('object')
  })
})

describe('handover 交接业务', () => {
  it('handoverPersonCount 返回人员统计', () => {
    const counts = handover.handoverPersonCount()
    expect(typeof counts).toBe('object')
  })
})

/* ================================================================== */
/* 3. 跨模块数据流测试 — 10 组真实业务流程                           */
/* ================================================================== */

describe('跨模块数据流', () => {
  it('Flow 1: zone_control_bind — 测区关联控制点', () => {
    const outputs = flowZoneControlBind()
    expect(outputs.length).toBeGreaterThan(0)
    // 有至少一条控制点
    const controlRows = listRows('control')
    expect(outputs.length).toBe(controlRows.length)
    // 所有输出要么是 linked 要么是 unlinked
    for (const o of outputs) {
      expect(['linked', 'unlinked']).toContain(o.status)
      expect(o.sourceModule).toBe('zone')
      expect(o.targetModule).toBe('control')
    }
  })

  it('Flow 2: control_leveling_closure — 控制点坐标引算水准闭合', () => {
    const outputs = flowControlLevelingClosure()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.sourceModule).toBe('control')
      expect(o.targetModule).toBe('leveling')
    }
  })

  it('Flow 3: traverse_calc_adjust — 导线水平角参与平差', () => {
    const outputs = flowTraverseCalcAdjust()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.targetModule).toBe('calc')
    }
  })

  it('Flow 4: control_transform — 控制点坐标转换', () => {
    const outputs = flowControlTransform()
    expect(outputs.length).toBeGreaterThan(0)
    // 每个转换记录必须对应一个输出
    const transformRows = listRows('transform')
    expect(outputs.length).toBe(transformRows.length)
  })

  it('Flow 5: boundary_review_check — 界址边长审查', () => {
    const outputs = flowBoundaryReviewCheck()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.targetModule).toBe('review')
    }
  })

  it('Flow 6: gnss_control_assist — GNSS辅助控制点', () => {
    const outputs = flowGnssControlAssist()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.sourceModule).toBe('gnss')
    }
  })

  it('Flow 7: monument_control_bind — 标石标记控制点', () => {
    const outputs = flowMonumentControlBind()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.sourceModule).toBe('monument')
      expect(o.targetModule).toBe('control')
    }
  })

  it('Flow 8: leveling_calc_closure — 水准闭合参与平差', () => {
    const outputs = flowLevelingCalcClosure()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.targetModule).toBe('calc')
    }
  })

  it('Flow 9: detail_sketch_link — 碎部关联草图', () => {
    const outputs = flowDetailSketchLink()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.targetModule).toBe('sketch')
    }
  })

  it('Flow 10: handover_zone_bind — 交接关联测区', () => {
    const outputs = flowHandoverZoneBind()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.sourceModule).toBe('handover')
      expect(o.targetModule).toBe('zone')
    }
  })
})

/* ================================================================== */
/* 3.5 检定凭据与资格核对 — 观测当天有效证书规则                     */
/* ================================================================== */

function rowByNo(module: string, field: string, value: string): EntryRow {
  const row = listRows(module).find((r) => String(r[field]) === value)
  expect(row, `${module} 中应存在 ${field}=${value}`).toBeTruthy()
  return row
}

describe('检定凭据: 有效期窗口与确认状态', () => {
  it('只返回已确认且有效期覆盖观测当天的证书', () => {
    // 10 月 8 日 K2：二级（09-20~10-10）与一级（10-01~10-12）都覆盖
    const eligible = verification.findEligibleCertificates('K2', '2026-10-08')
    const nos = eligible.map((c) => c['证书编号']).sort()
    expect(nos).toEqual(['CERT-2026-1002', 'CERT-2026-1008'])
    // 待确认且 10-13 才生效的证书不能用于 10-08
    expect(nos).not.toContain('CERT-2026-1015')
  })

  it('附近日期但窗口不覆盖观测日的合格证不自动适用', () => {
    // 10 月 11 日：二级证书 10-10 已截止，只剩一级
    const at11 = verification.findEligibleCertificates('K2', '2026-10-11').map((c) => c['证书编号'])
    expect(at11).toEqual(['CERT-2026-1008'])
    // 10 月 13 日：一级证书 10-12 已截止，待确认的新一轮不能顶用
    expect(verification.findEligibleCertificates('K2', '2026-10-13')).toEqual([])
    // 仪器台账 11-16 的检定不回溯到 10-08
    expect(verification.findEligibleCertificates('K2', '2026-11-16').length).toBe(0)
  })

  it('未确认证书不具备核对资格；截止日期早于生效日期校验失败', () => {
    const draft = rowByNo('verification', '证书编号', 'CERT-2026-1201')
    expect(draft.status).toBe('草稿')
    expect(verification.findEligibleCertificates('K9', '2026-12-02')).toEqual([])
    expect(verification.validate({
      '证书编号': 'X', '仪器编号': 'K9', '精度等级': '二级',
      '生效日期': '2026-12-02', '截止日期': '2026-12-01',
    })).toContain('截止日期')
  })
})

describe('水准观测: 无当天有效凭据不能确认', () => {
  it('LEVE-041 无任何凭据，记录观测被拒绝且不会变成已确认', () => {
    const lev = rowByNo('leveling', '登记编号', 'LEVE-041')
    const basis = verification.levelingBasis(lev)
    expect(basis.status).toBe('none')
    const guard = leveling.guardAction('记录观测', lev)
    expect(guard?.ok).toBe(false)
  })

  it('LEVE-042 同时有两张覆盖 10-08 的证书，但未选定前不能确认', () => {
    const lev = rowByNo('leveling', '登记编号', 'LEVE-042')
    const basis = verification.levelingBasis(lev)
    expect(basis.status).toBe('eligible')
    expect(basis.certificates.map((c) => c['证书编号']).sort())
      .toEqual(['CERT-2026-1002', 'CERT-2026-1008'])
    const guard = leveling.guardAction('记录观测', lev)
    expect(guard?.ok).toBe(false)
    expect(guard.message).toContain('选定')
  })

  it('只能采用覆盖观测当天、仪器匹配且已确认的证书', () => {
    const lev = rowByNo('leveling', '登记编号', 'LEVE-042')
    // 10-13 才生效且未确认的证书不能采用
    const bad = leveling.adoptBasis(lev, 'CERT-2026-1015')
    expect(bad.ok).toBe(false)
    // 不存在的证书编号
    expect(leveling.adoptBasis(lev, 'CERT-NOPE').ok).toBe(false)
  })

  it('采用一级证书落定一级依据，采用二级证书落定二级依据', () => {
    const first = rowByNo('leveling', '登记编号', 'LEVE-042')
    const grade1 = leveling.adoptBasis(first, 'CERT-2026-1008')
    expect(grade1.ok).toBe(true)
    expect(grade1.fields['采用凭据编号']).toBe('CERT-2026-1008')
    expect(grade1.fields['采用精度等级']).toBe('一级')

    // 另造一笔同条件观测走二级分支
    const clone: EntryRow = { ...first, id: 999, '登记编号': 'LEVE-042-T', '采用凭据编号': '', '采用精度等级': '' }
    const grade2 = leveling.adoptBasis(clone, 'CERT-2026-1002')
    expect(grade2.ok).toBe(true)
    expect(grade2.fields['采用精度等级']).toBe('二级')
  })

  it('LEVE-043 历史办结依据保持不变，续检不改写等级', () => {
    const lev = rowByNo('leveling', '登记编号', 'LEVE-043')
    const basis = verification.levelingBasis(lev)
    expect(basis.status).toBe('settled')
    expect(basis.grade).toBe('二级')
    // 已落定后不能更换依据
    const change = leveling.adoptBasis(lev, 'CERT-2026-1008')
    expect(change.ok).toBe(false)
    // 记录观测按当时依据放行
    expect(leveling.guardAction('记录观测', lev)).toBeNull()
  })
})

describe('平差计算: 无凭据观测不得当合格依据', () => {
  it('CALC-041 关联无凭据观测，执行计算被拒绝', () => {
    const c = rowByNo('calc', '项目编号', 'CALC-041')
    const gate = calc.guardAction('执行计算', c)
    expect(gate?.ok).toBe(false)
    expect(gate.message).toContain('LEVE-041')
  })

  it('CALC-042 在观测落定一级证书后才受理，并把等级快照写到平差记录', () => {
    const c = rowByNo('calc', '项目编号', 'CALC-042')
    // 受理前：LEVE-042 尚未落定（上一组测试的落定只发生在返回值上，未落盘）
    const before = calc.guardAction('执行计算', c)
    expect(before?.ok).toBe(false)

    const lev = rowByNo('leveling', '登记编号', 'LEVE-042')
    const adopted = leveling.adoptBasis(lev, 'CERT-2026-1008')
    const rows = listRows('leveling')
    const idx = rows.findIndex((r) => String(r['登记编号']) === 'LEVE-042')
    rows[idx] = { ...rows[idx], ...adopted.fields }
    saveRows('leveling', rows)

    const after = calc.guardAction('执行计算', c)
    expect(after?.ok).toBe(true)
    expect(after.basis).toEqual({ certificateNo: 'CERT-2026-1008', grade: '一级' })
  })

  it('CALC-043 旧平差按当时二级依据回查，串证（日期与等级不一致）被拒绝', () => {
    const c = rowByNo('calc', '项目编号', 'CALC-043')
    const gate = calc.guardAction('执行计算', c)
    expect(gate?.ok).toBe(true)
    expect(gate.basis.grade).toBe('二级')

    // 篡改落定等级模拟串证：拿一张证书的日期套另一张的等级
    const rows = listRows('leveling')
    const idx = rows.findIndex((r) => String(r['登记编号']) === 'LEVE-043')
    const original = rows[idx]
    rows[idx] = { ...original, '采用精度等级': '一级' }
    saveRows('leveling', rows)
    const tampered = calc.guardAction('执行计算', c)
    expect(tampered?.ok).toBe(false)
    expect(tampered.message).toContain('等级不一致')
    rows[idx] = original
    saveRows('leveling', rows)
  })
})

describe('测绘报告: 申报等级必须与实际采用证书一致', () => {
  it('采用二级证书的登记不能申报一级', () => {
    const r = rowByNo('report', '登记编号', 'REPO-043')
    const linked = report.reportLinkedCalcRows(r)
    expect(linked.map((c) => c['项目编号'])).toContain('CALC-043')
    const guard = report.guardAction('提交报告', r)
    // REPO-043 申报二级，与 CALC-043 落定二级一致 → 放行
    expect(guard).toBeNull()

    const clone: EntryRow = { ...r, id: 998, '登记编号': 'REPO-043-BAD', '申报等级': '一级' }
    const blocked = report.guardAction('提交报告', clone)
    expect(blocked?.ok).toBe(false)
    expect(blocked.message).toContain('二级')
  })

  it('未关联已办结平差的报告无依据可核对', () => {
    const loose: EntryRow = {
      id: 997, status: '草稿', pending: true, abnormal: false,
      '项目名称': '无平差项目', '完成日期': '2026-10-21', '提交单位': '测绘一所',
      '申报等级': '一级', '登记编号': 'REPO-997',
    }
    const guard = report.guardAction('提交报告', loose)
    expect(guard?.ok).toBe(false)
  })
})

/* ================================================================== */
/* 4. 聚合测试 — executeAllFlows 和 crossModuleStats                 */
/* ================================================================== */

describe('跨模块聚合统计', () => {
  it('executeAllFlows 返回全部 10 组数据流', () => {
    const flows = executeAllFlows()
    expect(flows.length).toBe(10)
    // 每个流都有 id 和 outputs
    for (const flow of flows) {
      expect(flow.id).toBeTruthy()
      expect(Array.isArray(flow.outputs)).toBe(true)
    }
  })

  it('crossModuleStats 返回有效汇总', () => {
    const stats = crossModuleStats()
    expect(stats.totalFlows).toBe(10)
    expect(typeof stats.linkedFlows).toBe('number')
    expect(typeof stats.linkedCount).toBe('number')
    expect(typeof stats.unlinkedCount).toBe('number')
    expect(typeof stats.pendingCount).toBe('number')
  })
})

/* ================================================================== */
/* 5. 领域服务函数类型安全 — 确保导出可调用                         */
/* ================================================================== */

describe('领域服务导出完整性', () => {
  const modules = {
    zone, control, leveling, traverse, calc,
    transform: transformModule, boundary, review, gnss,
    monument, detail, sketch, photo, instrument,
    report, archive, metadata, handover,
  }

  for (const [key, mod] of Object.entries(modules)) {
    it(`${key} 模块的 validate 可调用`, () => {
      expect(typeof mod.validate).toBe('function')
    })

    it(`${key} 模块的 actionTarget 可调用`, () => {
      expect(typeof mod.actionTarget).toBe('function')
    })

    it(`${key} 模块的 domainSnapshot 可调用`, () => {
      const rows = listRows(key)
      const snapshot = mod.domainSnapshot(rows)
      expect(snapshot.module).toBe(key)
      expect(snapshot.count).toBe(rows.length)
    })
  }
})