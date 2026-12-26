# NOTICE

本仓库是 Trae（Trae CN + Trae Global）的 magpie / OpenCode 供应商插件 **社区增强版**：`Johorion/magpie-trae-auth`。包名 `magpie-trae-auth`，版本 `0.2.93-nas.20261226-r2`。代码底来自 GitHub 组织 [magpie-provider-Zey](https://github.com/magpie-provider-Zey) 的 `magpie-trae-auth` `0.2.93-local.20261226-r1`（MIT，作者 Zey0829），并保留原 0.2.71 版本经实测的浏览器登录流程与抗风控请求头。本仓库是安装来源。

## 来源记录

代码起点是 `magpie-community/plugins` 的 `packages/trae`（`@magpie-community/opencode-trae-auth` 0.2.93，MIT，commit `01c5f3ca930c`）。上游只作为来源记录，本插件与上游没有维护或发布关系。

- 许可证：MIT，Copyright (c) 2026 magpie-community contributors，全文见 [LICENSE](LICENSE)。
- 包名 `magpie-trae-auth`，版本号 `0.2.93-nas.20261226-r2`；provider id：`trae-cn`、`trae-global`。
- 上游 README 原样存档在 [README.upstream.md](README.upstream.md)。

## 由本仓库维护的功能

- Trae CN 公开模型表 22 条（`TRAE_CN_KEEP` / `traeCnPublicTable` / `traeCnKeepOf` / `traeCnLimitOf`）：干净公开 id、显示名、1M/K 上下文、旧 raw id 作为请求别名。
- 2xx 回显归一（`traeEchoPublic` / `traeEchoFields`）：JSON 与 SSE 帧的 `model` 归一到请求的公开 id。
- 0.2.71 的登录流程原样保留：两个浏览器登录入口、`auth_from=solo`、新登录设备 16 位 + 32 hex（Trae Global 19 + 32）。0.2.90 的文件导入在本版不启用（`auth` 钩子不暴露 `import` / `importFrom` / `importFroms` / `same`）。
- 抗风控请求头与官方客户端对齐：设备值 URL 编码、`cleanModel` 剥控制字符、按账号哈希固定 CPU 与 OS `10.0.22631`、`X-Device-*` / `X-Os-Version`、`traceparent`、IDE `3.4.32` / `20250325`。
- agent-v3 任务通道（图片上传、按 `task.session_id` 计费）、v5 generate 第三通道、`outlasts` 等额度修正照来源保留。
- `package.json` 元数据（`magpie.name` / `scripts` / `author` / `engines`；r2 起不设 `magpie.icon`，运行时沿用 magpie 默认插件图标）、`assets/icon.svg`（仅文档 LOGO）、`docs/protocol.md`、`scripts/`、`tests/`、`README.md`、`README.upstream.md`、`CHANGELOG.md`、`PROVENANCE.md`、`ERROR-CODES.md`、`AGENTS.md`、`registry-entry.json`、`LICENSE`。

## 声明

非官方插件，与 Trae / ByteDance 没有隶属或合作关系。协议随时可能变化，使用风险自负。插件不保存账号密码，只保存 Trae 自己的登录令牌（由 magpie 的凭据存储管理）。
