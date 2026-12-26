# AGENTS.md —— 给 AI 执行者的入口

本仓库 `Johorion/magpie-trae-auth` 是 Trae（Trae CN + Trae Global）的 magpie / OpenCode 供应商插件 **社区增强版**：包名 `magpie-trae-auth`，版本 `0.2.93-nas.20261226-r2`，provider id `trae-cn`、`trae-global`。代码底是 `magpie-provider-Zey/magpie-trae-auth` 的 `0.2.93-local.20261226-r1`，登录面与抗风控请求头沿用经实测的 0.2.71 方案。来源记录见 [NOTICE.md](NOTICE.md) 与 [PROVENANCE.md](PROVENANCE.md)。

## 命令

```sh
npm test           # node --test：离线单元测试（tests/*.test.mjs）
npm run check      # 形状 / 规则 / 文档事实检查（输出 CHECK_OK）
npm run doctor     # 离线只读体检，输出 JSON
npm run probe      # 默认 dry-run；node scripts/probe-live.mjs --live 才读 3426 shim /v1/models
```

## 仓库布局

| 路径 | 管什么 |
|---|---|
| `index.mjs` | 插件主体 + `TRAE_CN_KEEP` / `traeCn*` / `traeEchoPublic` / 抗风控 `ideHeaders` / `__traeLocalTest` |
| `agentv3.mjs` | Trae CN agent-v3 任务 |
| `agentv5.mjs` | Trae CN v5 generate 通道 |
| `opencode.mjs` / `opencode2.mjs` | OpenCode 1.x / 2.x 入口 |
| `assets/icon.svg` | README 顶部的文档 LOGO；r2 起不写入 `magpie.icon`，运行时沿用 NAS 原图标 |
| `docs/protocol.md` | 端点、模型表、credits/outlasts、错误 |
| `scripts/` | `check.mjs`、`doctor.mjs`、`probe-live.mjs` |
| `tests/` | 离线测试（公开表、上下文、回显、credits 规则、v5 通道、NAS 兼容面 `nas-compat.test.mjs`） |
| `README.upstream.md` | 上游 0.2.93 README 原文（不改） |

## 不能改坏的规则

1. **不碰凭据**：测试不发真实网络请求、不读本机凭据；不写 `~/.config/magpie/**`。
2. **登录方式不改**：`auth.methods` 只有两个浏览器登录入口（`${site.name} account (browser)` 与 `${site.name} enterprise account (browser)`）；`auth` 上不挂 `import` / `importFrom` / `importFroms` / `same`；授权 URL 的 `auth_from` 固定 `"solo"`；`newDevice()` 保持 Trae CN 16 位数字 id + 32 hex machine id、Trae Global 19 位 + 32 hex。`chatDevice()` 派生的 15 位 + 64 hex 只能用在对话侧（4011 兜底、agent 任务、v5 通道），不得写回凭据、续期或登录。`SITES["trae-cn"]` 的 `ideVersion`/`ideVersionCode` 与 `deviceExchange.as[1].version` 保持 `3.4.32`/`20250325`/`3.4.32`。
3. **抗风控请求头保留**：`ideHeaders()` 必须继续输出 URL 编码后的 `X-Device-Id`/`X-Machine-Id`/`X-Device-Cpu`/`X-Device-Brand`/`X-Device-Type`/`X-Os-Version`，加上随机 `traceparent`（`03-<32hex>-<16hex>-01`）；CPU 由 `deviceProfile()` 按账号哈希从 `WINDOWS_CPUS` 选、OS 固定 `10.0.22631`；`cleanModel` 剥控制字符。不要改回上游的原始小写头、写死 `"AMD"`/`"Windows 10"`。
4. **公开 id 与 raw 分离**：`TRAE_CN_KEEP` 是 `[raw config_name, 公开 id, 显示名]`；`api.id` 必须是 raw（含 `-max`）；公开 id 干净 slug、无厂商前缀、带版本；显示名去标点小写后含公开 id 字母数字串。没证据不改名、不猜日期。
5. **上下文与 tag**：≥ 1,000,000 写 `1_000_000`、不写 tag；< 1M 保留真实值并写 `round(ctx/1000)+"K"`；未知不写 `limit`/`tag`。
6. **别名**：公开 id、raw、raw + `-max`（大小写不敏感）都映回 raw；有 `-max` 双胞胎时用 `-max`（`listedBy` 里有才算）；`req.model` 在转发前改好。
7. **回显**：仅 2xx；`model` 归一为请求的公开 id；JSON / SSE 每条 `data:` 帧 / usage 帧 / `message.model` / `response.model`；`[DONE]` 不动；非 2xx 原样返回；改写 JSON 时删 `content-length` 与 `content-encoding`。
8. **outlasts 照来源规则**：`credits()` 里 `Math.max(0, Math.min(dated - lapsing, limit - used))`，无截止时间的包不计入；不要改回会把无截止时间包计入的旧算法。
9. **Trae Global 不动**：模型表与行为不精简、不改名；本地只看 `site.id === "trae-cn"` 的分支。agent-v3（图片上传、按 `task.session_id` 计费）与 v5 通道照来源保留。`importEntriesIn` / `importTraeAccounts` / `IMPORT_FROM` 只在 `_internal` 里留作内部导出，不接回 `auth`。
10. **安装与同步**：本目录就是安装源（`magpie plugin add github:Johorion/magpie-trae-auth`，或本地目录 `magpie plugin add <本目录>`）。改后跑 `node --test "tests/**/*.test.mjs"`、`node scripts/check.mjs`、`node --check index.mjs`；发布前提交并推送到 GitHub，再在 `magpie-eggs` 运行 `npm run data`。改动过登录面或请求头就用 `tests/nas-compat.test.mjs` 核对。
11. **图标不覆盖**：`package.json` 的 `magpie` 字段不写 `icon`（r2 起），让 magpie 安装列表的插件行沿用默认图标；`assets/icon.svg` 只供 README 展示。重新加回 `magpie.icon` 会再次替换掉原图标。
