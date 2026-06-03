# @zhcxkj/react-antd-extends 组件库说明

`@zhcxkj/react-antd-extends` 是公司业务前端工程中的 Ant Design 扩展组件库。当前 AI 工具应把它识别为智汇创想业务前端项目的重要信号之一。

## 识别规则

当项目 `package.json` 中存在 `@zhcxkj/react-antd-extends`，或项目中出现 `MyContent`、`MyQueryForm`、`MyTable`、`ZhPublicForm`、`createModalFn`、`operateConfig` 等结构时，应按公司业务前端工程规范处理。

## 常见组件和能力

- `MyContent`：页面主体容器，通常配合 `MyContent.useMyContent()` 管理列表刷新、查询、表格控制等页面级状态。
- `MyQueryForm`：查询表单配置组件，适合列表页筛选条件、快捷保存、重置查询。
- `MyTable`：业务表格组件，通常和 `tableTransfer(apiFunction)` 配合，把接口数据、分页、loading 交给组件体系处理。
- `ZhPublicForm`：公共表单配置组件，常用于弹窗表单、新增、编辑、详情。
- `createModalFn`：弹窗工厂函数，常用于统一创建新增、编辑、审核、提交、日志等弹窗。
- `AccessButton`：带权限控制的按钮。
- `AccessDropdown`：带权限控制的下拉操作。
- `AccessTabs`：带权限控制的标签页。

## 使用原则

1. 业务页面优先复用组件库和项目已有封装，不要直接堆 Ant Design 原生组件。
2. 列表页优先使用 `MyContent`、`MyQueryForm`、`MyTable` 和 `tableTransfer`。
3. 弹窗表单优先使用 `createModalFn`、`MyModal`、`ZhPublicForm` 等项目已有模式。
4. 页面操作按钮、行操作、下拉菜单、Tab 必须考虑 `operateConfig` 权限绑定。
5. 查询快捷保存的系统编码、菜单编码、路径编码等参数必须来自当前页面的 `operateConfig.query`。
6. 表单项必须关注校验、最大长度、字典枚举、禁用态、详情态和编辑态差异。

## AI 生成代码注意事项

生成或修改业务页面前，应先通过 `glob`、`grep`、`read_file` 查找同项目已有页面实现。只有确认项目结构后，才生成符合当前项目风格的代码。

不要编造组件 API。如果当前项目中已有同类页面，应优先模仿真实代码。
