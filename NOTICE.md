# NOTICE

本仓库是 Trae（Trae CN 与 Trae Global）的 magpie / OpenCode 供应商插件 **社区增强版**，包名 `magpie-trae-auth`，当前版本 `0.2.114-nas.20261230-r5`，provider id 为 `trae-cn` 与 `trae-global`。本仓库是该插件的公开安装与发布来源。

## 来源与许可

- **直接代码来源**：GitHub 组织 [magpie-provider-Zey](https://github.com/magpie-provider-Zey) 的 `magpie-trae-auth` `0.2.93-local.20261226-r1`（MIT，作者 Zey0829）。
- **运行时合并来源**：`magpie-community/plugins` 的 `packages/trae` `@magpie-community/opencode-trae-auth` `0.2.114`（MIT；`index.mjs`、`agentv3.mjs`、`v5bridge.mjs`、`v5template.json`、`opencode2.mjs`）。第三方许可见 `LICENSES/` 与 `THIRD_PARTY_NOTICES.md`。
- **更早的上游来源**：`magpie-community/plugins` 的 `packages/trae`，即 `@magpie-community/opencode-trae-auth` `0.2.93`（MIT；commit `01c5f3ca930c`）。
- **许可**：MIT。完整许可证与版权声明见 [LICENSE](LICENSE)（`Copyright (c) 2026 magpie-community contributors`）。本仓库独立维护和发布，与上述上游项目不存在隶属、合作或发布代理关系。协议实现还参考或改写了若干 MIT 开源项目，其版权与许可全文见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 上游 0.2.93 的 README 原文保存在 [README.upstream.md](README.upstream.md)。

## 本版本包含的改动与保留项

以下增强与修正随本仓库发布，均包含在 `0.2.93-local.20261226-r1` 代码树中：其中 Trae CN 公开模型表与回显归一由 `0.2.93-local` 系列较早版本引入，v5 generate 在 `0.2.93-local.20261226-r1` 中引入，agent-v3、重试/超时与 `outlasts` 等来自上游 0.2.93 版本线，并随该来源版本保留。

- **Trae CN 公开模型表（22 条）**：`TRAE_CN_KEEP` / `traeCnPublicTable` / `traeCnKeepOf` / `traeCnLimitOf` 提供干净的公开 id、显示名、`1M` 或 `<n>K` 上下文标注，并将旧 raw id 保留为请求别名。
- **2xx 回显归一**：`traeEchoPublic` / `traeEchoFields` 仅改写 2xx 的 JSON / SSE 响应中已存在的字符串 `model` 字段（顶层及 `message.model` / `response.model` 嵌套字段），命中 Trae CN 公开表时为公开 id，否则为请求的模型 id；非 2xx、`[DONE]` 与其它 `content-type` 原样返回。
- **Trae CN 任务与第三通道**：agent-v3 任务通道（`agentv3.mjs`，含图片上传、按 `task.session_id` 计费）；v5 generate（`agentv5.mjs`）是 Trae CN 个人账号在主通道被 4011 拒绝、且 agent-v3 任务未能成功给出响应时的后续通道，包含内部加载器续跑。v5 成功一次后该账号 1 小时内优先走 v5；若本次 v5 明确失败，则取消优先标记并直接返回本次错误，不回退为 4011 的 429；只有 v5 无法发起时本次才继续后续通道。
- **重试、超时与额度**：只重试尚未得到回答的失败——请求抛出网络错误、网关 502/503/504、或 SSE 在首个事件前超过首包时限（默认最多 3 次，400/1200 ms 加抖动；普通 4xx/429/500 与已开始输出的流不重试）；流式首包/静默超时；4011 长拒绝识别；`outlasts` 等额度计算与记账修正。默认值与可调环境变量见 README 与 `CHANGELOG.md`。
- **浏览器登录与抗风控请求头**：Trae CN 按官方 3.4.46 使用 PKCE 登录：`auth_from=trae`、`code_challenge` / `S256`、`loginScope=toc`、`doubao_passport=1`、`plugin_version=2.3.127174`；回调读取 `authCodeInfo.AuthCode`，用 `AuthCode + CodeVerifier` 调 `/trae/api/v3/oauth/ExchangeToken`，再读 `GetUserInfo`；旧回调兼容。每个站点仅提供个人、企业两个浏览器登录入口；新登录设备格式为 Trae CN `16 位数字 + 32 位 hex`、Trae Global `19 位数字 + 32 位 hex`。请求侧包含设备值 URL 编码、按账号哈希固定 CPU 与 OS `10.0.22631`、`X-Device-*` / `X-Os-Version`、随机 `traceparent`，以及 `cleanModel` 对控制字符的清理。各链路客户端版本：授权与设备交换为 Trae CN `3.4.46` / `20250325`、Trae Global `3.5.51` / `20260401`；模型对话主请求为 `0.1.69` / `20260917`（仅 Trae CN IDE 独有模型为 `3.4.30` / `20261201`）；agent-v3 为 `3.4.38` / `20261124`；v5 generate 为 `3.4.44` / `20261222`。
- **不启用的入口**：不暴露 `auth.import` / `importFrom` / `importFroms` / `auth.same`。对话侧用于 4011 回退、agent 任务与 v5 通道的 `chatDevice()` 设备形态为 Trae CN `15 位数字 + 64 位 hex`，不会改写已保存的登录凭据、续期设备或设备密钥。
- **r2 变更**：相对 r1，本版的功能变更仅为从 `package.json` 的 `magpie` 元数据中移除 `magpie.icon`，运行时由 magpie 回退到默认插件图标；核心运行时代码与 r1 相同。`assets/icon.svg` 仅作为 README 顶部的文档 LOGO，不作为运行时插件图标。
- **20261230-r2 变更**：恢复 `magpie.icon`（`assets/trae-icon.png` 的 `data:image/png;base64`），安装后 magpie 插件行显示 Trae 图标，与 `registry-entry.json` 的目录图标一致。

## 声明

本插件为非官方社区项目，与 Trae / ByteDance 没有隶属或合作关系。Trae 的协议、端点与业务码可能随官方客户端更新而变化。插件不保存账号密码，登录令牌仅由 magpie 的凭据存储管理。为对齐 Trae CN 每日签到的设备，插件会在本机**只读**查找已登录的 Trae CN 客户端配置（`User/globalStorage/storage.json`），解析其中的登录信封以取得 `userId` 与对应 `deviceId`；不保存、不使用、不上传客户端 token，不写回客户端文件，读取失败时回退插件自有设备。详见 README 的「本地客户端读取与隐私」。

`assets/trae-icon.png` 为 Trae 官方应用图标（512×512，取自 Trae 官方公开应用图标，与 trae.cn / trae.ai 当前 favicon 标识一致），通过 `registry-entry.json` 的 `icon` 字段用于插件目录展示，并以同一张图的 `data:image/png;base64` 写入 `package.json` 的 `magpie.icon` 作为 magpie 运行时插件图标，以表明本插件接入的是 Trae 服务。该图标的相关权利归其权利人所有。
