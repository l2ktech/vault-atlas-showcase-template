---
id: ko-static-docs
title: Static Docs
status: evergreen
priority: P1
updated: 2026-04-12
next_action: 补充静态构建产物零外链断链自检步骤
map_intro: 脱敏静态知识站点与交互式 Vault Atlas 图谱打包发布体系
map_usage: 执行 npm run scan && npm run build 输出纯静态单页预览站点
map_island: archive-isle
map_shape: round
map_skill_group: 发布与展示
map_skill_name: 静态文档
map_skill_lit: true
map_links:
  - 04-Knowledge-Ops/01-Obsidian-Templates
  - 02-Frontend-Craft/01-Design-System
  - 05-Dev-Productivity/02-CI-Automation
map_flows:
  - "<- 04-Knowledge-Ops/01-Obsidian-Templates | 规范源文档"
  - "<- 04-Knowledge-Ops/02-Auto-Digest | 增量摘要数据"
  - "-> 05-Dev-Productivity/02-CI-Automation | 静态发布包"
tags: [docs, static-site, publish, atlas]
---

# Static Docs · 静态知识发布门户

将规范化的 Markdown 笔记库编译为可零依赖部署的纯静态文档站与 Vault Atlas 交互式可视化大地图，天然隔离敏感凭据与内部地址。

## 联动关系

- 视觉令牌源自 [[02-Frontend-Craft/01-Design-System/00-Overview|Design System]]
- 通过 [[05-Dev-Productivity/02-CI-Automation/00-Overview|CI Automation]] 校验零泄密门禁后自动构建发布

## 示例入口

- 在线静态文档：[Atlas Docs](https://docs.atlas-demo.example)

## 待办事项

- [x] 完成 Vite 单页构建与静态 `demo-bundle.json` 内联加载
- [ ] 补充静态构建产物零外链断链自检步骤 #P1
