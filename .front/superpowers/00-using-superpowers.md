# Using Superpowers

当前项目使用 Claude Superpowers 风格的阶段化开发纪律。它不是单独的工具，而是调度 rules、skills、RAG、memory、function tools 和浏览器验证的工作流约束。

## 阶段

1. clarify：澄清需求，解析需求 Markdown，定位目标功能块和图片。
2. design：结合项目结构、RAG、rules、skills 和相似代码设计实现方案。
3. plan：输出文件级实施计划、风险和验收标准，写入前需要用户确认。
4. code：严格按计划修改代码，不做无关重构。
5. verify：运行类型检查/项目检查，使用浏览器 URL 调试，截图并对比需求图。
6. review：总结变更、残留风险，并把稳定项目事实写入记忆。

## 调度规则

- 用户给出 `@需求.md` 时，优先调用 `requirement_parse`。
- 用户给出当前浏览器 URL 或上下文中存在浏览器 URL 时，写入 `workflow_state.browserUrl`。
- 智汇创想业务前端项目优先使用 `zhcx-page-implement`、`zhcx-api-service`、`zhcx-permission-review`。
- 不跳过 design/plan 直接写代码，除非用户明确要求小修。
- verify 阶段发现错误时回到 code 阶段修复，再重新验证。
