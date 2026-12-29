---
id: fe-threejs-canvas
title: ThreeJS Canvas
status: active
priority: P0
updated: 2026-04-12
next_action: 验证移动端触控双指缩放阻尼与 WebGL 丢失自动兜底
map_intro: GPU 实例化合批 3D 浮岛城市渲染器，含海洋 Shader 与四维交通流
map_usage: 传入 islands.config.json 与静态快照即可一键构建 3D 知识群岛
map_island: studio-deck
map_shape: tower
map_skill_group: 图形与性能
map_skill_name: 3D画布
map_skill_lit: true
map_links:
  - 02-Frontend-Craft/01-Design-System
  - 02-Frontend-Craft/03-Perf-Profiling
  - 03-Backend-Services/01-API-Gateway
map_flows:
  - "<- 02-Frontend-Craft/01-Design-System | 建筑灯效与 UI 色板"
  - "-> 02-Frontend-Craft/03-Perf-Profiling | DrawCall 与帧耗时样本"
tags: [frontend, threejs, webgl, visualization]
---

# ThreeJS Canvas · 3D 浮岛城市引擎

基于 Three.js 构建的配置驱动 3D 立体城市渲染引擎：全部建筑构件采用 `InstancedMesh` 合批渲染，搭配海洋水面自定义 Shader、屋顶防撞呼吸灯与海陆空铁四维交通流。

## 技术亮点

- 单场景合批提交，数千建筑构件控制在极低 DrawCall
- 严格遵循 [[02-Frontend-Craft/01-Design-System/00-Overview|Design System]] 的灯效语义
- 帧率与显存预算由 [[02-Frontend-Craft/03-Perf-Profiling/00-Overview|Perf Profiling]] 持续压测把关

## 示例入口

- 本地预览地址：[3D City Preview](http://localhost:4173/?mode=codecity)

## 待办事项

- [x] 完成四维交通（公路/高铁/海运/空运）动态实例动画
- [ ] 验证移动端触控双指缩放阻尼与 WebGL 丢失自动兜底 #P1
- [ ] 增加键盘方向键与快捷键漫游提示 #P2
