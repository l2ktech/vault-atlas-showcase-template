---
id: dev-ci-automation
title: CI Automation
status: active
priority: P0
updated: 2026-04-12
next_action: 接入无头浏览器首屏渲染冒烟测试与控制台零报错门禁
map_intro: 自动化类型检查、构建验证、零泄密扫描与静态预览流水线
map_usage: 在提交前运行 npm run check:leak && npm run build 完成本地门禁自检
map_island: ops-harbor
map_shape: foundry
map_skill_group: 工具与流水线
map_skill_name: CI自动化
map_skill_lit: true
map_links:
  - 05-Dev-Productivity/01-CLI-Toolkit
  - 01-AI-Engineering/04-Eval-Bench
  - 02-Frontend-Craft/03-Perf-Profiling
map_flows:
  - "<- 01-AI-Engineering/04-Eval-Bench | 离线评测报告"
  - "<- 02-Frontend-Craft/03-Perf-Profiling | 产物性能指标"
  - "<- 04-Knowledge-Ops/03-Static-Docs | 静态页面产物"
tags: [ci, automation, security, quality]
---

# CI Automation · 质量门禁与自动化流水线

在每次提交和发布前自动执行 TypeScript 严格校验、Vault 扫描一致性核验、零敏感信息泄露扫描以及静态产物构建验证。

## 门禁清单

1. 调用 [[05-Dev-Productivity/01-CLI-Toolkit/00-Overview|CLI Toolkit]] 的 `check_zero_leak.py` 拦截私网地址、宿主机路径与高熵凭据
2. 消费 [[01-AI-Engineering/04-Eval-Bench/00-Overview|Eval Bench]] 与 [[02-Frontend-Craft/03-Perf-Profiling/00-Overview|Perf Profiling]] 指标阈值
3. 在 [[05-Dev-Productivity/03-Local-Sandbox/00-Overview|Local Sandbox]] 中复现冷启动全流程

## 待办事项

- [ ] 接入无头浏览器首屏渲染冒烟测试与控制台零报错门禁 #P0
- [x] 完成零泄密正则扫描脚本并集成到 npm scripts
