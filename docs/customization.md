# 自定义指南：岛屿、建筑造型与技能树

Vault Atlas 的 3D 浮岛城市、星穹技能树与分层拓扑均由配置文件与 Markdown 元数据共同驱动，无需修改渲染器源码即可适配你自己的知识库或架构图。

---

## 1. 自定义浮岛布局（`islands.config.json`）

参考示例文件 [`examples/demo-islands.config.json`](../examples/demo-islands.config.json)，核心结构包含 5 个字段：

```json
{
  "vaultName": "Acme Engineering Vault",
  "atlasTitle": "Acme 架构全景图谱",
  "zoneIslandMap": {
    "01-AI-Engineering": "ai-foundry",
    "02-Frontend-Craft": "studio-deck"
  },
  "islands": [
    {
      "key": "core-hub",
      "name": "中枢岛",
      "subtitle": "Core Hub",
      "role": "全局网关、统一配置与事件总线枢纽",
      "x": 0,
      "z": 0,
      "a": 0.12,
      "size": 19,
      "color": "#38bdf8",
      "region": "核心平台域"
    }
  ],
  "landmarks": [],
  "backboneRoutes": []
}
```

### 浮岛参数说明

| 字段 | 含义 | 推荐取值 |
| --- | --- | --- |
| `key` | 浮岛唯一标识 | 小写短横线，例如 `ai-foundry`，供 `zoneIslandMap` 与 `map_island` 引用 |
| `name` / `subtitle` | 中英文岛屿名称 | 中文 3~5 字最佳，避免 3D 标签过宽 |
| `x`, `z` | 浮岛在海面平面上的世界坐标 | 中心岛放 `(0, 0)`，外围岛按半径 `42~58` 环形错落分布，避免岛体相交 |
| `a` | 岛屿绕 Y 轴的偏转角（弧度） | `-0.4 ~ 0.4`，让相邻岛屿街区朝向更有自然层次 |
| `size` | 浮岛有效半径 | `16 ~ 22`，建筑超过 6 栋的岛屿建议设为 `20+` |
| `color` | 浮岛水岸霓虹与路灯主色 | 高对比度 HEX 色彩，例如 `#38bdf8`、`#a78bfa`、`#34d399` |
| `region` | 分层拓扑第 1 列归属域 | 相同 `region` 的浮岛会在拓扑视图中自动归组 |

---

## 2. 16 种可选 3D 建筑造型（`map_shape`）

在项目 Frontmatter 中配置 `map_shape`（或在 `landmarks` 中配置 `shape`），即可为不同职责的模块匹配差异化建筑剪影：

| 造型名 | 视觉特征 | 推荐适用场景 |
| --- | --- | --- |
| `tower` | 高耸玻璃幕墙主塔 | API 网关、核心服务 |
| `spire` | 尖顶观测塔 | 实时监控、指标中心 |
| `atrium` | 采光中庭研发大楼 | 前端设计系统、协作平台 |
| `villa` | 阶梯式工作室建筑 | 工具脚手架、CLI 套件 |
| `warehouse` | 宽体数据仓储建筑 | 缓存层、对象存储、知识库 |
| `station` | 轨道枢纽站台 | 事件队列、消息总线 |
| `radar` | 雷达天线圆顶站 | 可观测性、链路追踪、评测台 |
| `stack` | 叠层算力塔 | RAG 索引、向量检索 |
| `round` | 环形穹顶实验馆 | Prompt 实验室、沙盒环境 |
| `beacon` | 灯塔信标塔 | 边缘路由、入口节点 |
| `lab` | 阶梯科研中心 | 性能剖析、基准测试 |
| `terminal` | 港口货运航站楼 | CI/CD 流水线、自动化发布 |
| `arch` | 拱门地标建筑 | 文档门户、静态站点 |
| `compute` | 算力矩阵主机楼 | 推理引擎、任务编排 |
| `library` | 阶梯藏书馆 | 知识库模板、规范库 |
| `foundry` | 工业熔炉工坊 | 模型训练、代码生成 |

---

## 3. 航线与交通层级（`lane`）

3D 城市支持 4 种动态交通流线，可在右上角面板按需筛选：

- `road`（岛内公路）：同岛相邻建筑之间的接驳与本地依赖
- `rail`（跨岛磁浮轨）：跨浮岛的常规调用、同步与显式关联
- `sea`（海面航线）：知识沉淀、批处理归档与长周期构建流
- `air`（高空航线）：AI 推理编排、实时指标上报等高频跨岛数据流

---

## 4. 自定义星穹技能树

星穹技能树直接消费同一份 `VaultMapIR` 数据：

1. **知识域（外环分块）**：由笔记库的一级目录（如 `01-AI-Engineering`）自动生成。
2. **分支与星碑名**：通过项目 YAML 的 `map_skill_group` 与 `map_skill_name` 控制分组与简称。
3. **点亮状态**：
   - 初始状态由 YAML 中的 `map_skill_lit: true|false` 决定；
   - 在浏览器中点击节点即可于右侧详情面板一键切换点亮状态（本地持久化在 `localStorage`），也可以点击画布右下角开启**试看点亮**或**自定义规划节点**。
4. **愿景与成长路径**：可在 [`src/core/skillGrowth.ts`](../src/core/skillGrowth.ts) 中替换或扩展 `GOAL_SPECS`，定义属于你自己团队或个人的能力组合路线。

---

## 5. 接入你自己的 Obsidian 笔记库

只需传入 `--vault` 与 `--islands` 参数重新生成静态快照，无需改动任何前端代码：

```bash
node scripts/scan-vault.mjs \
  --vault /path/to/your-obsidian-vault \
  --islands /path/to/your-islands.config.json \
  --out examples/demo-bundle.json

npm run dev
```

生产构建后会生成纯静态资源目录 `dist/`，可直接部署至 GitHub Pages、Cloudflare Pages、Vercel 或任意静态文件服务器。
