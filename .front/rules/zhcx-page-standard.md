---
paths:
  - "**/src/pages/**/*.tsx"
  - "**/src/pages/**/*.ts"
triggers:
  - "页面"
  - "新增页面"
  - "业务页面"
  - "列表页"
  - "MyContent"
  - "MyTable"
  - "tableTransfer"
---

# 智汇创想页面标准规则

当项目存在 Umi、React、Ant Design、`@zhcxkj/react-antd-extends`、`MyContent`、`MyTable`、`operateConfig` 等结构时应用。

1. 新页面默认目录结构为 `index.tsx`、`types.d.ts`、`config/queryForm.tsx`、`config/columns.tsx`、`modules/*Modal.tsx`。
2. 页面主体优先使用 `MyContent.useMyContent()` 控制模式，`MyContent` 子节点使用函数形式接收 `control`。
3. 首次查询优先使用项目文档中的 `useDebounceEffect(() => control.getList(), [])` 模式。
4. 查询表单使用 `MyQueryForm`，表格使用 `MyTable`，接口使用 `tableTransfer(apiFunction)` 包装。
5. 表格数据、分页、loading 默认交给 `MyTable`、`tableTransfer` 和接口层处理，不要手写 `useState` 维护。
6. 页面内不要写死枚举数组，枚举应放到 `src/utils/base/enumData/dataSource/modules/`。
7. 查询、导出、新增、删除、审核、提交、日志等操作要接入当前页面的 `operateConfig`。
8. 破坏性操作必须先调用项目已有 `confirm`。
9. 导出成功提示使用 `exportSuccess()`，操作日志使用 `logModalFn`。
10. 函数声明遵循项目风格：`function getList (params: TObj) {}`。
11. import 分组保持项目约定：第三方、项目别名、相对路径之间空行分隔。
