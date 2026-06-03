---
paths:
  - "**/src/services/**/*.ts"
  - "**/swagger.generate.js"
  - "**/swagger.config.js"
triggers:
  - "接口"
  - "API"
  - "service"
  - "services"
  - "导出接口"
  - "下载"
  - "Swagger"
  - "mock"
  - "tableTransfer"
---

# 智汇创想接口规则

当项目存在 `src/services/auto`、`src/services/manual`、`pnpm gene` 或 Swagger 生成结构时应用。

1. 后端接口已接入 Swagger 时，优先使用 `src/services/auto` 生成结果，不要重复手写。
2. 后端暂未接入时，临时接口放在 `src/services/manual/`；后端上线后再替换为 `auto` 引用。
3. 接口生成按项目脚本执行，例如 `pnpm gene`；执行前要提示可能覆盖生成文件。
4. 业务请求优先使用项目封装的 `useRequest`、`request` 或已有 API 工具。
5. 导出接口通常需要 POST data，并设置 `responseType: 'blob'`。
6. API 失败要给用户可理解的错误提示，必要时重新抛出错误让调用方处理。
7. 权限资源字符串要和真实接口方法、路径一致，不能凭空编造。
