# EvalScope · AI 应用评测工作台

独立学习项目 / AI Evaluation Workbench。以**合成 SQL 资产审核样本**为场景，展示可复现的评测、版本对比、Badcase 归因和人工复核流程。本项目不是 Dataphin 或任何雇主的内部系统，不使用企业源码、业务数据或生产指标。

## 快速开始

要求 Node.js 22.16+（建议 Node.js 22 LTS）。无需安装第三方依赖、无需 API Key。

```bash
npm test
npm start
```

访问 http://127.0.0.1:4173 。执行评测 → 查看 Good/Same/Bad → 选择 C05 退化样本 → 检查证据、两版输出、缺失关键词 → 保存人工复核 → 导出 JSON。

## 能力与设计

- 8 条固定合成样本，包含删除字段、缺失血缘、敏感字段、空输出、提示注入等场景。
- Rubric v1：关键点覆盖、禁止声明检查、输出格式；三维权重可调，必须合计 100。
- 固定基线/候选文本，同批评分；自动 GSB 根据分数变化判定，不替代人工语义判断。
- 样本详情展示输入、证据、缺失关键词、禁止声明命中和字符前后缀差异高亮（非完整最短编辑 Diff 算法）。
- 历史批次持久化至 `data/runs.json`，评分权重和结果一并保存。通过临时文件与 rename 进行本地写入；最多 100 批次。
- 人工复核与自动 GSB 分开保存，不修改原始自动评分。
- JSON 导出包含批次和样本，便于追溯；GitHub Actions 配置自动化测试。

## 架构

```text
Browser UI (HTML / CSS / JavaScript)
    │ REST JSON
Node.js HTTP server (TypeScript)
    ├── Evaluation engine / rubric / GSB
    ├── Synthetic fixtures (JSON)
    └── Local run persistence (JSON)
```

| 路径 | 说明 |
| --- | --- |
| `src/engine.ts` | 评分引擎、权重校验、GSB、批次汇总 |
| `src/server.ts` | REST API、静态资源、历史批次保存 |
| `public/` | 无依赖交互式工作台 |
| `data/cases.json` | 合成输入、证据、关键词和固定输出 |
| `tests/` | 单元测试及真实 HTTP 接口集成测试 |
| `.github/workflows/ci.yml` | CI 配置 |

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/cases` | 样本列表 |
| GET | `/api/runs` | 历史批次 |
| POST | `/api/runs` | 创建离线评测批次 |
| PATCH | `/api/runs/:id/items/:caseId` | 保存人工 GSB 与备注 |

创建批次请求示例：

```json
{"weights":{"coverage":50,"factual":35,"format":15}}
```

## 已知限制 / 下一步

本版本是可运行的离线 MVP。不存在真实模型调用、真实 Prompt 实验、企业级并发调度、鉴权或数据库；关键词命中不等于事实正确，可能误判否定语句或同义表达。仅绑定本机回环地址，不建议直接开放公网。历史批次依赖固定 fixture 版本，修改 fixture 前应保留导出的快照。前端使用原生 JS 实现，后续可迁移 React + TypeScript，并接入 Monaco DiffEditor、真实模型适配器、SQLite、LLM-as-a-Judge、批量限流与金标人工校准。

## 发布到 GitHub

在本项目目录内使用已经登录的 GitHub CLI（Mac 可通过 Homebrew 安装 `gh`）。以下命令创建新的公开仓库；不要在已有仓库内运行，不要提交真实业务数据或密钥。

```bash
gh auth login
git init -b main
git add .
git commit -m "feat: initial offline evaluation workbench"
gh repo create Lprisone/evalscope --public --source=. --remote=origin --push
```

如果该名称已存在，请选择其他仓库名，不要覆盖现有仓库。

## 面试演示建议

介绍固定输入与版本对比的可复现性、规则评分的局限、退化样本 C05 的定位过程、人工复核与自动评分隔离、API 持久化测试。将其作为个人学习项目，准确描述 AI 辅助开发及本人理解、修改和验证的工作。
