---
id: ai-rag-pipeline
title: RAG Pipeline
status: active
priority: P0
updated: 2026-04-11
next_action: 优化混合检索重排延迟并压低长文档切块重叠率
map_intro: 面向 Markdown 知识库的混合召回、切块索引与引用溯源管道
map_usage: 执行 rag-cli ingest --vault ./examples/demo-vault 构建增量索引
map_island: ai-foundry
map_shape: compute
map_skill_group: 提示与检索
map_skill_name: RAG管道
map_skill_lit: true
map_links:
  - 03-Backend-Services/04-Cache-Layer
  - 04-Knowledge-Ops/01-Obsidian-Templates
map_flows:
  - "<- 04-Knowledge-Ops/01-Obsidian-Templates | 结构化文档语料"
  - "-> 01-AI-Engineering/03-Agent-Workflow | Top-K 上下文与出处锚点"
  - "-> 03-Backend-Services/03-Observability | 召回命中率与耗时指标"
tags: [ai, rag, search, vector]
---

# RAG Pipeline · 混合语义检索管道

面向结构化 Markdown 文档库的检索增强管道，结合标题层级切块、BM25 稀疏召回与向量稠密召回，输出附带精确行号与来源路径的证据片段。

## 架构要点

1. 接入 [[04-Knowledge-Ops/01-Obsidian-Templates/00-Overview|Obsidian Templates]] 定义的 Frontmatter 元信息过滤
2. 热点查询结果写入 [[03-Backend-Services/04-Cache-Layer/00-Overview|Cache Layer]]，平均延迟下降 62%
3. 每次召回的延迟与相关性指标上报 [[03-Backend-Services/03-Observability/00-Overview|Observability]]

## 关键入口

- 检索调试台：[RAG Playground](https://rag.atlas-demo.example/playground)

## 待办事项

- [ ] 优化混合检索重排延迟并压低长文档切块重叠率 #P0
- [ ] 补齐表格与代码块保留边界测试 #P1
- [x] 上线文档内容哈希增量更新机制
