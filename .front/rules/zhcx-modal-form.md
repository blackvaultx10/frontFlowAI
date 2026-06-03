---
paths:
  - "**/src/pages/**/modules/**/*Modal.tsx"
  - "**/src/pages/**/*Modal.tsx"
  - "**/src/pages/**/modules/**/*.tsx"
triggers:
  - "弹框"
  - "弹窗"
  - "modal"
  - "createModalFn"
  - "ZhPublicForm"
  - "表单"
  - "多 Tab"
  - "多tab"
  - "AccessTabs"
  - "操作日志"
  - "logModalFn"
  - "导出"
  - "AccessButton"
  - "AccessDropdown"
---

# 智汇创想弹窗表单规则

当项目使用 `createModalFn`、`MyModal`、`ZhPublicForm` 等智汇创想弹窗表单结构时应用。

1. 弹窗优先使用项目已有 `createModalFn` + `MyModal` 模式，状态优先使用 `useStateDeepNew`。
2. `MyModal` 必须设置 `disabledHeight={true}`。
3. 关闭弹窗必须使用 `onCancel={() => { state.open = false; no(); }}` 这一类关闭模式，避免 Promise 悬挂。
4. 表单提交前必须使用项目已有校验工具，例如 `pfUtils.checkData`。
5. `ZhPublicForm` 的 `input` 必须设置 `maxLength`；`textarea` 通常设置 `maxLength` 和 `showCount`。
6. `inputNumber` 必须设置 `min`、`max`、`precision` 等边界。
7. `select` 的 options、placeholder 等组件属性按项目约定放进 `moduleProps`。
8. `select` 的 render/onChange 等复杂配置必要时按项目类型写法做类型约束或断言。
9. 表单布局宽度优先使用项目已有类名，例如 `width-50!`、`width-51!`、`width-100!`。
10. 导出成功提示使用 `exportSuccess()`，导出队列按项目已有 `exportDataQueue()` 处理。
11. `AccessButton` 的权限在组件属性 `operateConfig` 上；`AccessDropdown` 的权限在每个菜单项的 `operateConfig` 上。
12. 多 Tab 页面使用 `AccessTabs`，每个 Tab 独立配置 `operateConfig`、查询表单和表格。
13. 操作日志统一使用 `logModalFn`，不要临时写一个日志弹窗。
