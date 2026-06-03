# 接口说明：services、Swagger、导出下载

本文档用于 RAG 知识库，帮助 AI 处理公司业务前端接口开发。

## 常见目录

```text
src/services/auto/
src/services/manual/
swagger.config.js
swagger.generate.js
```

实际目录以当前项目为准。

## 接口来源优先级

1. 如果后端已接入 Swagger，优先使用 `src/services/auto` 生成接口。
2. 不要重复手写已经生成的接口。
3. 如果后端暂未接入或特殊接口未生成，可放到 `src/services/manual/`。
4. 临时 manual 接口应标注后续由 auto 接口替换。

## 生成接口

项目中可能存在接口生成命令，例如：

```text
pnpm gene
npm run gene
```

执行接口生成前必须提示风险：生成命令可能覆盖 auto 目录下已有文件。

## 列表接口

列表接口通常配合 `MyTable` 和 `tableTransfer(apiFunction)` 使用。

要求：

- 明确请求参数类型
- 明确返回数据结构
- 分页字段交给项目已有适配层处理
- 不在页面重复维护 loading、分页、列表数据，除非项目模式要求

## 导出和下载

导出接口通常需要：

```ts
responseType: 'blob'
```

导出成功提示优先使用项目已有 `exportSuccess()` 或统一工具。

下载文件名、文件类型和错误处理应按项目已有工具处理，不要直接写死。

## 错误处理

1. API 失败要给用户可理解提示。
2. 必要时重新抛出错误给调用方处理。
3. 不吞掉关键异常。
4. 权限相关错误要检查接口资源权限和按钮权限是否一致。

## AI 处理接口任务时必须做的事

1. 先搜索 `src/services` 中是否已有接口。
2. 再查看页面同类接口调用方式。
3. 确认是否需要 `tableTransfer`、导出 blob、manual 临时接口。
4. 不编造后端路径、方法和字段。
