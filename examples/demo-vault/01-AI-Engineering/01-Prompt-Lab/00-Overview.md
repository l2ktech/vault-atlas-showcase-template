---
id: ai-prompt-lab
title: Prompt Lab
status: active
priority: P1
updated: 2026-04-10
next_action: 补充结构化 JSON 输出模式回归用例
map_intro: 结构化提示词版本库、变量模板与多模型对比沙盒
map_usage: 运行 prompt-lab diff 比较两版系统提示词的召回与格式稳定率
map_island: ai-foundry
map_shape: lab
map_skill_group: 提示与检索
map_skill_name: PromptLab
map_skill_lit: true
map_links:
  - 01-AI-Engineering/02-RAG-Pipeline
  - 01-AI-Engineering/04-Eval-Bench
map_flows:
  - "-> 01-AI-Engineering/03-Agent-Workflow | 模板规范与系统提示"
  - "-> 01-AI-Engineering/04-Eval-Bench | 提示词版本快照"
tags: [ai, prompt, template, evaluation]
---

# Prompt Lab · 结构化提示词工坊

集中管理面向代码生成、文档摘要与工具调用的系统提示词模板，所有模板均采用版本锁定与确定性快照对比，避免隐式漂移。

## 核心能力

- 支持 YAML 变量插槽与 JSON Schema 严格输出校验
- 对接 [[01-AI-Engineering/04-Eval-Bench/00-Overview|Eval Bench]] 执行自动化回归打分
- 为 [[01-AI-Engineering/03-Agent-Workflow/00-Overview|Agent Workflow]] 与 [[04-Knowledge-Ops/02-Auto-Digest/00-Overview|Auto Digest]] 提供版本化提示词包

## 示例入口

- 本地文档预览：[Prompt Lab Docs](https://prompt-lab.atlas-demo.example/docs)

## 待办事项

- [x] 完成 v2 提示词模板 Schema 校验器
- [ ] 补充结构化 JSON 输出模式回归用例 #P1
- [ ] 整理多语言摘要压缩对比基线 #P2
