# FrontFlowAI RAG 使用规范

## 目录约定

项目级知识库文档放在：

```text
.front/doc/
```

用户级通用知识库文档放在：

```text
~/.front/doc/
```

支持格式：

```text
.md
.txt
.docx
```

## 建库命令

添加或修改知识库文档后，执行：

```text
/rag:index
```

该命令会读取用户级和项目级文档，切片、生成 embedding，并写入 LanceDB。

## 搜索命令

可手动搜索：

```text
/rag:search 页面规范
/rag:search @zhcxkj/react-antd-extends
/rag:search 权限 operateConfig
```

## 自动检索

当前先不启用自动 RAG。后续补充 embedding key 并在配置中设置：

```json
{
  "ragEnabled": true,
  "embeddingApiKey": "你的 embedding key",
  "embeddingBaseURL": "https://dashscope.aliyuncs.com/compatible-mode/v1",
  "embeddingModel": "text-embedding-v4"
}
```

开启后，普通对话时系统会尝试用用户问题检索本地 RAG 知识库。检索到内容后，会作为“内部知识库检索结果”注入模型上下文。

## 注意事项

1. RAG 检索结果是参考资料，不代表绝对事实。
2. 如果资料和当前项目代码冲突，以当前项目真实代码为准。
3. 不要把密钥、token、cookie、内部账号密码放入 `.front/doc`。
4. 修改文档后需要重新执行 `/rag:index`。
