---
id: be-api-gateway
title: API Gateway
status: evergreen
priority: P0
updated: 2026-04-11
next_action: 上线按路由维度的细粒度令牌桶限流策略
map_intro: 统一入口反向代理、鉴权中间件与多版本 API 路由分发层
map_usage: 在 routes.yaml 声明上游路径前缀并执行 gateway validate 校验
map_island: core-hub
map_shape: arch
map_skill_group: 接入与通信
map_skill_name: API网关
map_skill_lit: true
map_links:
  - 03-Backend-Services/02-Event-Queue
  - 03-Backend-Services/03-Observability
  - 03-Backend-Services/04-Cache-Layer
map_flows:
  - "-> 03-Backend-Services/02-Event-Queue | 异步业务指令"
  - "-> 03-Backend-Services/03-Observability | 访问日志与 TraceID"
  - "-> 03-Backend-Services/04-Cache-Layer | 边缘响应缓存"
tags: [backend, gateway, api, routing]
---

# API Gateway · 统一服务入口网关

作为整个平台的统一北向入口，负责路径重写、JWT 签名校验、CORS 策略控制与全链路 TraceID 注入，并部署于核心中枢岛 `core-hub`。

## 协作关系

- 读写热点元数据经由 [[03-Backend-Services/04-Cache-Layer/00-Overview|Cache Layer]] 加速
- 将写操作异步投递到 [[03-Backend-Services/02-Event-Queue/00-Overview|Event Queue]]
- 所有请求延迟与状态码实时上报 [[03-Backend-Services/03-Observability/00-Overview|Observability]]

## 示例入口

- 健康检查端点：[Gateway Health](https://gateway.atlas-demo.example/health)

## 待办事项

- [x] 完成零停机热加载路由配置校验
- [ ] 上线按路由维度的细粒度令牌桶限流策略 #P1
