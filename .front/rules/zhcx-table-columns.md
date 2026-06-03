---
paths:
  - "**/src/pages/**/config/columns.tsx"
  - "**/src/pages/**/config/columns.ts"
  - "**/src/utils/base/enumData/dataSource/modules/**/*.ts"
triggers:
  - "表格"
  - "列表"
  - "列配置"
  - "columns"
  - "MyTable"
  - "枚举"
  - "Tag"
---

# 智汇创想表格列规则

当项目使用 `MyTable`、`getTypeOrMapData`、`@zhcxkj/react-antd-extends` 等智汇创想工程结构时应用。

1. 表格列配置默认放在 `src/pages/**/config/columns.tsx`，页面入口只负责引用。
2. 枚举统一放在 `src/utils/base/enumData/dataSource/modules/`，格式保持 `{ title, value }`，不要在页面或 columns 文件里硬编码枚举数组。
3. 枚举命名遵循项目模式：查询表单用 `xxxListTypeData`，表格渲染用 `xxxListMapData`；字符串 key 场景按项目已有 `xxxStringMapMapData` 模式处理。
4. 枚举展示优先使用项目已有 `Tag` 或映射组件，标签、国旗、链接等展示优先复用 `ZhLabelExtend`、`NationalFlag`、`Link` 等项目组件。
5. 行选择状态按项目文档使用深响应状态工具和 `rowSelectChange`，不要只维护 keys 导致选中行数据丢失。
6. 批量复制、批量操作等功能优先复用 `extractCopyFn` 等已有工具。
