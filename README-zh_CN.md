# 人生重开模拟器（复刻版）

<a href="https://discord.gg/U3qrf49NMQ"><img src="https://img.shields.io/discord/883382868427014255?color=%23FEE75C&label=Discord&logo=discord&logoColor=white&style=for-the-badge" /></a>

[English](./README.md) | 简体中文

本仓库是 [VickScarlet/remake](https://github.com/VickScarlet/remake) 的复刻与改进版，
在原版基础上修复了若干 Bug 并增强了工程化与可玩性，详见 [IMPROVEMENTS.md](./IMPROVEMENTS.md)。

## 环境准备

- Node.js >= 22
- pnpm（版本见 `package.json` 的 `packageManager`）
- bun（项目 script 依赖 `bunx --bun` 运行）

```bash
corepack enable
npm i -g bun
```

## 使用

```bash
pnpm install
pnpm dev      # 会自动先执行 build:data
```

开发服务器默认运行在 http://localhost:5173/。

### 数据

天赋、事件、成就等数据来自 `packages/data/src/*.xlsx`，
经 `pnpm build:data` 转换为 `packages/data/dist/*.ts`，
同时导出人类可读的 JSON 快照到 `snapshots/`（纳入版本控制，便于 diff / review）。
修改表格后请重新运行 `pnpm build:data` 并提交快照。

### 测试

```bash
pnpm test       # 运行全部包的测试
pnpm lint       # 全量 lint
```

### 种子回放

在 URL 加上 `?seed=你的种子` 即可固定随机序列：
同一种子 + 相同的操作顺序会复现同一人生，方便分享与回归测试。
例：`http://localhost:5173/?seed=hello-world`
