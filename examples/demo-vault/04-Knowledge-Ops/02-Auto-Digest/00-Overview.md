---
id: ko-auto-digest
title: Auto Digest
status: active
priority: P1
updated: 2026-04-11
next_action: 为长文档增量摘要接入内容哈希跳过策略降低重复开销
map_intro: 基于内容哈希的增量笔记摘要、待办提炼与周报归档流水线
map_usage: 运行 node scripts/scan-vault.mjs 编译增量知识快照与摘要清单
map_island: archive-isle
map_shape: villa
map_skill_group: 沉淀与索引
map_skill_name: 自动摘要
map_skill_lit: false
map_links:
  - 04-Knowledge-Ops/01-Obsidian-Templates
  - 04-Knowledge-Ops/03-Static-Docs
  - 01-AI-Engineering/01-Prompt-Lab
map_flows:
  - "<- 03-Backend-Services/02-Event-Queue | 笔记变更事件"
  - "<- 01-AI-Engineering/03-Agent-Workflow | 执行轨迹记录"
  - "-> 04-Knowledge-Ops/03-Static-Docs | 精炼摘要与周报产物"
tags: [knowledge, digest, summary, automation]
---

# Auto Digest · 增量知识摘要引擎

对近期变更的工程文档自动提取核心结论、关键配置变更与未完待办，通过降噪裁剪与内容 SHA-256 哈希缓存实现零重复处理。

## 协同关系

- 复用 [[01-AI-Engineering/01-Prompt-Lab/00-Overview|Prompt Lab]] 的结构化摘要提示词
- 订阅 [[03-Backend-Services/02-Event-Queue/00-Overview|Event Queue]] 的文件变更事件
- 生成的摘要索引汇入 [[04-Knowledge-Ops/03-Static-Docs/00-Overview|Static Docs]]

## 待办事项

- [ ] 为长文档增量摘要接入内容哈希跳过策略降低重复开销 #P1
- [ ] 支持按项目维度导出周度变更卡片 #P2
