---
paths:
  - "**/config/routes/modules/**/*.ts"
  - "**/src/utils/base/operateConfig/modules/**/*.ts"
  - "**/src/pages/**/*.tsx"
triggers:
  - "权限"
  - "菜单"
  - "按钮权限"
  - "operateConfig"
  - "AccessButton"
  - "AccessDropdown"
  - "AccessTabs"
  - "resourceStrings"
  - "路由"
  - "导出按钮"
  - "新增按钮"
  - "删除按钮"
  - "审核按钮"
---

# 智汇创想菜单权限规则

当项目使用 `operateConfig`、`setMenuOperate`、`CURRENT_SUB_SYSTEM_CODE`、路由 `access` 等权限结构时应用。

1. 权限要同时关注菜单访问、页面访问、按钮操作和接口资源，不能只给按钮加权限。
2. 路由配置通常位于 `config/routes/modules/`；嵌套路由 path 按项目约定以 `/` 开头。
3. 路由 `access` 通常要和页面权限 path 保持一致；非菜单页面应继承正确父页面权限。
4. 操作权限配置位于 `src/utils/base/operateConfig/modules/`，通过 `setMenuOperate(CURRENT_SUB_SYSTEM_CODE.xxx_SUB, menuCode, () => ({ ... }))` 建模。
5. `menuCode`、`pathCode`、`resourceStrings` 必须和真实菜单、页面、接口方法路径匹配，不要猜。
6. 页面按钮、行操作、下拉菜单、标签页等权限入口都要绑定对应 `operateConfig`。
7. 查询快捷保存的 `subSystemCode` 和 `menuCode/pathCode` 必须来自当前页面 `operateConfig.query`。
8. 导出、新增、编辑、删除、审核、提交、日志等操作都要检查是否需要独立操作码。
9. 删除、撤销、审核驳回等破坏性操作必须先调用项目已有 `confirm`。
