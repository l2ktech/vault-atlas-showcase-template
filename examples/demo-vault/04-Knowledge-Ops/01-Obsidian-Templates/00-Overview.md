---
id: ko-obsidian-templates
title: Obsidian Templates
status: evergreen
priority: P2
updated: 2026-04-08
next_action: 增加多语种双语 Frontmatter 字段速查样例
map_intro: 统一两层目录约定、YAML Frontmatter 模板与双轨任务标记规范
map_usage: 新建项目目录时复制 00-Overview.md 模板并填写 status/priority/map_flows
map_island: archive-isle
map_shape: library
map_skill_group: 沉淀与索引
map_skill_name: 笔记模板
map_skill_lit: true
map_links:
  - 04-Knowledge-Ops/02-Auto-Digest
  - 04-Knowledge-Ops/03-Static-Docs
  - 01-AI-Engineering/02-RAG-Pipeline
map_flows:
  - "-> 01-AI-Engineering/02-RAG-Pipeline | 规范化 Markdown 语料"
  - "-> 04-Knowledge-Ops/02-Auto-Digest | 模板元信息与标签约定"
  - "-> 04-Knowledge-Ops/03-Static-Docs | 导航排序与页面属性"
tags: [obsidian, templates, yaml, knowledge]
---

# Obsidian Templates · 知识库结构规范

定义两层目录结构（大类 → 项目）与标准 YAML Frontmatter 规范，让静态扫描器无需复杂配置即可稳定抽取简介、用法、依赖关系与任务优先级。

## 联动关系

- 向 [[01-AI-Engineering/02-RAG-Pipeline/00-Overview|RAG Pipeline]] 提供干净的章节与元数据边界
- 被 [[04-Knowledge-Ops/02-Auto-Digest/00-Overview|Auto Digest]] 与 [[04-Knowledge-Ops/03-Static-Docs/00-Overview|Static Docs]] 作为唯一结构契约

## 待办事项

- [x] 发布 `frontmatter-spec.md` 字段参考手册
- [ ] 增加多语种双语 Frontmatter 字段速查样例 #P2
