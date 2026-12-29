---
id: fe-design-system
title: Design System
status: evergreen
priority: P1
updated: 2026-04-09
next_action: 补充高对比度无障碍焦点环规范与暗金主题色板文档
map_intro: 语义暗黑配色令牌、可访问组件原语与跨视图一致设计语言
map_usage: 引入 themeTokens.ts 并在根节点声明 data-atlas-theme 切换皮肤
map_island: studio-deck
map_shape: atrium
map_skill_group: 界面与规范
map_skill_name: 设计体系
map_skill_lit: true
map_links:
  - 02-Frontend-Craft/02-ThreeJS-Canvas
  - 04-Knowledge-Ops/03-Static-Docs
map_flows:
  - "-> 02-Frontend-Craft/02-ThreeJS-Canvas | 语义色板与 HUD 规范"
  - "-> 04-Knowledge-Ops/03-Static-Docs | 统一暗黑排版令牌"
tags: [frontend, design-system, tokens, css]
---

# Design System · 语义暗黑设计体系

为 3D 城市、星穹技能树与静态文档站提供一致的暗黑视觉基底、字体阶梯、对比度约束与容器查询响应式组件规范。

## 应用范围

- 驱动 [[02-Frontend-Craft/02-ThreeJS-Canvas/00-Overview|ThreeJS Canvas]] 的悬浮控件与状态灯色标
- 与 [[04-Knowledge-Ops/03-Static-Docs/00-Overview|Static Docs]] 共享暗黑主题变量与 Callout 配色

## 示例入口

- 组件 Storybook：[Design Tokens](https://design.atlas-demo.example)

## 待办事项

- [x] 完成 6 套核心语义色板与容器查询断点
- [ ] 补充高对比度无障碍焦点环规范与暗金主题色板文档 #P1
