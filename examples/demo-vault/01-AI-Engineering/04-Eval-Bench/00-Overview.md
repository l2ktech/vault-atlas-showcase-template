---
id: ai-eval-bench
title: Eval Bench
status: dry_run
priority: P1
updated: 2026-04-06
next_action: 冻结 60 条黄金回归样本并接入 CI 门禁
map_intro: 自动化离线评测基准，覆盖准确率、格式合规率与延迟分布
map_usage: 执行 eval-bench run --suite golden 生成 Markdown 对比报告
map_island: ai-foundry
map_shape: radar
map_skill_group: 编排与评测
map_skill_name: Eval评测
map_skill_lit: false
map_links:
  - 01-AI-Engineering/01-Prompt-Lab
  - 05-Dev-Productivity/02-CI-Automation
map_flows:
  - "<- 01-AI-Engineering/01-Prompt-Lab | 候选提示词版本"
  - "-> 05-Dev-Productivity/02-CI-Automation | 回归评分门禁"
tags: [ai, eval, benchmark, quality]
---

# Eval Bench · 离线质量评测基准

面向提示词改版与检索管道调整的离线回归套件，对输出结构、事实引用准确性与 P95 延迟进行自动化量化打分。

## 协同关系

- 消费 [[01-AI-Engineering/01-Prompt-Lab/00-Overview|Prompt Lab]] 与 [[01-AI-Engineering/02-RAG-Pipeline/00-Overview|RAG Pipeline]] 的输出样本
- 评测门禁即将接入 [[05-Dev-Productivity/02-CI-Automation/00-Overview|CI Automation]] 流水线

> [!warning] 当前处于试运行阶段 #P1
> 黄金评测集仍在扩充中，暂以非阻塞报告形式随 PR 输出。

## 待办事项

- [ ] 冻结 60 条黄金回归样本并接入 CI 门禁 #P1
- [ ] 支持按失败归因自动聚类并输出 Markdown 摘要 #P2
