---
id: be-observability
title: Observability
status: active
priority: P0
updated: 2026-04-12
next_action: 校准跨服务链路采样率并演练 P0 告警降噪合并规则
map_intro: 统一 Metrics、Logs、Traces 可观测性中枢与告警分诊面板
map_usage: 打开仪表盘按 service 与 trace_id 定位端到端延迟瓶颈
map_island: service-mesh
map_shape: radar
map_skill_group: 观测与缓存
map_skill_name: 可观测性
map_skill_lit: true
map_links:
  - 03-Backend-Services/01-API-Gateway
  - 03-Backend-Services/02-Event-Queue
  - 01-AI-Engineering/02-RAG-Pipeline
map_flows:
  - "<- 03-Backend-Services/01-API-Gateway | 入口吞吐与错误率"
  - "<- 03-Backend-Services/02-Event-Queue | 积压深度与重试率"
  - "<- 01-AI-Engineering/02-RAG-Pipeline | 向量检索延迟分布"
tags: [backend, observability, metrics, tracing, alerts]
---

# Observability · 全链路可观测中枢

聚合全集群核心服务的延迟分位、错误预算消耗与分布式追踪链路，为异常定位提供统一时间轴视图。

## 观测覆盖

- 实时接入 [[03-Backend-Services/01-API-Gateway/00-Overview|API Gateway]]、[[03-Backend-Services/02-Event-Queue/00-Overview|Event Queue]]、[[03-Backend-Services/04-Cache-Layer/00-Overview|Cache Layer]] 与 [[01-AI-Engineering/02-RAG-Pipeline/00-Overview|RAG Pipeline]]

## 示例入口

- 监控仪表盘：[Telemetry Console](https://telemetry.atlas-demo.example)

## 待办事项

- [ ] 校准跨服务链路采样率并演练 P0 告警降噪合并规则 #P0
- [ ] 补齐错误预算燃尽率周报自动导出 #P1
- [x] 完成 OpenTelemetry 上下文跨队列透传
