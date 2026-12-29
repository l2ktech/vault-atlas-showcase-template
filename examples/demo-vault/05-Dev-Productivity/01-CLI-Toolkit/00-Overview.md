---
id: dev-cli-toolkit
title: CLI Toolkit
status: evergreen
priority: P1
updated: 2026-04-09
next_action: 为 scan-vault 命令新增 --watch 监听自动重编开关
map_intro: 面向开发者的统一命令行脚手架，覆盖笔记扫描、校验与本地预览
map_usage: 执行 npm run scan -- --vault ./my-vault 编译自定义笔记库快照
map_island: ops-harbor
map_shape: terminal
map_skill_group: 工具与流水线
map_skill_name: CLI工具箱
map_skill_lit: true
map_links:
  - 05-Dev-Productivity/02-CI-Automation
  - 05-Dev-Productivity/03-Local-Sandbox
  - 04-Knowledge-Ops/03-Static-Docs
map_flows:
  - "-> 04-Knowledge-Ops/03-Static-Docs | 编译后的 bundle.json"
  - "-> 05-Dev-Productivity/02-CI-Automation | 统一检查脚本入口"
tags: [cli, tooling, dx, scanner]
---

# CLI Toolkit · 工程效率命令行套件

把日常高频操作封装为零外部运行依赖的轻量脚本：一键扫描 Obsidian 库、校验零泄密红线、生成静态演示包并启动本地预览。

## 联动关系

- 直接复用在 [[05-Dev-Productivity/02-CI-Automation/00-Overview|CI Automation]] 的全部质量检查步骤中
- 与 [[05-Dev-Productivity/03-Local-Sandbox/00-Overview|Local Sandbox]] 协同完成隔离环境一键拉起

## 待办事项

- [x] 支持 `--vault` / `--islands` / `--out` 命令行参数自定义
- [ ] 为 scan-vault 命令新增 --watch 监听自动重编开关 #P1
