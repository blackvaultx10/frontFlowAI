# Verify Browser

## 目标

把代码实现验证到页面可运行、无明显控制台错误，并能和需求图对比。

## 验证步骤

1. 运行项目已有类型检查或 lint 命令。
2. 使用 `workflow_state.browserUrl` 作为调试地址。
3. 调用 `debugger_page` 打开页面。
4. 收集 console error 和 page error。
5. 保存页面截图，并把截图路径写入 `workflow_state`。
6. 如果需求功能块存在图片，则进行视觉对比。
7. 有错误时回到 code 阶段修复。

## 当前项目提示

浏览器上下文可能已经打开，例如 `http://localhost:8000/customer`，应优先复用当前 URL。
