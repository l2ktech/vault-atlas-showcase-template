# Obsidian YAML Frontmatter 规范

`scripts/scan-vault.mjs` 会递归扫描指定笔记库下的两层目录结构（`<分区目录>/<项目目录>/*.md`），读取每个项目入口文档（优先 `00-*.md`、`README.md` 或 `INDEX.md`）的 YAML Frontmatter，并汇总同目录下其他 Markdown 文件中的任务清单、双向链接与外链。

---

## 1. 标准字段一览

```yaml
---
id: ai-agent-workflow
title: Agent 工作流编排
status: p0
priority: P0
updated: 2026-04-12
next_action: 补齐工具调用超时回退与并行节点断路器测试
map_intro: 声明式多步骤 Agent DAG 编排器，支持工具沙盒、状态检查点与失败重试。
map_usage: 编写 workflow.yaml 定义节点依赖，通过 CLI 本地试跑或接入任务队列执行。
map_island: ai-foundry
map_shape: citadel
map_links:
  - 01-AI-Engineering/01-Prompt-Lab
  - 01-AI-Engineering/02-RAG-Pipeline
map_flows:
  - "-> 01-AI-Engineering/04-Eval-Bench | 输出轨迹回放评测"
  - "<- 03-Backend-Services/01-API-Gateway | 接收统一鉴权请求"
  - "<-> 03-Backend-Services/02-Event-Queue | 异步任务分发与回调"
map_skill_group: 智能体编排
map_skill_name: Agent 编排引擎
map_skill_lit: true
tags:
  - ai
  - agent
  - workflow
---
```

### 字段详细定义

| 字段 | 类型 | 必填 | 默认行为 | 视觉与功能映射 |
| --- | --- | --- | --- | --- |
| `id` | `string` | 推荐 | 回退至目录路径 | 稳定节点键，用于技能点亮状态与跨视图引用 |
| `title` | `string` | 推荐 | 一级标题或目录名 | 项目主标题与 3D 建筑名牌 |
| `status` | `enum` | 推荐 | 按任务推断 | `p0` / `active` / `evergreen` / `dry_run` / `paused` |
| `priority` | `enum` | 可选 | 按未完成任务推断 | `P0` / `P1` / `P2` / `none` |
| `updated` | `YYYY-MM-DD` | 可选 | 扫描日期 | 详情面板更新时间 |
| `next_action` | `string` | 可选 | 首个未完成任务 | 详情面板高亮「下一步动作」卡片与关注清单摘要 |
| `map_intro` | `string` | 推荐 | 正文首段（60 字内） | 悬停提示、搜索结果摘要、建筑简介 |
| `map_usage` | `string` | 可选 | 默认入口文档提示 | 详情面板「快速用法」卡片 |
| `map_island` | `string` | 可选 | 按分区映射表分配 | 指定该建筑落位到 `islands.config.json` 中哪一座浮岛 `key` |
| `map_shape` | `string` | 可选 | 按建筑原型推断 | 16 种 3D 建筑造型之一（见 [customization.md](./customization.md)） |
| `map_links` | `string[]` | 可选 | 空数组 | 显式声明架构关联（支持相对路径、项目名或文件夹名） |
| `map_flows` | `string[]` | 可选 | 空数组 | 声明有向数据流，直接驱动 3D 城市航线与数据流视图 |
| `map_skill_group` | `string` | 可选 | 归入默认分组 | 星穹技能树内的二级分支名 |
| `map_skill_name` | `string` | 可选 | `shortTitle` | 星穹技能树节点星碑短名 |
| `map_skill_lit` | `boolean` | 可选 | `false` | 星穹技能树初始点亮状态（浏览器内也可实时切换） |
| `tags` | `string[]` | 可选 | 空数组 | 全局 `⌘K` 搜索索引与意图分类依据 |

---

## 2. `status` 状态语义映射

| Frontmatter 值 | 展示标签 | 3D 城市屋顶信标色 | 关注清单是否收拢 |
| --- | --- | --- | --- |
| `p0` | P0 关键推进 | 琥珀告警光柱 | 是 |
| `active` | 活跃迭代 | 晴空青蓝光柱 | 仅当含 P0 待办时 |
| `evergreen` | 常青基石 | 翡翠稳态光柱 | 否 |
| `dry_run` | 沙盒试跑 | 淡琥珀预警 | 是 |
| `paused` | 暂缓观察 | 静默灰蓝 | 否 |

---

## 3. `map_flows` 语法说明

每条记录格式为：`<方向符号> <目标项目> | <可选链路说明>`。

- `-> target | 标签`：当前项目指向目标项目（单向输出）
- `<- target | 标签`：目标项目指向当前项目（单向输入）
- `<-> target | 标签`：双向数据同步或请求响应链路

目标项目支持以下任意写法：
- 完整相对路径：`03-Backend-Services/01-API-Gateway`
- 子目录名：`01-API-Gateway` 或 `API-Gateway`
- 项目 `title`：例如 `API Gateway`

---

## 4. 任务清单与 Callout 自动抽取

扫描器会自动解析项目目录下所有 `.md` 文件中的任务，无需重复抄写到 Frontmatter：

1. **标准复选框任务**：
   ```markdown
   - [ ] #P0 补齐网关限流规则压测报告
   - [ ] [P1] 整理多区域缓存失效排查手册
   - [x] 完成初始指标看板接入
   ```
   支持 `#P0` / `[P0]` / `P0:` 等常见优先级写法。

2. **Obsidian Callout 风险提示**：
   ```markdown
   > [!danger] P0 阻塞项
   > - 待确认上游消息队列死信重试上限
   ```
   `[!danger]`、`[!warning]`、`[!todo]` 内的列表项会自动推断为对应优先级的待关注事项，并参与计算节点关注度评分（`riskScore`）。

3. **双向链接 `[[...]]`**：
   正文中指向其他项目的 `[[02-RAG-Pipeline]]` 或 `[[03-Backend-Services/03-Observability|可观测平台]]` 会自动转为 `wikilink` 边，在等距架构图、数据流向与分层拓扑中联动展示。
