---
name: zhcx-permission-review
description: 当用户修改智汇创想项目菜单、路由、operateConfig、按钮权限或接口资源字符串时使用。
---

# 智汇创想权限审查技能

## 适用场景

1. 新增页面路由或菜单。
2. 新增、修改按钮权限。
3. 修改 `operateConfig`。
4. 修改接口资源字符串。
5. 检查页面按钮是否缺少权限控制。

## 必读内容

1. 项目根目录的 `AGENTS.md`。
2. `docs/AUTH_RBAC.md`。
3. `docs/ACCEPTANCE_CRITERIA.md`。

## 检查清单

1. 路由 `path` 和 `access` 是否对应。
2. 非菜单页面是否继承正确父页面权限。
3. `operateConfig` 是否放在正确模块文件。
4. `CURRENT_SUB_SYSTEM_CODE.xxx_SUB` 是否使用当前项目已有子系统编码。
5. `menuCode`、`pathCode` 是否和页面权限一致。
6. `resourceStrings` 是否匹配真实接口方法和路径。
7. 查询快捷保存是否使用当前页面 `operateConfig.query`。
8. 按钮、行操作、下拉菜单、标签页是否绑定对应操作权限。
9. 导出、新增、编辑、删除、审核、提交、日志等操作是否覆盖。
10. 删除、撤销、审核驳回等破坏性操作是否先 `confirm`。

## 输出要求

先报告缺失或不匹配的权限点，再给出建议配置形状。没有问题时说明检查范围和对后端资源字符串的假设。
