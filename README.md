# L2K Vault Atlas Showcase Template

> **L2K-Flow** 方法论生态开源演示模板 · by **Eric (L2K)**（官方在线演示站：[https://learn.l2k.tech/demos/atlas/](https://learn.l2k.tech/demos/atlas/)）
> 配置驱动的 **3D 浮岛知识城市 · 水墨暗金星穹技能树 · 分层依赖拓扑 · 2.5D 等距架构图** —— 把任意两层结构 Obsidian 笔记库编译为可交互的全景工程图谱。

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-38bdf8.svg)](./LICENSE)
[![Official Demo: learn.l2k.tech](https://img.shields.io/badge/Demo-L2K%20Learn-a855f7.svg)](https://learn.l2k.tech/demos/atlas/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-049ef4.svg)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)](https://www.typescriptlang.org/)

[English README](./README.en.md) · [官方在线体验与方法论](https://learn.l2k.tech/demos/atlas/) · [YAML Frontmatter 规范](./docs/frontmatter-spec.md) · [自定义浮岛与建筑指南](./docs/customization.md) · [归属声明 (NOTICE)](./NOTICE)

---

## 实时运行效果预览（基于纯虚构示例库）

| 3D 浮岛知识城市 (`?mode=codecity`) | 水墨暗金星穹技能树 (`?mode=skilltree`) |
| :---: | :---: |
| ![3D 立体知识城市](./docs/media/city-3d.png) | ![水墨暗金星穹技能树](./docs/media/skilltree.png) |

| 四列分层依赖拓扑 (`?mode=topology`) |
| :---: |
| ![分层依赖拓扑](./docs/media/topology.png) |

---

## 核心特性

- **6 大联动视图，一源多绘**：同一份 Markdown 扫描快照驱动 3D 浮岛城市（`codecity`）、水墨暗金星穹技能树（`skilltree`）、四列分层依赖拓扑（`topology`）、2.5D 等距架构图（`isoflow`）、上下游数据流（`flow`）与 P0 关注清单（`alerts`）。
- **配置驱动 3D 浮岛引擎**：基于 Three.js 实例化网格、海面波纹着色器、16 种建筑造型、屋顶状态信标与 4 层动态交通流线（公路/磁浮/海运/航线），支持黄昏天际线切换、小地图与无 WebGL 时的 2D 降级画布。
- **水墨暗金星穹技能树**：支持分块/扇面/纵树 3 种布局、远/中/近三档语义缩放（LOD）、本地点亮持久化、试看点亮、迷雾探索与自定义规划节点。
- **零依赖 Obsidian 扫描器**：`scripts/scan-vault.mjs` 仅使用 Node 内置模块，解析两层笔记目录、YAML Frontmatter、复选框/Callout 待办、双向链接 `[[...]]` 与有向数据流 `map_flows`。
- **内置零泄密安全门禁**：`scripts/check_zero_leak.py` 自动扫描私网 IP、宿主机路径、密钥凭据与自定义敏感词，适合开源模板与公开文档站发布前校验。

---

## 3 条命令冷启动

需要 **Node.js 20+**（推荐 22 LTS）：

```bash
git clone https://github.com/l2ktech/vault-atlas-showcase-template.git
cd vault-atlas-showcase-template
npm install
npm run scan
npm run dev
```

打开浏览器访问 `http://127.0.0.1:5173`，即可体验内置的 **6 座浮岛 / 26 栋建筑 / 5 大知识域 / 17 个虚构示例项目**。

> 支持 URL 参数直达视图与项目，例如：`/?mode=skilltree`、`/?mode=topology`、`/?mode=isoflow`、`/?mode=flow`、`/?mode=alerts`，按 `⌘K` / `Ctrl+K` 随时全局检索。

---

## 仓库目录结构

```text
vault-atlas-showcase-template/
├── docs/
│   ├── media/                   # 真实无头浏览器渲染效果图
│   ├── customization.md         # 自定义浮岛坐标、配色、16 种建筑造型与技能树指南
│   └── frontmatter-spec.md      # Obsidian YAML 规范与任务/数据流解析说明
├── examples/
│   ├── demo-vault/              # 纯虚构示例 Obsidian 库（5 大类 17 项目，可直接用 Obsidian 打开）
│   ├── demo-islands.config.json # 6 座浮岛坐标、配色、地标与骨干航线配置
│   └── demo-bundle.json         # scan-vault.mjs 编译产物
├── scripts/
│   ├── scan-vault.mjs           # 通用 Markdown 扫描器（零外部依赖）
│   └── check_zero_leak.py       # 零泄密发布前审计脚本
└── src/
    ├── main.tsx                 # 静态演示入口与 URL/本地状态同步
    ├── types/atlas.ts           # 通用数据结构契约
    ├── core/                    # 解析器、扫描内核、布局引擎、同步总线与技能成长模型
    ├── shell/                   # 顶部命令栏、右侧详情抽屉、⌘K 搜索、数据流与关注面板
    └── renderers/
        ├── city/                # Three.js 配置驱动 3D 浮岛城市渲染器
        ├── skilltree/           # 水墨暗金星穹技能树渲染器
        ├── topology/            # 四列分层依赖拓扑与径向关系追踪
        └── isoflow/             # 2.5D 等距架构与跨区引用图
```

---

## 两层 Obsidian 目录约定

将任意遵循以下两层结构的 Obsidian 笔记库交给 `scan-vault.mjs` 即可自动生成图谱：

```text
your-vault/
├── 01-AI-Engineering/
│   ├── 01-Prompt-Lab/00-Overview.md
│   ├── 02-RAG-Pipeline/00-Overview.md
│   └── 03-Agent-Workflow/
│       ├── 00-Overview.md
│       └── 02-Tasks.md
├── 02-Frontend-Craft/
│   └── 01-Design-System/00-Overview.md
└── ...
```

项目入口文档顶部添加简洁 YAML（完整字段见 [`docs/frontmatter-spec.md`](./docs/frontmatter-spec.md)）：

```yaml
---
id: ai-rag-pipeline
title: RAG 检索管线
status: active
priority: P1
map_intro: 面向技术文档库的混合检索管线，结合语义向量与关键词重排。
map_island: ai-foundry
map_shape: stack
map_flows:
  - "-> 01-AI-Engineering/03-Agent-Workflow | 提供召回上下文"
map_skill_group: 检索与推理
map_skill_lit: true
---
```

扫描你自己的笔记库与浮岛配置：

```bash
node scripts/scan-vault.mjs \
  --vault /path/to/your-vault \
  --islands /path/to/your-islands.config.json \
  --out examples/demo-bundle.json
```

---

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run scan` | 重新扫描 `examples/demo-vault` 与 `demo-islands.config.json` 生成 `demo-bundle.json` |
| `npm run dev` | 启动本地 Vite 开发服务器 |
| `npm run typecheck` | 运行严格 TypeScript 类型检查（`tsc --noEmit`） |
| `npm run build` | 执行类型检查并产出纯静态部署包 `dist/` |
| `npm run preview` | 本地预览 `dist/` 生产产物 |
| `npm run check:leak` | 运行零泄密门禁脚本校验整个仓库 |

---

## 作者与官方生态

- **原作者与持续维护者**：**Eric (L2K)**
- **官方 GitHub 开源仓库**：[https://github.com/l2ktech/vault-atlas-showcase-template](https://github.com/l2ktech/vault-atlas-showcase-template)
- **官方在线演示与搭建教程**：[https://learn.l2k.tech/demos/atlas/](https://learn.l2k.tech/demos/atlas/)
- **L2K-Flow 方法论主站与更新日志**：[https://learn.l2k.tech/about/](https://learn.l2k.tech/about/)

---

## 如何引用（How to Cite）

如果你在技术文章、团队分享、开源项目或演示文稿中使用或借鉴了本模板与 `L2K-Flow` 可视化架构，请参考仓库内置的 [`CITATION.cff`](./CITATION.cff) 或直接署名：

```text
Based on L2K Vault Atlas by Eric (L2K) — https://learn.l2k.tech/demos/atlas/
```

```bibtex
@software{eric_l2k_vault_atlas_2026,
  author  = {Eric (L2K)},
  title   = {L2K Vault Atlas Showcase Template},
  year    = {2026},
  version = {1.0.0},
  url     = {https://learn.l2k.tech/demos/atlas/},
  license = {Apache-2.0}
}
```

---

## 开源许可与归属边界

- **代码许可**：本项目采用 **[Apache License 2.0](./LICENSE)**，并附带受 Apache-2.0 第 4(d) 条保护的 **[`NOTICE`](./NOTICE)** 归属文件。
- **强制归属要求**：任何二次开发、衍生发行或公开部署均须完整保留 `LICENSE` 与 `NOTICE` 文件，并在源码/文档或展示页脚清晰注明原始出处（`Based on L2K Vault Atlas by Eric (L2K) — https://learn.l2k.tech/demos/atlas/`）。
- **非商标授权边界**：依据 Apache-2.0 第 6 条，本许可不授予使用 `Eric (L2K)`、`L2K-Flow`、`L2K Vault Atlas` 名称或品牌标识为第三方衍生产品背书的权利。
- **文档与方法论**：官方配套教程与架构方法论原文以 `CC BY-NC-SA 4.0` 发布于 [learn.l2k.tech](https://learn.l2k.tech/about/#license)。
