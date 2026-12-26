<div align="center">

<img src="assets/icon.svg" width="112" alt="Trae">

# Trae for magpie

### 把 Trae CN（trae.cn）和 Trae Global（trae.ai）接进 magpie：Trae 自己的浏览器登录、22 条干净的公开模型表、1M/K 上下文徽章、回显归一，以及 4011 时自动切换的 agent 任务与 v5 generate 双通道。

[![version](https://img.shields.io/badge/version-0.2.93--nas--r2-111111)](CHANGELOG.md)
[![providers](https://img.shields.io/badge/providers-2-2f81f7)](#通道)
[![models](https://img.shields.io/badge/models-22%20public%20(Trae%20CN)-6ea8fe)](#模型目录)
[![license](https://img.shields.io/badge/license-MIT-111111)](LICENSE)

<sub>非官方插件 · 社区增强版 · 来源与许可见 <a href="NOTICE.md">NOTICE</a> / <a href="PROVENANCE.md">PROVENANCE</a> · 原作者 <a href="https://github.com/Zey0829">Zey0829</a></sub>

</div>

---

**一句话：** 在 magpie 里用 Trae 的账号和额度，像官方 IDE 一样登录、像 Trae 自己的客户端一样发请求；账号被 4011 风控时不必手动折腾，插件会依次尝试 `llm_utils_chat` → agent 任务 → v5 generate，哪条通用哪条。

本仓库是 Trae（Trae CN + Trae Global）的 magpie / OpenCode 供应商插件社区增强版，包名 `magpie-trae-auth`，本版版本号 `0.2.93-nas.20261226-r2`。它整理自 `magpie-provider-Zey/magpie-trae-auth` `0.2.93-local.20261226-r1`，并保留了更早 0.2.71 版本经实测的登录流程与对齐官方客户端的设备指纹（详见 [PROVENANCE.md](PROVENANCE.md)）。不跟随上游自动更新，安装以本仓库为准。

> 非官方插件，与 Trae / ByteDance 没有隶属或合作关系。协议随时可能变化，使用风险自负。

## 亮点

- **两个供应商，一套实现**：Trae CN（`trae-cn`）与 Trae Global（`trae-global`），各自浏览器登录，免费账号也能用。
- **22 条公开模型表（Trae CN）**：干净公开 id、统一显示名、1M/K 上下文徽章，隐藏内部代理 / 自动 / 顾问条目；旧的 raw id 仍可当别名请求。
- **4011 三重通道**：`POST /api/agent/v3/llm_utils_chat` 被拒 → 加密的 agent 任务 `/api/agent/v3/create_agent_task` → 明文 v5 `/api/agent/v5/generate`。v5 成功一次后该账号 1 小时内优先走 v5，失败立刻回退。
- **像官方客户端一样的请求头指纹**：设备值 URL 编码、按账号哈希固定 CPU/OS、`X-Device-Id`/`X-Machine-Id`/`X-Device-Cpu`/`X-Device-Brand`/`X-Device-Type`/`X-Os-Version`、随机 `traceparent`、IDE `3.4.32` / `20250325`。
- **登录方式保持原样**：只有个人/企业两个浏览器登录入口，不保存账号密码，不提供文件导入；新登录设备 16 位数字 id + 32 hex machine id（Global 19 + 32）。
- **流式健壮性**：失败重试最多 3 次（400/1200ms + 抖动），首包等待 300s、流内静默 120s 可调，断流不会永远挂住。
- **额度看得懂**：`outlasts` 显示最早到期那批之后仍然有效的积分；积分用尽返回 429 并带下一个北京时间 0 点的 `resets_at`；每日签到卡片按设备显示。
- **回显归一**：2xx 响应的 `model` 一律改回请求时的公开 id（JSON / SSE 每一帧 / usage 帧 / 嵌套字段），非 2xx 原样透传。

## 通道

| Provider id | 登录到 | 端点 |
|---|---|---|
| `trae-cn` | Trae CN（trae.cn） | `api.trae.cn`（登录、额度、签到）、`trae-api-cn.mchost.guru`（模型列表与对话 `llm_utils_chat`）、`api5-normal.mchost.guru`（结算与任务）、`console.enterprise.trae.cn`（企业席位） |
| `trae-global` | Trae 国际版（trae.ai） | `growsg-normal.trae.ai`（登录）、`coresg-normal.trae.ai`（SG 模型）/ `coreva-normal.trae.ai`（US 模型）、`api-sg-central.trae.ai` / `api-us-east.trae.ai`（用量） |

- 对话首选 IDE agent 的 `/api/agent/v3/llm_utils_chat`（Trae 自己的 SSE 事件）；Trae CN 账号被 4011 拒绝时，改用 agent-v3 任务 `/api/agent/v3/create_agent_task`（`agentv3.mjs`，请求体 AES-256-GCM 加密，图片先上传）；任务也被 4011 拒绝时再用 v5 generate `/api/agent/v5/generate`（`agentv5.mjs`，明文 JSON、`X-Harness: true`、工具以 MCP capabilities 挂载），成功一次后该账号 1 小时内优先走 v5。
- 模型列表来自账号自己的 `/api/ide/v1/batch_get_detail_param`（失败时用 `/api/ide/v1/get_detail_param`），按套餐过滤；Trae CN 3.4.x IDE 的 `builder_v3` / `builder` 列表也会问一次。
- 每日签到走 `/trae/api/v2/ug/checkin_credits/status` 与 `/claim`，只读看签到卡片；签到归属看设备，同一台机器一天只有第一个签到的账号能拿。
- 额度/积分：消费者账号读 Credits 页（`credits()`），企业席位读控制台用量；Trae Global 读美元账单，不做本地精简或改名。

## 登录

在 magpie 的供应商列表里选 **Trae CN** 或 **Trae Global**，按提示用浏览器登录 Trae 账号；企业账号走控制台的浏览器登录。登录方式和 Trae IDE 自己的授权页一致，不保存账号密码。

- 只有两个浏览器登录入口：`Trae CN account (browser)`、`Trae CN enterprise account (browser)`（Global 同理）。
- 授权页 `auth_from=solo`、`client_id=ono9krqynydwx5`、IDE 版本号 `3.4.32` / `20250325`；回环回调 `http://127.0.0.1:<port>/authorize`。
- Trae CN 新登录设备为 16 位数字 `device_id` + 32 hex `machine_id`，并生成 ECDSA P-256 设备密钥用于绑定续期；Trae Global 为 19 位 + 32 hex。
- 4011 时的 `chatDevice()`（15 位数字 + 64 hex）只用于对话侧兜底、agent 任务与 v5 通道，不写回、不改已存凭据或续期设备。
- 不提供 `auth.import`（从文件导入账号）或 `auth.same`（按 uid 合并登录）。

## 模型目录（Trae CN 公开表，22 条）

规则：每个厂商 × 系列只留最新/旗舰、同代取上下文最大的那一档（Trae 列出 `-max` 双胞胎时用 `-max`，否则用本体）；内部代理/自动/顾问条目（`*-auto`、`*_advisor`、`search_agent_*`、`*_subagent*`、`aquila`、`sagitta`、上下文分档 350K–500K 等）不露出。

| 公开 id | 显示名 | 上游 raw（`api.id`） | 上下文 |
|---|---|---|---|
| `deepseek-v4.1-flash-1214` | DeepSeek V4.1 Flash 1214 | `deepseek-v4.1-flash-1214-max` | 1M（1,000,000） |
| `deepseek-v4-pro` | DeepSeek V4 Pro | `DeepSeek-V4-Pro-max` | 1M（1,000,000） |
| `glm-5.3` | GLM-5.3 | `glm-5.3-max` | 1M（1,000,000） |
| `glm-5.3-flash` | GLM-5.3-Flash | `glm-5.3-flash-max` | 1M（1,000,000） |
| `glm-5.3-flashx` | GLM-5.3-FlashX | `glm-5.3-flashx-max` | 1M（1,000,000） |
| `glm-5v-turbo` | GLM-5V-Turbo | `glm-5v-turbo` | 200,000（`200K`） |
| `kimi-k3` | Kimi-K3 | `kimi-k3-max` | 1M（1,000,000） |
| `kimi-k3.2-flash` | Kimi-K3.2-Flash | `kimi-k3.2-flash-max` | 1M（1,000,000） |
| `kimi-k2.7-code` | Kimi-K2.7-Code | `kimi-k2.7-code` | 200,000（`200K`） |
| `minimax-m4` | MiniMax-M4 | `minimax-m4-max` | 1M（1,000,000） |
| `minimax-m3.1-flash` | MiniMax-M3.1-Flash | `minimax-m3.1-flash-max` | 1M（1,000,000） |
| `qwen3.8-max` | Qwen3.8-Max | `qwen3.8-max-max` | 1M（1,000,000） |
| `qwen3.8-flash` | Qwen3.8-Flash | `qwen3.8-flash-max` | 1M（1,000,000） |
| `qwen-3.7-plus` | Qwen3.7-Plus | `qwen-3.7-plus-max` | 1M（1,000,000） |
| `qwen3-coder` | Qwen3-Coder-Next | `qwen3-coder` | 116,000（`116K`） |
| `doubao-seed-2.1-pro` | Doubao Seed 2.1 Pro | `Doubao-Seed-2.1-Pro-max` | 1M（1,000,000） |
| `doubao-seed-2.2-turbo` | Doubao Seed 2.2 Turbo | `doubao-seed-2.2-turbo` | 256,000（`256K`） |
| `doubao-seed-evolving` | Doubao Seed Evolving | `Doubao-Seed-Evolving-max` | 1M（1,000,000） |
| `doubao-seed-code` | Doubao Seed Code | `Doubao-Seed-Code` | 256,000（`256K`） |
| `mimo-v2.6-pro` | MiMo-V2.6-Pro | `mimo-v2.6-pro-max` | 981,504（`982K`） |
| `mimo-v2.6-flash` | MiMo-V2.6-Flash | `mimo-v2.6-flash-max` | 981,504（`982K`） |
| `step-5-preview` | Step 5 Preview | `step-5-preview-max` | 1M（1,000,000） |

### 规则

- **公开 id**：干净 slug、带版本、无厂商前缀；`api.id` 留 Trae 的 raw config_name（含 `-max`）。模型表在 `index.mjs` 的 `TRAE_CN_KEEP` 里按这个顺序列，Trae 账号目录里没列出的那一条不会出现。
- **显示名**：模型名 + 版本/变体，不带厂商前缀和括号；去标点小写后包含公开 id 的字母数字串。
- **上下文**：真实上下文 ≥ 1,000,000 一律写 `limit.context = 1_000_000`（显示 1M），不写上下文 tag；< 1,000,000 保留真实值并写 `tag = Math.round(context / 1000) + "K"`；未知不写 `limit`、不写 tag、不猜。
- **请求别名**：公开 id、raw config_name、raw `-max` id（大小写不敏感）都映到同一个上游内部 id；转发前换成 raw（有 `-max` 双胞胎时用 `-max`）。
- **回显**：所有 2xx 响应（含 201/202）的 `model` 归一成请求的公开 id——非流式 JSON、SSE 每条 `data:` 帧、收尾 usage 帧；改 `message.model` / `response.model` 两处嵌套；非 2xx 原样透传。
- **Trae Global**：模型表与行为照原实现，不做精简与改名。

## 插件选项

`package.json` 的 `magpie.options` 未声明选项，GUI 里没有开关。可调项只有 magpie 进程的环境变量（改后重启 magpie 生效）：

| 环境变量 | 默认 | 说明 |
|---|---|---|
| `MAGPIE_TRAE_ASK_TRIES` | `3` | 单个请求失败时的尝试次数（≥ 1；1 关闭重试） |
| `MAGPIE_TRAE_STREAM_HEAD_MS` | `300000` | 等流式首个事件的超时（毫秒；`0` 关掉） |
| `MAGPIE_TRAE_STREAM_IDLE_MS` | `120000` | 流开始后两段事件之间允许的最长静默（毫秒；`0` 关掉） |
| `MAGPIE_TRAE_DEBUG` | 空（关） | `1` 时把每次对话请求的 URL 与去内容的形状摘要写到 stderr（`app.log`）；不写请求头与令牌 |
| `TRAE_USAGE_API_HOST` | 站点默认结算 host | 覆盖结算查询 host（一般不用） |
| `MAGPIE_TRAE_SESSION_SALT` | `~/.config/magpie/trae-session-salt` | 会话盐文件路径；文件不存在时自建，坏文件会被忽略 |

## 额度说明

- 消费者账号的额度按 Credits 窗口返回：`used` / `limit` / `runsOut` / `runsOutAt`；企业席位读控制台用量。
- `outlasts` 是「最早到期那批之后仍然有效的积分」，窗口里只在 `round(outlasts) > 0` 时出现，算法 `max(0, min(dated − lapsing, limit − used))`：`dated` 是有可读截止时间、仍有余额、未到期包的剩余之和；`lapsing` 是最早到期那批的剩余；**没有截止时间的包不计入**，`runsOutAt` 也只看有截止时间的包。
- 额度用尽返回 429（Trae 业务码 4008）；同日积分页已空时错误里带 `resets_at`（下一个北京时间 0 点）。
- 每日签到按设备算：同一台机器一天只有第一个签到的账号能拿到，其余账号得到「本设备今日不可签 / 已签」（不是失败）。
- 积分过期后不会退回，凭证与账号数据只存在 magpie 自己的配置目录。

## 安装

从 GitHub 安装：

```sh
magpie plugin add github:Johorion/magpie-trae-auth
magpie provider refresh trae-cn
```

或克隆后从本地目录安装（改代码直接生效，不经过 npm）：

```sh
git clone https://github.com/Johorion/magpie-trae-auth.git
magpie plugin add ./magpie-trae-auth
magpie provider refresh trae-cn
```

装好后在供应商列表里选 **Trae CN** 或 **Trae Global** 登录，`magpie plugin list` 里能看到两个 provider。更新时 `git pull` 后执行 `magpie plugin off github:Johorion/magpie-trae-auth && magpie plugin on github:Johorion/magpie-trae-auth`（或重载/重启 magpie）。

> 运行时插件图标不使用 `magpie.icon`（沿用 magpie 默认图标）；仓库里的 `assets/icon.svg` 仅作本 README 顶部 LOGO。

## 测试

在插件根目录运行（离线，不联网、不读凭据）：

```sh
npm test         # node --test：离线测试（36 项）
npm run check    # 形状 / 规则 / 文档事实检查，输出 CHECK_OK
npm run doctor   # 离线只读体检，输出 JSON
npm run probe    # 默认 dry-run；--live 才读本机 magpie 3426 shim 的 /v1/models
```

## 已知限制

- 公开表是手写的，Trae 新出模型不会自动出现在表里；需要人工核对 `TRAE_CN_KEEP` 与目录是否对得上（见 [CHANGELOG.md](CHANGELOG.md)）。
- `llm_utils_chat` 对某些 Trae CN 账号恒定回 4011，此时走 agent-v3 任务；两条都被 4011 拒绝时走 v5 generate，三条路的工具调用与流式事件形状不同，极端工具参数仍可能出现上游拒绝。
- v5 generate 的 agent 类型按模型选择：默认 `solo_agent_lite`，`glm-5v-turbo`、`doubao-seed-2.2-turbo` 带工具时用 `solo_agent`，HTTP 400/500 时改 `solo_agent` 重试一次。`deepseek-v4.1-flash-1214` 与 `qwen3.8-flash` 在 v5 上不挂调用方工具（带工具时会回错误，纯文本对话可用），`qwen3-coder` 在 v5 上回 500。
- 宿主 shim 会把响应的 `model` 统一写成请求的字符串，所以回显归一在那种入口看不出差别；它由 `tests/` 的离线断言和 `index.mjs` 证明。
- 企业席位、付费套餐的模型可见性按控制台接口的形状实现，未在全部套餐上验证；企业登录 URL 仍发 `auth_from=solo`，迁移到 DoubaoTeam/DoubaoFlagship 的企业席位若被授权页拒绝，需要把 `browserSignIn` 那处改成 `enterprise ? "trae" : "solo"`。
- 协议、端点与业务码可能随 Trae 客户端升级变化（完整列表见 [ERROR-CODES.md](ERROR-CODES.md) 与 [docs/protocol.md](docs/protocol.md)）。
- 只做了离线测试；离线通过不代表每个真实账号、每个企业席位或每个模型组合都能通过，遇到问题请带上 `MAGPIE_TRAE_DEBUG=1` 日志反馈（日志不含令牌）。

## 版本说明

- **`0.2.93-nas.20261226-r2`（当前）**：从清单移除 `magpie.icon` 恢复 magpie 默认插件图标；其余与 r1 相同。
- **`0.2.93-nas.20261226-r1`**：带 Trae CN 22 条公开模型表、回显归一、agent-v3 任务通道（含图片上传、按 `task.session_id` 计费）、v5 generate 第三通道（含 `ToolSearch`/`DeferExecuteTool` 内部加载器续跑）、4011 长拒绝识别、重试与流超时、`outlasts` 等额度修正；保留 0.2.71 的浏览器登录与抗风控请求头。
- **明确不提供**：`auth.import` / `auth.same` 登录入口；企业 `auth_from=trae`；新登录 15/64 设备。`chatDevice()` 派生的 15 位 + 64 hex 只用于对话侧。
- 详细逐版本记录见 [CHANGELOG.md](CHANGELOG.md)，来源与许可见 [NOTICE.md](NOTICE.md) / [PROVENANCE.md](PROVENANCE.md)。

## 目录结构

| 路径 | 内容 |
|---|---|
| `index.mjs` | 插件主体：钩子、登录、模型列表、对话转发、credits/outlasts、checkin、公开模型表、回显归一、抗风控 `ideHeaders` |
| `agentv3.mjs` | Trae CN agent-v3 任务：请求体 AES-256-GCM 加密、图片上传、SSE 事件转 parts |
| `agentv5.mjs` | Trae CN v5 generate 通道：明文请求体、工具 capabilities、SSE 事件与内部加载器续跑 |
| `opencode.mjs` / `opencode2.mjs` | OpenCode 1.x / 2.x 入口 |
| `assets/icon.svg` | README 顶部 LOGO 图（仅文档展示；运行时沿用 magpie 默认图标） |
| `docs/protocol.md` | 端点、模型列表、错误码与 credits 规则 |
| `scripts/` | `check.mjs`、`doctor.mjs`、`probe-live.mjs` |
| `tests/` | 离线测试（公开表、上下文、回显、credits/outlasts、v5 通道、NAS 兼容面） |
| `README.upstream.md` | 上游 0.2.93 README 原样存档 |

## 许可

MIT，见 [LICENSE](LICENSE)。来源与致谢见 [NOTICE.md](NOTICE.md) 与 [PROVENANCE.md](PROVENANCE.md)。
