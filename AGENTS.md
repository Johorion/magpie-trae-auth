# AGENTS.md —— 给 AI 执行者的入口

本仓库（`Johorion/magpie-trae-auth`）是 Trae（Trae CN + Trae Global）的 magpie / OpenCode 供应商插件，社区维护、非官方。包名 `magpie-trae-auth`，版本 `0.2.114-nas.20261230-r5`，provider id 为 `trae-cn` 与 `trae-global`。运行时已合并 `magpie-community/plugins` `packages/trae` 0.2.114（v5 首通道、agent task 4011 回退、工具修复与上下文上限保护），并按官方 Trae CN 3.4.46 对齐 PKCE 浏览器登录；保留本仓库的 Trae CN 公开模型表、回显归一与抗风控请求头。来源、致谢与许可记录见 [NOTICE.md](NOTICE.md)、[PROVENANCE.md](PROVENANCE.md) 与 [LICENSE](LICENSE)；本仓库是安装与发布来源。

## 命令

均在仓库根目录执行：

```sh
npm test                  # node --test "tests/**/*.test.mjs"：离线单元测试，不联网、不读凭据
npm run check             # node scripts/check.mjs：形状 / 规则 / 文档事实检查，通过输出 CHECK_OK
npm run doctor            # node scripts/doctor.mjs：离线只读体检，输出 JSON；发现问题时退出码非 0
npm run probe             # node scripts/probe-live.mjs：默认 dry-run，不联网
npm run probe -- --live   # 仅开发机使用：只读探测本机 magpie 的只读探测端口（3426）的模型列表
node --check index.mjs    # 插件主文件语法检查（npm run check 也会检查全部 .mjs 语法）
```

## 仓库布局

| 路径 | 管什么 |
|---|---|
| `index.mjs` | 插件主体：钩子、登录、模型列表、对话转发、credits/outlasts、checkin，含 `TRAE_CN_KEEP` / `traeCn*` / `traeEchoPublic` / 抗风控 `ideHeaders` / `__traeLocalTest` |
| `agentv3.mjs` | Trae CN agent-v3 任务通道（`create_agent_task`，请求体加密、工具声明与槽位补齐、图片上传、按 `task.session_id` 计费） |
| `v5bridge.mjs` / `v5template.json` | Trae CN v5 generate 主通道（AES-256-GCM 密封体、`ToolSearch`/`DeferExecuteTool` 工具回路、上下文续接） |
| `opencode.mjs` / `opencode2.mjs` | OpenCode 1.x / 2.x 入口 |
| `assets/icon.svg` | README 顶部 LOGO（仅文档展示） |
| `assets/trae-icon.png` | 官方 Trae 应用图标（512×512），`magpie.icon` 的 data URI 来源，同时供 `registry-entry.json` 的 `icon` |
| `docs/protocol.md` | 端点、模型表、credits/outlasts、错误 |
| `scripts/` | `check.mjs`、`doctor.mjs`、`probe-live.mjs` |
| `tests/` | 离线测试：公开模型表、上下文与 tag、回显归一、credits/outlasts、v5 通道、登录方式与请求头兼容面（`nas-compat.test.mjs`） |
| `README.upstream.md` | 0.2.93 原始 README 存档（不改） |

## 不能改坏的规则

1. **不碰凭据**：测试不发真实网络请求、不读本机凭据；不写 `~/.config/magpie/**`。
2. **登录方式按官方 3.4.46 对齐**：`auth.methods` 只有两个浏览器登录入口（`${site.name} account (browser)` 与 `${site.name} enterprise account (browser)`）；`auth` 上不挂 `import` / `importFrom` / `importFroms` / `same`；Trae CN 授权 URL 使用 `auth_from=trae`、PKCE `code_challenge` / `code_challenge_method=S256`、`loginScope=toc`、`doubao_passport=1`、`plugin_version=2.3.127174`；回调解析 `authCodeInfo.AuthCode`，用 `AuthCode + CodeVerifier` 调 `/trae/api/v3/oauth/ExchangeToken`，再读 `GetUserInfo`；旧 `userJwt`/`refreshToken` 回调继续兼容。`newDevice()` 保持 Trae CN 16 位数字 id + 32 hex machine id、Trae Global 19 位 + 32 hex。`chatDevice()` 派生的 15 位 + 64 hex 只能用在对话侧（4011 兜底、agent 任务、v5 通道），不得写回凭据、续期或登录。`SITES["trae-cn"]` 的 `ideVersion`/`ideVersionCode`/`pluginVersion` 保持 `3.4.46`/`20250325`/`2.3.127174`，`deviceExchange.as[1].version` 为 `3.4.46`（Trae Global 的 `ideVersion` 为 `3.5.51`/`20260401`）。模型对话主请求头用 `clientVersion`/`clientVersionCode` `0.1.69`/`20260917`（Trae CN 的 IDE 独有模型用 `3.4.30`/`20261201`）；agent-v3 用 `3.4.38`/`20261124`，v5 generate 用 `3.4.44`/`20261222`。
3. **抗风控请求头保留**：`ideHeaders()` 必须继续输出 URL 编码后的 `X-Device-Id`/`X-Machine-Id`/`X-Device-Cpu`/`X-Device-Brand`/`X-Device-Type`/`X-Os-Version`，加上随机 `traceparent`（`03-<32hex>-<16hex>-01`）；CPU 由 `deviceProfile()` 按账号哈希从 `WINDOWS_CPUS` 选、OS 固定 `10.0.22631`；`cleanModel` 剥控制字符。不要改回原始小写头，或写死 `"AMD"`/`"Windows 10"`。
4. **公开 id 与 raw 分离**：`TRAE_CN_KEEP` 是 `[raw config_name, 公开 id, 显示名]`；`api.id` 必须是 raw（含 `-max`）；公开 id 干净 slug、无厂商前缀、带版本；显示名去标点小写后含公开 id 字母数字串。没证据不改名、不猜日期。
5. **上下文与 tag**：≥ 1,000,000 写 `1_000_000`、不写 tag；< 1M 保留真实值并写 `round(ctx/1000)+"K"`；未知不写 `limit`/`tag`。
6. **别名**：公开 id、raw、raw + `-max`（大小写不敏感）都映回 raw；有 `-max` 双胞胎时用 `-max`（`listedBy` 里有才算）；`req.model` 在转发前改好。
7. **回显归一**：只处理 2xx（含 201/202）且 `content-type` 为 JSON 或 `text/event-stream` 的响应；只改写其中**已存在的字符串** `model` 字段（顶层、`message.model`、`response.model`），不新增字段；命中 Trae CN 公开表时目标为公开 id，未命中或 Trae Global 时目标为本次请求的 model id；`[DONE]`、非 2xx 与其它 `content-type` 原样返回；改写 JSON 时删 `content-length` 与 `content-encoding`。
8. **outlasts 照来源规则**：`credits()` 里 `Math.max(0, Math.min(dated - lapsing, limit - used))`，无截止时间的包不计入；不要改回会把无截止时间包计入的旧算法。
9. **Trae Global 不动**：模型表与行为不精简、不改名；本地只看 `site.id === "trae-cn"` 的分支。agent-v3（图片上传、按 `task.session_id` 计费）与 v5 通道照来源保留。`importEntriesIn` / `importTraeAccounts` / `IMPORT_FROM` 只在 `_internal` 里留作内部导出，不接回 `auth`。
10. **安装与同步**：本仓库就是安装源（`magpie plugin add github:Johorion/magpie-trae-auth`，或在克隆目录执行 `magpie plugin add <本仓库目录>`）。发布流程：升 `package.json` 的 `version`（当前 `check.mjs` 要求形如 `0.2.<patch>-nas.<YYYYMMDD>-r<n>`）并更新 `CHANGELOG.md` → 跑 `npm test` 与 `npm run check` → 提交并 push 到 GitHub → 在 `magpie-eggs` 仓库运行 `npm run data`，只提交 `public/data` 下的产物（推送前先 `git pull --rebase`，不改站点源码）。改动过登录面或请求头时，再用 `node --test tests/nas-compat.test.mjs` 核对兼容面。
11. **图标**：`package.json` 的 `magpie.icon` 必须是与 `assets/trae-icon.png` 同图的 `data:image/png;base64` 图标（安装后 magpie 插件行显示 Trae 图标，与 magpie-eggs 目录一致）；`registry-entry.json` 的 `icon` 仍指向 `assets/trae-icon.png`；`assets/icon.svg` 只供 README 展示。`npm run check` 会校验 `magpie.icon` 的 data URI 形状。
12. **本地客户端只读且仅限签到**：`clientDevice()` / `clientProfiles()` / `clientAuth()` 只用于 Trae CN 签到时对齐本机 `Trae CN` / `TRAE SOLO CN` / `trae-cn` 的 `User/globalStorage/storage.json`，只提取 `userId` 与对应 `deviceId`。不得保存、使用或上传客户端 token，不得写回客户端文件，不得让它参与登录、续期或额度读取，也不要扩大扫描范围；相关事实必须与 README「本地客户端读取与隐私」及 NOTICE 保持一致。
