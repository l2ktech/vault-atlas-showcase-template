---
id: dev-local-sandbox
title: Local Sandbox
status: dry_run
priority: P2
updated: 2026-04-05
next_action: 补充跨平台冷启动环境变量模板与容器资源限额说明
map_intro: 可复现本地隔离开发沙箱，一键验证冷启动与端到端联调
map_usage: 复制 .env.example 后执行 sandbox up 启动无状态本地测试环境
map_island: ops-harbor
map_shape: warehouse
map_skill_group: 沙箱与复现
map_skill_name: 本地沙箱
map_skill_lit: false
map_links:
  - 05-Dev-Productivity/01-CLI-Toolkit
  - 05-Dev-Productivity/02-CI-Automation
  - 01-AI-Engineering/03-Agent-Workflow
map_flows:
  - "<- 01-AI-Engineering/03-Agent-Workflow | 工具隔离执行请求"
  - "<- 05-Dev-Productivity/01-CLI-Toolkit | 沙箱初始化命令"
tags: [sandbox, local-dev, reproducibility]
---

# Local Sandbox · 本地隔离沙箱

为智能体工具执行与冷启动构建提供隔离、可销毁的本地运行容器，防止实验脚本污染宿主环境。

## 联动关系

- 承接 [[01-AI-Engineering/03-Agent-Workflow/00-Overview|Agent Workflow]] 的隔离代码验证任务
- 由 [[05-Dev-Productivity/01-CLI-Toolkit/00-Overview|CLI Toolkit]] 统一编排启动与清理

> [!warning] 演练态说明 #P2
> 当前支持本地 Node + Docker 双模式试运行，待补充 Windows WSL 适配测试。

## 待办事项

- [ ] 补充跨平台冷启动环境变量模板与容器资源限额说明 #P2
- [x] 完成临时目录自动回收与只读挂载保护
