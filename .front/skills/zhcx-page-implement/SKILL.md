---
name: zhcx-page-implement
description: 当用户要在智汇创想工程结构的 React 项目中新增或修改业务页面时使用。
---

# 智汇创想页面开发技能

## 适用场景

1. 新增业务页面。
2. 修改 `src/pages` 下已有页面。
3. 补齐页面查询、表格、按钮、弹窗、路由、权限、接口串联。

## 必读内容

1. 项目根目录的 `AGENTS.md`。
2. `docs/PAGE_STANDARD.md`。
3. `docs/AUTH_RBAC.md`。
4. `docs/DEV_WORKFLOW.md`、`docs/ACCEPTANCE_CRITERIA.md`。
5. 表单、表格、弹窗、接口相关任务再读取对应专项文档。

## 工作流程

1. 先定位同模块最相似页面，不从空白文件凭空设计。
2. 确认任务边界，只改和当前需求有关的文件。
3. 新页面默认拆成 `index.tsx`、`types.d.ts`、`config/queryForm.tsx`、`config/columns.tsx`、`modules/*Modal.tsx`。
4. 页面主体优先使用 `MyContent` 控制模式。
5. 查询表单使用 `MyQueryForm`，表格使用 `MyTable`，列表接口用 `tableTransfer`。
6. 枚举放到 `src/utils/base/enumData/dataSource/modules/`。
7. 操作权限放到 `src/utils/base/operateConfig/modules/`。
8. 临时接口放 `src/services/manual/`，已生成接口优先用 `src/services/auto/`。
9. 破坏性操作先 `confirm`，导出成功用 `exportSuccess()`，日志用 `logModalFn`。

## 完成检查

1. 页面目录是否符合项目标准。
2. 表格数据、分页、loading 是否交给项目标准组件处理。
3. 按钮、行操作、导出、删除、审核等是否接入权限。
4. 是否运行或建议运行 `pnpm ts-check`、`pnpm eslint`、`pnpm check-all`。
