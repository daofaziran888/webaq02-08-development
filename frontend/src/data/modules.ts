import type { ModuleMeta } from './types'

// 工作台从此处读取各模块的字段、状态和可执行操作。
const STATUSES = ["草稿", "待确认", "已确认", "已撤回"]
// 除主作业动作外，所有模块共用的确认/撤回流转。
const COMMON_TARGETS = { "提交确认": "待确认", "撤回记录": "已撤回" } as const

type MetaSpec = {
  key: string
  name: string
  entity: string
  desc: string
  fields: string[]
  /** 主作业动作及其流转目标（通常直接到已确认）。 */
  primary: [string, string]
  metrics: string[]
}

function buildMeta(spec: MetaSpec): ModuleMeta {
  const [primaryAction, primaryTarget] = spec.primary
  return {
    key: spec.key,
    name: spec.name,
    entity: spec.entity,
    desc: spec.desc,
    fields: spec.fields,
    statuses: STATUSES,
    actions: [primaryAction, "提交确认", "撤回记录"],
    hold: null,
    actionTargets: { [primaryAction]: primaryTarget, ...COMMON_TARGETS },
    metrics: spec.metrics,
  }
}

const COMMON_MODULES: ModuleMeta[] = [
  buildMeta({
    key: "zone",
    name: "测区登记",
    entity: "测区登记",
    desc: "测量员核对测区名称与坐标范围后登记。",
    fields: ["测区名称", "坐标范围", "作业日期", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["登记测区", "已确认"],
    metrics: ["测区总数", "待确认测区", "已确认测区"],
  }),
  buildMeta({
    key: "control",
    name: "控制点记",
    entity: "控制点记",
    desc: "测量员记录点号与坐标值。",
    fields: ["点号", "X坐标", "Y坐标", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["记录点号", "已确认"],
    metrics: ["控制点数", "待确认点数", "已确认点数"],
  }),
  buildMeta({
    key: "leveling",
    name: "水准观测",
    entity: "水准观测",
    desc: "观测员记录起点号与高差值，确认前按观测当天的仪器检定凭据核对资格。",
    fields: ["起点号", "终点号", "高差值", "观测日期", "仪器编号", "登记编号", "采用凭据编号", "采用精度等级", "负责人", "生效版本", "附注"],
    primary: ["记录观测", "已确认"],
    metrics: ["观测记录数", "待确认观测", "已确认观测"],
  }),
  buildMeta({
    key: "traverse",
    name: "导线记录",
    entity: "导线记录",
    desc: "观测员记录测站编号与前视点。",
    fields: ["测站编号", "前视点", "水平角", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["记录导线", "已确认"],
    metrics: ["导线记录数", "待确认导线", "已确认导线"],
  }),
  buildMeta({
    key: "detail",
    name: "碎部点记",
    entity: "碎部点记",
    desc: "绘图员记录点号与地物名称。",
    fields: ["点号", "地物名称", "连接关系", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["记录碎部", "已确认"],
    metrics: ["碎部点数", "待确认碎部点", "已确认碎部点"],
  }),
  buildMeta({
    key: "sketch",
    name: "外业草图",
    entity: "外业草图",
    desc: "绘图员填写图幅编号与草图名称。",
    fields: ["图幅编号", "草图名称", "绘制人员", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["绘制草图", "已确认"],
    metrics: ["草图总数", "待确认草图", "已确认草图"],
  }),
  buildMeta({
    key: "gnss",
    name: "卫星定位",
    entity: "卫星定位",
    desc: "接收员记录点号与卫星数量。",
    fields: ["点号", "卫星数量", "定位精度", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["记录定位", "已确认"],
    metrics: ["定位记录数", "待确认定位", "已确认定位"],
  }),
  buildMeta({
    key: "photo",
    name: "实地拍照",
    entity: "实地拍照",
    desc: "拍照员记录照片编号与拍摄对象。",
    fields: ["照片编号", "拍摄对象", "拍摄方位", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["记录照片", "已确认"],
    metrics: ["照片总数", "待确认照片", "已确认照片"],
  }),
  buildMeta({
    key: "instrument",
    name: "仪器台账",
    entity: "仪器台账",
    desc: "管理员记录仪器编号与检定日期，同一台仪器可登记多轮检定。",
    fields: ["仪器编号", "检定日期", "精度等级", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["登记仪器", "已确认"],
    metrics: ["仪器总数", "待确认仪器", "已确认仪器"],
  }),
  buildMeta({
    key: "monument",
    name: "标石记录",
    entity: "标石记录",
    desc: "测量员记录点号与标石类型。",
    fields: ["点号", "标石类型", "埋设日期", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["记录标石", "已确认"],
    metrics: ["标石记录数", "待确认标石", "已确认标石"],
  }),
  buildMeta({
    key: "transform",
    name: "坐标转换",
    entity: "坐标转换",
    desc: "内业员记录源坐标系与转换参数。",
    fields: ["源坐标系", "目标系", "转换参数", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["执行转换", "已确认"],
    metrics: ["转换记录数", "待确认转换", "已确认转换"],
  }),
  buildMeta({
    key: "boundary",
    name: "界址记录",
    entity: "界址记录",
    desc: "测绘员记录界址点号与边长距离。",
    fields: ["界址点号", "相邻宗地", "边长距离", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["记录界址", "已确认"],
    metrics: ["界址点数", "待确认界址", "已确认界址"],
  }),
  buildMeta({
    key: "review",
    name: "内业审查",
    entity: "内业审查",
    desc: "审查员核对图幅编号与审查结论。",
    fields: ["图幅编号", "审查结论", "审查人员", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["提交审查", "已确认"],
    metrics: ["审查总数", "待审查", "已审查"],
  }),
  buildMeta({
    key: "report",
    name: "测绘报告",
    entity: "测绘报告",
    desc: "项目负责人填写项目名称与提交单位，申报等级须与平差实际采用的证书等级一致。",
    fields: ["项目名称", "完成日期", "提交单位", "申报等级", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["提交报告", "已确认"],
    metrics: ["报告总数", "待确认报告", "已确认报告"],
  }),
  buildMeta({
    key: "archive",
    name: "成果归档",
    entity: "成果归档",
    desc: "档案员记录档案编号与保管期限。",
    fields: ["档案编号", "归档日期", "保管期限", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["登记归档", "已确认"],
    metrics: ["归档总数", "待归档", "已归档"],
  }),
  buildMeta({
    key: "calc",
    name: "平差计算",
    entity: "平差计算",
    desc: "内业员选择平差方法并记录闭合精度，受理前逐笔核对水准观测采用的检定凭据。",
    fields: ["项目编号", "平差方法", "闭合精度", "采用凭据编号", "采用精度等级", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["执行计算", "已确认"],
    metrics: ["计算总数", "待确认计算", "已确认计算"],
  }),
  buildMeta({
    key: "metadata",
    name: "元数据录",
    entity: "元数据录",
    desc: "数据员记录采用基准与比例尺。",
    fields: ["项目编号", "采用基准", "比例尺", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["登记元数据", "已确认"],
    metrics: ["元数据总数", "待确认数据", "已确认数据"],
  }),
  buildMeta({
    key: "handover",
    name: "外业交接",
    entity: "外业交接",
    desc: "交接双方确认接手人员后办结。",
    fields: ["交出人员", "接手人员", "交接区域", "登记编号", "负责人", "生效版本", "附注"],
    primary: ["确认交接", "已确认"],
    metrics: ["交接总数", "待交接", "已交接"],
  }),
]

// 检定凭据的流转与通用模块不同：录入先到待确认，再由核对员确认。
const VERIFICATION_META: ModuleMeta = {
  key: "verification",
  name: "检定凭据",
  entity: "检定凭据",
  desc: "录入仪器检定证书的有效期窗口与精度等级，经核对员确认后才能作为观测当天的资格依据。",
  fields: ["证书编号", "仪器编号", "精度等级", "生效日期", "截止日期", "签认人员", "登记编号", "负责人", "生效版本", "附注"],
  statuses: STATUSES,
  actions: ["录入凭据", "确认凭据", "撤回凭据"],
  hold: null,
  actionTargets: { "录入凭据": "待确认", "确认凭据": "已确认", "撤回凭据": "已撤回" },
  metrics: ["凭据总数", "待确认凭据", "已确认凭据"],
}

// 保持原模块顺序：检定凭据排在仪器台账之后、标石记录之前。
export const MODULES: ModuleMeta[] = [
  ...COMMON_MODULES.slice(0, 9),
  VERIFICATION_META,
  ...COMMON_MODULES.slice(9),
]

export const MODULE_BY_KEY: Map<string, ModuleMeta> = new Map(
  MODULES.map((item) => [item.key, item]),
)

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) throw new Error(`没有登记名为 ${key} 的业务模块`)
  return meta
}
