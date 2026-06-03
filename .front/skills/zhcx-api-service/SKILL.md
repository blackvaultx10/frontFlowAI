---
name: zhcx-api-service
description: 当用户修改智汇创想项目接口、Swagger 生成接口、manual 接口、导出接口或 useRequest 调用时使用。
---

# 智汇创想接口开发技能

## 适用场景

1. 修改 `src/services/auto` 或 `src/services/manual`。
2. 接入后端接口、导出接口、下载接口。
3. 处理 `pnpm gene`、Swagger 生成、接口资源字符串。
4. 页面中新增或调整 `useRequest`、`request`、`tableTransfer` 调用。

## 必读内容

1. 项目根目录的 `AGENTS.md`。
2. `docs/API_RULES.md` 或项目中描述接口规范的文档。
3. 涉及权限时同时读取 `docs/AUTH_RBAC.md`。

## 工作流程

1. 判断接口是已接入 Swagger 还是临时手写。
2. 已接入时优先使用 `src/services/auto`；未接入时放到 `src/services/manual`。
3. 如果需要执行生成脚本，先说明可能覆盖生成文件。
4. 页面列表接口使用项目已有 `tableTransfer(apiFunction)` 模式。
5. 导出接口按项目约定使用 POST data 和 `responseType: 'blob'`。
6. API 失败时提供用户可理解提示，必要时重新抛出给调用方。
7. 涉及按钮或接口鉴权时，同步检查 `operateConfig.resourceStrings`。

## 完成检查

1. TypeScript 类型是否和接口入参、出参一致。
2. 失败路径是否处理。
3. 导出、下载、权限资源字符串是否符合项目文档。
