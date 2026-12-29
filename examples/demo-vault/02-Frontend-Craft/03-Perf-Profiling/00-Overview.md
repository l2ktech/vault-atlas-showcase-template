---
id: fe-perf-profiling
title: Perf Profiling
status: active
priority: P2
updated: 2026-04-08
next_action: 补充低端集成显卡 WebGL 阴影贴图分辨率自适应策略
map_intro: 前端渲染帧率、首屏包体与 SVG/WebGL 内存占用基准分析
map_usage: 启动 vite build 后运行包体分析与 headless FPS 采样脚本
map_island: studio-deck
map_shape: stack
map_skill_group: 图形与性能
map_skill_name: 性能剖析
map_skill_lit: false
map_links:
  - 02-Frontend-Craft/02-ThreeJS-Canvas
  - 05-Dev-Productivity/02-CI-Automation
map_flows:
  - "<- 02-Frontend-Craft/02-ThreeJS-Canvas | 渲染帧率与显存采样"
  - "-> 05-Dev-Productivity/02-CI-Automation | 包体与 FPS 预算阈值"
tags: [frontend, performance, webgl, profiling]
---

# Perf Profiling · 渲染性能剖析

聚焦 WebGL 3D 场景与大尺度 SVG 星穹图谱的交互帧率监控，对主线程长任务、ResizeObserver 抖动与纹理资源回收实施自动化检查。

## 联动项目

- 持续验证 [[02-Frontend-Craft/02-ThreeJS-Canvas/00-Overview|ThreeJS Canvas]] 卸载后的 GPU 资源完整 `dispose()`
- 将产物 Chunk 体积预算接入 [[05-Dev-Productivity/02-CI-Automation/00-Overview|CI Automation]]

## 待办事项

- [ ] 补充低端集成显卡 WebGL 阴影贴图分辨率自适应策略 #P2
- [x] 验证 React 懒加载拆分 Three.js 独立 Chunk
