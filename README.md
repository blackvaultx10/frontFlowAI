# frontFlowAI

frontFlowAI 是一个面向前端开发工作流的 AI 终端助手。它在当前项目目录中运行，提供文件上下文、规则匹配、技能读取、长期记忆、本地 RAG、需求解析、工作流状态和浏览器调试辅助。

## 环境要求

- Node.js 18.20.5 或更高版本
- npm
- 可用的大模型接口密钥，例如 OpenAI 兼容接口或 Kimi Code 接口

## 安装与启动

```bash
npm install
npm start
```

也可以通过 bin 入口启动：

```bash
npm link
front
```

开发态入口会使用 `tsx src/app.ts`。执行 `npm run build` 后，bin 入口会优先运行 `dist/app.js`。

在业务项目中初始化 frontFlowAI 工作区：

```bash
front init
```

也可以进入交互后运行 `/init`。

## 常用脚本

```bash
npm start
npm run typecheck
npm run build
npm test
```

## 配置

复制 `.front/settings.example.json` 为 `.front/settings.json`，填入本机密钥：

```json
{
  "provider": "kimi-code-anthropic",
  "apiKey": "替换为你的接口密钥",
  "baseURL": "https://api.kimi.com/coding/",
  "model": "kimi-for-coding",
  "ragEnabled": false
}
```

也可以使用环境变量：

- `OPENAI_API_KEY`
- `OPENAI_BASE_URL`
- `OPENAI_MODEL`
- `KIMI_API_KEY`
- `KIMI_BASE_URL`
- `KIMI_MODEL`
- `EMBEDDING_API_KEY`
- `EMBEDDING_BASE_URL`
- `EMBEDDING_MODEL`

真实密钥只应保存在本机 `.front/settings.json` 或环境变量中，不要写入 README、示例文件或版本管理。

## 交互能力

- `/help`：查看可用命令。
- `/init`：初始化当前项目的 `.front` 工作区模板。
- `/config:show`：查看当前配置摘要，密钥会被脱敏。
- `/config:where`：查看配置查找路径和当前生效配置文件。
- `/clear`：清空当前对话历史。
- `/context`：把当前对话摘要附加到下一次 AI 请求。
- `/doctor`：检查运行环境、配置、依赖和构建产物。
- `/rag:index`：索引 `.front/doc` 和 `~/.front/doc` 知识库文档。
- `/rag:status`：查看 RAG 文档和索引状态。
- `/rag:list`：列出 RAG 可索引文档。
- `/rag:clear [current|user|all]`：清理 RAG 索引，默认清理当前项目索引。
- `/rag:search <关键词>`：搜索本地 RAG 知识库。
- `/memory:show`：查看项目级和用户级长期记忆。
- `/memory:template`：生成记忆总结提示词。
- `/memory:save-project <内容>`：保存项目级记忆。
- `/memory:save-user <内容>`：保存用户级记忆。
- `/workflow:state`：查看当前 Superpowers 工作流状态。
- `/workflow:url <地址>`：设置当前页面调试地址。
- `/workflow:debug [地址]`：用 Playwright 调试页面、收集 console 错误并截图。
- `/spec:parse <需求文档路径>`：解析前端需求 Markdown，并写入当前工作流状态。
- `/spec:plan <需求文档路径>`：基于需求文档生成实现计划和验证建议。
- `/spec:verify [页面地址]`：使用当前工作流页面地址或指定地址做浏览器验收。
- `/project:profile`：识别当前前端项目技术栈、关键目录和业务信号。
- `/git:diff`：查看当前 Git diff。
- `/git:summary`：汇总当前 Git 变更文件和 diff stat。
- `/git:commit-msg`：根据当前变更生成建议提交信息。
- `/git:review`：对当前 Git diff 做轻量风险检查。
- `/report:status`：生成当前项目、工作流和 Git 的简要状态报告。
- `/report:handoff`：生成面向评审或交接的前端交付报告。
- `/files:list`：列出当前工作区文件。
- `/files:search <关键词>`：按关键词搜索当前工作区文件。
- `/files:read <路径>`：读取工作区内的文本文件，敏感路径会被拦截。
- `/rules:list`：列出当前加载的规则文件。
- `/rules:show <关键词>`：查看匹配的规则内容。
- `/skills:list`：列出当前加载的项目级和用户级技能。
- `/history:show`：查看最近保存的对话历史摘要。
- `/exit` 或 `/quit`：退出。

输入 `@文件路径` 或 `@[文件路径]` 可以把文件内容附加到当前提问中。

## 自定义扩展

- `.front/commands/<namespace>/<name>.md`：自定义 `/namespace:name` 命令。
- `.front/rules/*.md`：按路径或触发词匹配规则。
- `.front/skills/<skill>/SKILL.md`：项目级技能。
- `.front/doc`：项目级 RAG 文档。
- `.front/memory/memory.md`：项目级长期记忆。

## Superpowers 工作流

涉及前端需求文档、页面开发或调试验收时，工具会按以下阶段推进：

1. `clarify`：解析需求 Markdown，识别目标功能块、正文和图片。
2. `design`：结合项目规则、技能、RAG、memory 和相似代码设计方案。
3. `plan`：输出文件级计划、风险和验收方式。
4. `code`：按确认后的计划修改代码。
5. `verify`：类型检查、浏览器调试、截图和视觉对比。
6. `review`：总结结果、残留风险，并沉淀长期记忆。

当前状态保存在 `.front/workflows/current.json`。

## 开发约定

- 用户可见文案优先中文。
- 修改 TypeScript 后运行 `npm run typecheck`。
- 行为变更优先补测试，运行 `npm test`。
- 发布或交付前运行 `npm run build`。
- 不读取或输出 `.front/settings.json`、`.env`、私钥、证书、token 等敏感文件。
