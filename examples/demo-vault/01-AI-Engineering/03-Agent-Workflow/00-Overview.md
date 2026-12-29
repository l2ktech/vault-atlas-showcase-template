---
id: ai-agent-workflow
title: Agent Workflow
status: active
priority: P0
updated: 2026-04-12
next_action: 落地多阶段工具调用超时熔断与幂等重试护栏
map_intro: 状态机驱动的多阶段智能体编排引擎，支持人机确认与回放审计
map_usage: 在配置文件声明 DAG 节点后运行 workflow run --dry-run 预览轨迹
map_island: ai-foundry
map_shape: spire
map_skill_group: 编排与评测
map_skill_name: Agent编排
map_skill_lit: true
map_links:
  - 01-AI-Engineering/01-Prompt-Lab
  - 01-AI-Engineering/02-RAG-Pipeline
  - 03-Backend-Services/02-Event-Queue
map_flows:
  - "<- 01-AI-Engineering/01-Prompt-Lab | 角色提示词模板"
  - "<- 01-AI-Engineering/02-RAG-Pipeline | 检索证据片段"
  - "-> 03-Backend-Services/02-Event-Queue | 异步任务事件"
  - "-> 04-Knowledge-Ops/02-Auto-Digest | 执行轨迹摘要"
tags: [ai, agent, workflow, orchestration]
---

# Agent Workflow · 多阶段智能体编排

以确定性状态机为核心的轻量任务编排框架，将「规划 → 检索 → 工具调用 → 校验 → 汇报」拆分为独立可回放阶段，降低长链路幻觉风险。

## 上下游联动

- 读取 [[01-AI-Engineering/01-Prompt-Lab/00-Overview|Prompt Lab]] 的版本化系统提示
- 调用 [[01-AI-Engineering/02-RAG-Pipeline/00-Overview|RAG Pipeline]] 获取上下文证据
- 长耗时任务通过 [[03-Backend-Services/02-Event-Queue/00-Overview|Event Queue]] 异步派发并在 [[05-Dev-Productivity/03-Local-Sandbox/00-Overview|Local Sandbox]] 中安全执行

## 待办事项

- [ ] 落地多阶段工具调用超时熔断与幂等重试护栏 #P0
- [ ] 增加并发扇出任务的成本预算上限告警 #P1
- [x] 完成轨迹 JSONL 离线回放查看器
