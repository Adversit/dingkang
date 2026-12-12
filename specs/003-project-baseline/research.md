# 003 · 从版本历史追溯需求

以 `git log --reverse b169cf4` 为完整提交集合，另用 `git log -- .specify specs docs/spec-plan-task` 核对首次出现的正式文档。项目当时已有校园、存档迁移、工作台等专题说明。首次签入正式 SpecKit 框架和编号目录的是 `21976cf`（2026-11-25）。此前 23 个提交可由源码及历史说明追溯，开发前的 SpecKit 执行缺少仓库记录。

| 日期 | 提交 | 功能或变更 | 对应记录 |
| --- | --- | --- | --- |
| 2026-10-23 | [81b63cd](https://github.com/Adversit/dingkang/commit/81b63cd) | 总览与主题 | [平台](contracts/platform.md) |
| 2026-10-24 | [4d8aa2e](https://github.com/Adversit/dingkang/commit/4d8aa2e) | 工作空间及统一存档 | [平台](contracts/platform.md) |
| 2026-10-24 | [4e63b1a](https://github.com/Adversit/dingkang/commit/4e63b1a) | 主题运动 | [平台](contracts/platform.md) |
| 2026-10-26 | [5423b75](https://github.com/Adversit/dingkang/commit/5423b75) | 校园地图与多人 | [游戏](contracts/games.md) |
| 2026-10-26 | [3720845](https://github.com/Adversit/dingkang/commit/3720845) | 室内交互 | [游戏](contracts/games.md) |
| 2026-10-26 | [c9ad048](https://github.com/Adversit/dingkang/commit/c9ad048) | 遮挡与分片缓存 | [游戏](contracts/games.md) |
| 2026-10-27 | [3d9577b](https://github.com/Adversit/dingkang/commit/3d9577b) | 移动与背景缓存 | [游戏](contracts/games.md) |
| 2026-10-27 | [39d1271](https://github.com/Adversit/dingkang/commit/39d1271) | 界面文字 | [平台](contracts/platform.md) |
| 2026-10-29 | [c7d2ca5](https://github.com/Adversit/dingkang/commit/c7d2ca5) | 访客反馈与审核 | [平台](contracts/platform.md) |
| 2026-10-30 | [66b0559](https://github.com/Adversit/dingkang/commit/66b0559) | 小说一致性工作台 | [工作台与归档](contracts/workbenches.md) |
| 2026-10-30 | [475236f](https://github.com/Adversit/dingkang/commit/475236f) | 修订控制 | [工作台与归档](contracts/workbenches.md) |
| 2026-10-30 | [38ac980](https://github.com/Adversit/dingkang/commit/38ac980) | 模型选择与创作流 | [工作台与归档](contracts/workbenches.md) |
| 2026-10-30 | [d32b269](https://github.com/Adversit/dingkang/commit/d32b269) | 模型发现 | [工作台与归档](contracts/workbenches.md) |
| 2026-10-30 | [5b0d518](https://github.com/Adversit/dingkang/commit/5b0d518) | 画布与连接 | [工作台与归档](contracts/workbenches.md) |
| 2026-11-02 | [5120a14](https://github.com/Adversit/dingkang/commit/5120a14) | 长篇规划与章节 | [工作台与归档](contracts/workbenches.md) |
| 2026-11-02 | [b032ebc](https://github.com/Adversit/dingkang/commit/b032ebc) | 可续写规划及封面 | [工作台与归档](contracts/workbenches.md) |
| 2026-11-02 | [2638a9b](https://github.com/Adversit/dingkang/commit/2638a9b) | 中断恢复与模型回退 | [工作台与归档](contracts/workbenches.md) |
| 2026-11-02 | [8ce3933](https://github.com/Adversit/dingkang/commit/8ce3933) | 提示词与证据检查 | [工作台与归档](contracts/workbenches.md) |
| 2026-11-23 | [cf358a0](https://github.com/Adversit/dingkang/commit/cf358a0) | 双运行时迁移 | [平台](contracts/platform.md) |
| 2026-11-23 | [2801968](https://github.com/Adversit/dingkang/commit/2801968) | 数据库错误日志 | [平台](contracts/platform.md) |
| 2026-11-23 | [6356de0](https://github.com/Adversit/dingkang/commit/6356de0) | 数据库连接验证 | [平台](contracts/platform.md) |
| 2026-11-23 | [f751645](https://github.com/Adversit/dingkang/commit/f751645) | 校园限流计数 | [游戏](contracts/games.md) |
| 2026-11-23 | [5623073](https://github.com/Adversit/dingkang/commit/5623073) | 发布入口说明 | [平台](contracts/platform.md) |
| 2026-11-25 | [21976cf](https://github.com/Adversit/dingkang/commit/21976cf) | 日历、大厅、注册项改造 | [001](../001-frontend-workspace-v1/spec.md) |
| 2026-11-25 | [4c6ca52](https://github.com/Adversit/dingkang/commit/4c6ca52) | 四主题 V2 | [001](../001-frontend-workspace-v1/spec.md) |
| 2026-11-25 | [9f2df9c](https://github.com/Adversit/dingkang/commit/9f2df9c) | 工作台与归档 V3 | [001](../001-frontend-workspace-v1/spec.md) |
| 2026-11-26 | [4a2f20d](https://github.com/Adversit/dingkang/commit/4a2f20d) | 两类有向画布 | [001](../001-frontend-workspace-v1/spec.md) |
| 2026-12-02 | [b169cf4](https://github.com/Adversit/dingkang/commit/b169cf4) | V4 重构与验收 | [002](../002-kinetic-spatial-ux-v4/spec.md) |

功能契约按当前行为整理，旧文档保留相应版本的路线和测试口径。V4 的运行记录独立归档，可从[本版验收](../002-kinetic-spatial-ux-v4/TEST-RECORD.md)查到原始结论。
