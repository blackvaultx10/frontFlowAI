---
paths:
  - "**/src/pages/**/config/queryForm.tsx"
  - "**/src/pages/**/config/queryForm.ts"
triggers:
  - "搜索"
  - "查询"
  - "筛选"
  - "搜索表单"
  - "查询表单"
  - "MyQueryForm"
  - "queryForm"
  - "queryFormConfig"
  - "筛选条件"
  - "搜索条件"
---

# 智汇创想查询表单规则

当项目使用 `MyQueryForm`、`@zhcxkj/react-antd-extends`、`operateConfig` 等智汇创想工程结构时应用。

1. 查询表单配置默认放在 `src/pages/**/config/queryForm.tsx`，页面入口只负责引用。
2. 有通用配置函数时优先复用，例如国家、仓库、运输方式、供应商、订单来源等；物流/承运商类供应商优先确认是否使用供应商通用配置。
3. 远程下拉优先使用项目已有的 `buildSelectLoadForm` 模式，并按项目约定处理 `MAX_NUMBER`。
4. `zhQuickSaveProps.fixedRequestParams` 必须来自当前页面 `operateConfig.query`，不要手写系统编码和菜单编码。
5. 常见字段类型使用项目已有值：`input`、`select`、`selectSearch`、`selectSearchMultiple`、`batchInput`、`groupSelectBatchInput`、`dateRange`、`dateTimeRange`、`groupSelectDateTimeRange`、`numberRang`、`treeSelect`。
6. `groupSelectBatchInput` 的 `vmodel` 需要显式元组类型；`groupSelectDateTimeRange` 不默认支持 `showTime`；`numberRang` 按项目组件真实类型配置。
7. 为了保留字面量类型，复杂配置必要时使用 `as const` 或项目已有类型约束。
8. 不要在查询配置里写死权限、菜单、枚举数组或临时接口结构。
9. `numberRang` 是组件库真实拼写，不要改成 `numberRange`。
10. 如果用户说“按图片/原型加搜索条件”，应先识别字段类型，再按 `MyQueryForm` 配置输出。
