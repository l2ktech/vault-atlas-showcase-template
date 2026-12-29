---
id: be-event-queue
title: Event Queue
status: active
priority: P1
updated: 2026-04-10
next_action: 增加死信队列按主题重放与积压水位告警阈值
map_intro: 可靠异步事件总线与消费者组管理，支撑解耦任务削峰填谷
map_usage: 使用 queue-cli inspect --topic digest.jobs 查看消费积压与重试计数
map_island: service-mesh
map_shape: station
map_skill_group: 接入与通信
map_skill_name: 事件队列
map_skill_lit: true
map_links:
  - 03-Backend-Services/01-API-Gateway
  - 03-Backend-Services/03-Observability
  - 04-Knowledge-Ops/02-Auto-Digest
map_flows:
  - "<- 03-Backend-Services/01-API-Gateway | 写事件与任务投递"
  - "-> 04-Knowledge-Ops/02-Auto-Digest | 文档摘要触发事件"
  - "-> 03-Backend-Services/03-Observability | 队列堆积与重试指标"
tags: [backend, queue, async, events]
---

# Event Queue · 异步事件队列

为耗时后台作业提供可靠的消息缓冲、指数退避重试与死信隔离，确保前端请求与后端重计算充分解耦。

## 上下游关系

- 接收来自 [[03-Backend-Services/01-API-Gateway/00-Overview|API Gateway]] 与 [[01-AI-Engineering/03-Agent-Workflow/00-Overview|Agent Workflow]] 的事件
- 驱动 [[04-Knowledge-Ops/02-Auto-Digest/00-Overview|Auto Digest]] 执行离线文档摘要任务
- 消费积压指标同步到 [[03-Backend-Services/03-Observability/00-Overview|Observability]]

## 待办事项

- [ ] 增加死信队列按主题重放与积压水位告警阈值 #P1
- [x] 实现幂等消费去重键与优雅停机排空
