---
id: be-cache-layer
title: Cache Layer
status: evergreen
priority: P2
updated: 2026-04-07
next_action: 补充热点 Key 自动探测与单飞防击穿统计报表
map_intro: 多级内存与分布式缓存层，降低热点查询延迟并保护下游存储
map_usage: 按命名空间设置 TTL 与版本前缀，发布时通过键版本平滑失效
map_island: service-mesh
map_shape: warehouse
map_skill_group: 观测与缓存
map_skill_name: 缓存层
map_skill_lit: false
map_links:
  - 03-Backend-Services/01-API-Gateway
  - 01-AI-Engineering/02-RAG-Pipeline
map_flows:
  - "<- 03-Backend-Services/01-API-Gateway | 元数据读写缓存"
  - "<- 01-AI-Engineering/02-RAG-Pipeline | 检索结果短期缓存"
tags: [backend, cache, performance]
---

# Cache Layer · 多级分布式缓存

采用 L1 本地 LRU + L2 共享缓存的双层架构，为网关鉴权元数据与语义检索热点查询提供亚毫秒级读取加速。

## 上下游关系

- 服务 [[03-Backend-Services/01-API-Gateway/00-Overview|API Gateway]] 与 [[01-AI-Engineering/02-RAG-Pipeline/00-Overview|RAG Pipeline]]
- 命中率与淘汰速率上报 [[03-Backend-Services/03-Observability/00-Overview|Observability]]

## 待办事项

- [ ] 补充热点 Key 自动探测与单飞防击穿统计报表 #P2
- [x] 完成键前缀灰度失效与降级直通开关
