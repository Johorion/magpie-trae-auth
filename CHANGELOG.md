# 变更记录

magpie 的 Trae（Trae CN / Trae Global）供应商插件变更记录。

## 0.2.114-nas.20261230-r5 — 按官方 Trae CN 3.4.46 改为 PKCE 浏览器登录

**修复**

- 对齐官方 Trae CN 3.4.46 桌面端 `loginUrlBuilder`：`auth_from=trae`、`plugin_version=2.3.127174`、`x_app_version=3.4.46`，新增 `code_challenge` / `code_challenge_method=S256`、`loginScope=toc`、`doubao_passport=1`；设备交换版本与 `ideVersion` 同步为 `3.4.46`。
- 登录回调支持官方 3.4.46 的 `authCodeInfo`（含 `AuthCode`）；新增按官方流程用 `AuthCode + CodeVerifier` POST `/trae/api/v3/oauth/ExchangeToken`（带 DeviceInfo、IDEVersion），再 POST `/cloudide/api/v3/trae/GetUserInfo`（`x-cloudide-token`）读取账号并保存登录。
- 回调新增 `error_code` / `error_msg` 处理；旧的 `userJwt` / `refreshToken` 回调仍保留兼容。
- 新增 `tests/login-pkce.test.mjs` 覆盖授权 URL 参数和 `authCodeInfo` 换票流程。

**说明**

- 若 Trae 登录页提示“此账户存在风险，请联系 … 查询”，这是厂商账号侧的风控处置；插件已对齐官方登录协议，但无法解除账号级限制，需要按页面提示联系 Trae 官方。

**验证**

- 本地离线测试 25 pass / 0 fail；`node scripts/check.mjs` 输出 `CHECK_OK`。
- 用插件生成的官方授权 URL 请求 `https://www.trae.cn/authorization` 返回 200（标题 `Authorization | TRAE - The Real AI Engineer`）；`POST https://api.trae.cn/trae/api/v3/oauth/ExchangeToken` 可达（无效 AuthCode 返回 400/10101，不是 404）。

**未验证**

- 未用真实账号完成一次新的浏览器登录（需要人工扫码/验证码，且该账号当前有 Trae 登录页的风控提示）。

## 0.2.114-nas.20261230-r4 — 合并上游 0.2.114：恢复 v5 首通道 + agent task 4011 回退，修复工具调用与超长上下文

**修复**

- 合并 `magpie-community/plugins` `packages/trae` 0.2.114 运行时（`index.mjs`、`agentv3.mjs`、`v5bridge.mjs`、`v5template.json`、`opencode2.mjs`）：
  - Trae CN 对话先走 v5 `api/agent/v5/generate`（3.4.44 / `20261222`，AES-256-GCM 密封体、官方 `run_context` 模板）；v5 返回 `4011 access_rejected [U002]` 时自动回退 `create_agent_task`（`agentv3.mjs`）。新增 GUI 插件选项 `agent_v5`、`agent_v3`（默认都开）。
  - `agentv3.mjs` 的 `create_agent_task` 对 `available_tool_list` 补齐 16 个工具槽位（`__trae_client_tool_slot_N` 占位符，不再因工具少于 10 个被 4011 拒绝），`mcp_tool_list` / `mcp_tool_name` 正常携带客户端工具；`v3Parts` 丢弃占位符调用。
  - v5 支持 `ToolSearch` → `DeferExecuteTool` 工具回路、文本写出的工具调用、上下文续接与 `v5/stop` 取消；修复工具调用解析、`history_id_list`、usage、上下文过长（`400 context_length_exceeded`）等 0.2.94–0.2.114 修复。
  - `create_agent_task` 的 `user_input` 超过 256 KiB 上限时不再发送，v3 4011 被转换为 `400 context_length_exceeded`，提示客户端压缩上下文。
- 保留本仓库定制：Trae CN 22 条公开模型表、`api.id` raw 映射、1M/K 上下文、2xx 回显归一、按账号哈希的 `X-Device-*` 抗风控请求头、登录只保留两个浏览器入口（`auth_from=solo`，移除上游 `auth.import` / `auth.same`、企业 `auth_from=trae` 变更）、16 位/32 hex 新登录设备、`outlasts` 规则、图标与打包元数据。
- 删除已被取代的 `agentv5.mjs`（旧明文 v5 实现）、`agent_template.json` 及对应旧测试；相关功能由上游 `v5bridge.mjs` / `agentv3.mjs` 实现。`LICENSES/Apache-2.0.txt` 随上游第三方声明加入。
- `scripts/check.mjs`、`tests/repo-shape.test.mjs` 的版本规则放宽到 `0.2.<patch>-nas.<date>-r<n>`，文件清单同步。

**实测（2026-12-30，NAS magpie 网关 3425，真实账号）**

- 部署前发现 NAS 上 `trae-cn` 处于 `switched off`，已执行 `magpie provider on trae-cn` 启用（`signed in as JiangFuRen`，4 of 22 models）。
- `trae-cn/deepseek-v4.1-flash-1214` 非流式：HTTP 200，1.8s，返回 `OK`；流式：HTTP 200，1.4s。`usage.jsonl` 两次均记录 200。
- 离线：本仓库 `node --test "tests/**/*.test.mjs"` 23 pass / 0 fail，`node scripts/check.mjs` 输出 `CHECK_OK`，`node scripts/doctor.mjs` issues 为空；上游 0.2.114 原始测试（Bun）677 pass / 0 fail。

**未验证**

- 其他账号、其他模型与工具调用未逐一实测。

## 0.2.93-nas.20261230-r3 — README 对齐当前 agent 路径；README LOGO 换成官方 Trae 标志

**文档 / 图标**

- `README.md`：版本徽章与简介版本号更新；「亮点」「通道」「已知限制」「环境变量」改写为当前状态——Trae CN 对话走 `create_agent_task`（旧 `llm_utils_chat` / `api/agent/v5/generate` 已被 4011 `access_rejected [U002]` 拒绝），客户端工具经 `mcp_tool_list` 注册 + `ToolSearch` → `DeferExecuteTool` → OpenAI `tool_calls` 回传；补上 `MAGPIE_TRAE_AGENT` / `MAGPIE_TRAE_AGENT_INPUT_TOKENS` / `MAGPIE_TRAE_AGENT_MAX_BYTES` / `MAGPIE_TRAE_V5_INPUT_TOKENS` 环境变量。
- `assets/icon.svg`：换成 Trae 官方客户端的 `trae-logo.svg` 原样（深色圆角底 + 绿色框形双眼），与 `assets/trae-icon.png`、`package.json` 的 `magpie.icon`、`registry-entry.json` 的 `icon` 同一官方标志。
- 运行时代码（`index.mjs`、`v5bridge.mjs`、`agentv3.mjs`、`agent_template.json`、`v5template.json`）与 `0.2.93-nas.20261230-r2` 相同。

**未验证**

- README 图片在 GitHub 页面的渲染未截图核对；离线 `node scripts/check.mjs` 与 `node --test "tests/**/*.test.mjs"` 通过。

## 0.2.93-nas.20261230-r2 — 恢复 magpie.icon：安装后 magpie 插件行显示 Trae 图标

**修复**

- `package.json` 的 `magpie.icon` 设为 `assets/trae-icon.png`（512×512 官方 Trae 应用图标）的 `data:image/png;base64` 形式（与 `magpie-workbuddy-win` 等仓库同一写法）。此前 r2 起移除了 `magpie.icon`，magpie-eggs 目录页有图标（来自 `registry-entry.json` 的 `icon`），但安装到 magpie 后插件行回退为默认图标。现在两处用同一张图：eggs 目录与 magpie 运行时插件行一致。
- `scripts/check.mjs`、`tests/repo-shape.test.mjs`、`tests/nas-compat.test.mjs`：改为校验 `magpie.icon` 是 `data:image/png;base64` 图标（不再禁止）；README / AGENTS / NOTICE / PROVENANCE 的图标说明同步更新。
- 运行时代码与 `0.2.93-nas.20261230-r1` 完全相同（`create_agent_task` 通道 + 客户端工具回路）。

**未验证**

- magpie 客户端 GUI 的图标渲染未在桌面界面截图核对（仅核对 `package.json` 的 `magpie.icon` 字段与 `npm run check` / 离线测试通过）；`magpie-eggs` 重新生成的数据里该插件 `icon` 仍指向同一张图（哈希不变）。

## 0.2.93-nas.20261230-r1 — Trae CN 对话改走 create_agent_task（4011 兜底成为主路径），客户端工具回路可用

**修复**

- Trae 自 2026-12-30 起对旧 v5 通道（`POST api5-normal.mchost.guru/api/agent/v5/generate`，3.4.44 密封体）一律返回 `403 {"code":4011,"message":"access_rejected [U002]"}`，所有模型不可用。`v5bridge.mjs` 改用 `POST api5-normal.mchost.guru/api/agent/v3/create_agent_task` 的扁平 41 字段 body（新增 `agent_template.json`，模板与实现取自 `magpie-community/plugins` PR #3118 的 f1d259a，MIT；`agentv3.mjs` 同步到上游 0.2.109 的导出），AES-256-GCM 密封方式与 v5 相同。`MAGPIE_TRAE_AGENT=0` 可关回旧 v5 路径。
- 客户端工具（`tools`）随 `mcp_tool_list` / `mcp_tool_name` 以 deferred MCP 工具注册（`available_tool_list` 保持模板自带 109 个不变），模型经 `ToolSearch` → `DeferExecuteTool` 调用；`agentEvents` 把 `run_mcp` / `DeferExecuteTool` 还原成客户端声明的工具名与参数，回传 OpenAI 风格 `tool_calls`（`finish_reason: tool_calls`），客户端执行后以下一条 `tool` 消息带回。
- 按上游评审意见：`Read` / `Glob` 只在当前会话附件目录内、或客户端没声明同名工具时才由插件本地作答，其余回传客户端；工具名按族匹配（大小写、标点不敏感：bash / shell / shell_command / runcommand / …、read、glob、edit、write…），并按客户端 schema 重命名参数（如 `file_path` → `filePath`）；prompt 列出全部工具名（Trae 自带表没有的附参数名）；文本附件在大小上限检查前计入；`AGENT_TURN_TTL` 每帧续期。
- 登录、续期、额度、签到、模型表、`index.mjs` 未改。

**实测（2026-12-30，NAS magpie 网关 3425，真实账号）**

- 纯对话 / 流式：`deepseek-v4.1-flash-1214`、`glm-5.3-flashx`、`kimi-k3.2-flash`、`minimax-m4` 均 HTTP 200；流式 30 chunks `finish_reason: stop`。
- 工具：4 个模型声明 `get_weather` 均返回 `tool_calls get_weather {"city":"北京"}`，回填工具结果后 `finish_reason: stop` 并正确作答；声明 Claude Code 风格 `Read` / `Glob` / `Bash` 时分别回传 `Read{"file_path":…}`、`Glob{pattern,path}`、`Bash{command}`；声明 OpenCode 风格小写 `read(filePath)` / `bash(command)` 时回传 `read{"filePath":…}`。
- 离线：`node --test "tests/**/*.test.mjs"` 与 `node scripts/check.mjs` 通过。

**未验证 / 已知限制**

- Trae 的账号级 `4011 rate limit`（流内错误）仍在，部分账号会被限流，需网关换号重试。
- 个别账号 refresh token 被 Trae 拒绝时需重新登录（与本次改动无关）。
- 图片输入未在已勾选模型上验证；`create_agent_task` 端点本身不逐字流式返回正文。

## 0.2.93-nas.20261227-r2 — Trae CN 对话改走官方 3.4.44 的 v5 bridge，带工具可用

**修复**

- 新增 `v5bridge.mjs` 与 `v5template.json`（取自 `magpie-community/plugins` `packages/trae` 0.2.98，MIT）：Trae CN 对话按官方 3.4.44（20261222）客户端抓包格式走 `POST api5-normal.mchost.guru/api/agent/v5/generate` —— AES-256-GCM 密封体（`x-request-pin`/`x-requested-at`）、3.4.44/20261222 版本头、官方 `run_context` 完整模板；工具回路 `ToolSearch` → 返回客户端工具 schema 文本 → `DeferExecuteTool` → 映射回声明的工具调用。
- `index.mjs`：去掉旧的 `agentv5.mjs` 通道（明文 JSON、3.4.38 头、capabilities 只发三项）与 `onV5`/`V5_HOLD`；对话循环换成 0.2.98 的 v5 主路径：trae-cn 且模型列表含 `solo_agent` 时先试 `solo_agent`，v5 报 500 `5900000` 换下一个 function，404 回退 v3 `llm_utils_chat`，并保留本仓库的 `traeEchoPublic` 回显归一。原 `0.2.93-nas.20261227-r1` 的 metadata 挂载检查只留在旧 `agentv5.mjs`（不再被加载）。
- 保留本仓库原有登录面（仅两个浏览器登录、16/32 设备、`auth_from=solo`）与 `ideHeaders` 抗风控请求头，未跟随 0.2.98 改登录/请求头。

**实测（2026-12-27 17:10 CST，本机 Node 直连真实接口）**

- 账号 `trae-cn#x93apb`、模型 `deepseek-v4.1-flash-1214`（显示名 `deepseek-v4.1-flash-1214`）、带 `get_weather` 工具，`fn=solo_agent`：HTTP 200 `text/event-stream`，`v5log: round 1: ToolSearch ToolSearch -> 1 result(s)`，输出 `tool_calls: get_weather {"city":"北京"}`，`finish_reason: tool_calls`，usage 3140/147/3287。即 issue #1 的场景（deepseek + tools + v5）已跑通。
- 另外 3 个账号（`trae-cn`、`trae-cn#9fu4e7`、`trae-cn#93c3e8`）同一请求收到流内 `4011 rate limit`（账号被限流，非协议问题）。
- 离线：`node --test "tests/**/*.test.mjs"` 38/38 通过；`scripts/check.mjs` `CHECK_OK`；`scripts/doctor.mjs` `issues: []`。
- 未做：未部署到 NAS，未用真实 magpie 3425 网关做最终实发。

## 0.2.93-nas.20261227-r1 — v5 没挂上 MCP 工具时立即报错，不再空转续跑

**修复**

- `agentv5.mjs`：读取一轮 v5 的 `metadata` 事件里的 `allowed_tool_names` / `allowed_deferred_tool_names`。当模型只调了 Trae 自己的 `ToolSearch` / `DeferExecuteTool`，而这份列表里没有任何本次请求带的工具（例如 `deepseek-v4.1-flash-1214`、`qwen3.8-flash` 走 `solo_agent` 时上游只给 `["ToolSearch"]`，`run_context.capabilities` 没有挂上）时，直接返回明确错误 `Trae's v5 channel did not mount the request's tools (upstream allowed: ...)`，不再拿 `tool_results` 续跑两轮后报含糊的 `Trae's v5 channel asked for an internal tool and the continued turn was not answered`。
- 工具已挂上（metadata 里列出了请求的 `mcp_client_*` 工具）时，续跑逻辑与之前一致。
- 测试：`tests/agentv5.test.mjs` 新增 2 项（未挂工具立即报错不续跑；已挂工具照常续跑），共 38 项通过。

**影响**

- 只改 `agentv5.mjs` 与测试；`index.mjs`、登录方式、请求头、模型表与其他通道未改。
- 复现与定位：带工具的 v5 请求，`kimi-k3.2-flash` / `glm-5.3`（`solo_agent_lite`）的 metadata `allowed_tool_names=["mcp_client_get_weather"]`，模型直接调工具正常；`deepseek-v4.1-flash-1214`（`solo_agent` / `solo_agent_remote`）与 `qwen3.8-flash`（`solo_agent_remote`）的 `allowed_tool_names=["ToolSearch"]`，模型只能反复调 `ToolSearch`，续跑 2 轮后触发 issue #1 的报错。纯文本 v5 请求对这两个模型正常。

**未验证**

- 改动后的插件未部署到 NAS，未用真实 magpie 请求复验新报错文案；直连 v5 的复现脚本在本机 `D:\DevCache\temp\nas_v5_loader_probe.py`。

## 0.2.93-nas.20261226-r2 — 恢复 magpie 默认插件图标

**修复**

- 移除 `package.json` 中的 `magpie.icon`。`0.2.93-nas.20261226-r1` 设置的自绘图标覆盖了 magpie 原本显示的默认插件图标；移除该字段后，恢复 magpie 默认插件图标。`magpie.name: "Trae"` 与 `magpie.maxConcurrency: 3` 保持不变。
- `assets/icon.svg` 仅保留为 README 顶部 LOGO，不再作为运行时图标。
- 自检与体检改为校验不得设置 `magpie.icon`，仓库结构测试同步更新；兼容性测试新增清单回归断言，确认 `magpie` 中没有 `icon`，且 `maxConcurrency` 仍为 3。
- `package.json` 的版本号更新为 `0.2.93-nas.20261226-r2`。
- 公开展示与文档：补充 `magpie.summary` 中英文摘要与 `opencode-auth` 关键词；把 README 重写为面向公开用户的介绍，并修正版本/请求头说明、重试与签到语义、v5 失败行为及回显归一的适用条件；新增「本地客户端读取与隐私」说明；新增 `THIRD_PARTY_NOTICES.md` 记录所参考或改写的 MIT 开源项目及其许可全文；整理 CHANGELOG、NOTICE、PROVENANCE、AGENTS、协议与错误码文档。
- 目录展示图标：`assets/trae-icon.png` 加入官方 Trae 应用图标（512×512），`registry-entry.json` 的 `icon` 指向它，供 magpie-eggs 等插件目录显示；`package.json` 仍不设置 `magpie.icon`，magpie 运行时图标不变。

**影响**

- `index.mjs`、`agentv3.mjs`、`agentv5.mjs`、`opencode.mjs`、`opencode2.mjs` 与 `0.2.93-nas.20261226-r1` 一致；登录方式、抗风控请求头、22 条公开模型、agent-v3 任务、v5 通道和额度逻辑均未改变。

**验证**

- 36 项离线测试全部通过；`scripts/check.mjs` 输出 `CHECK_OK`；`scripts/doctor.mjs` 报告 `issues: []`。
- 运行时不再返回自绘图标。若界面仍显示缓存图标，刷新页面即可。

**未验证**

- 本版只调整插件清单、文档和测试，未使用真实 Trae 账号复验聊天请求。

## 0.2.93-nas.20261226-r1 — 保留 0.2.71 登录与抗风控请求头，合入 0.2.93 对话改进

**主要变更**

- 对话核心升级到 0.2.93，并合入 `0.2.93-local.20261226-r1` 的改动；登录方式和抗风控请求头继续沿用 0.2.71 方案，避免升级改变登录与请求特征。
- 对话能力：Trae CN 22 条公开模型表与 1M/K 上下文规则、2xx 回显归一、agent-v3 任务通道（0.2.83–0.2.93）、v5 generate 第三通道、针对 4011 长拒绝返回 429 + `Retry-After: 1800`（0.2.72）、未得到回答时的有限重试（默认最多 3 次）与流式首包/静默超时（0.2.74）、`outlasts` 与额度记账修正（0.2.75 / 0.2.76 / 0.2.82 / 0.2.91）、OpenCode 2.x `wrapFetch` 修正，以及 0.2.77–0.2.87 的错误与续期标记修正。
- 登录：`newDevice()` 保持 Trae CN 16 位数字 ID + 32 位十六进制 machine id（Trae Global 为 19 位 + 32 位）；`browserSignIn()` 的 `auth_from` 固定为 `"solo"`；`auth` 仅暴露两个浏览器登录方法，不挂载 `import` / `importFrom` / `importFroms` / `same`。账号导入相关函数只在内部保留，不向宿主暴露。
- 会话侧设备兜底：`chatDevice()` 和 `oldShape()` 仅用于 Trae CN 的 4011 兜底、agent 任务与 v5 通道，不改写已保存的凭据，也不影响续期或登录设备。
- 登录参数与抗风控请求头：`deviceExchange.as[1].version` 与 `ideVersion` 为 `3.4.32`，`ideVersionCode` 为 `20250325`（用于授权页与设备交换；Trae Global 为 `3.5.51` / `20260401`）。模型对话的主请求头使用 SOLO 客户端 `0.1.69` / `20260917`（仅 Trae CN IDE 独有模型使用 `3.4.30` / `20261201`），agent-v3 任务使用 `3.4.38` / `20261124`，v5 generate 使用 `3.4.38` / `20261216`。`ideHeaders()` 包含 `encDevice`、`cleanModel`、`WINDOWS_CPUS`、`deviceProfile` 和随机 `traceparent`，输出 URL 编码后的 `X-Device-Id`、`X-Machine-Id`、`X-Device-Cpu`、`X-Device-Brand`、`X-Device-Type`、`X-Os-Version`，OS 版本为 `10.0.22631`。
- 分发信息：包名为 `magpie-trae-auth`，版本更新为 `0.2.93-nas.20261226-r1`，`magpie.maxConcurrency` 为 3；随包文档、注册信息、自检与仓库结构测试同步更新。

**验证**

- 新增 6 项兼容性测试，覆盖登录设备形状、`chatDevice` 派生、`auth` 方法面（不含导入和 `same`）、授权参数、抗风控请求头和编码/清洗函数。
- 35 项离线测试全部通过；`scripts/check.mjs` 输出 `CHECK_OK`；`node --check index.mjs` 通过。

**未验证**

- 该版本未使用真实 Trae 账号实发请求，登录、对话通道、图片上传和 v5 续跑均未实测，需以真实使用结果为准。

## 0.2.93-local.20261226-r1 — 新增 Trae CN v5 generate 第三通道

**背景与主要变更**

- 2026-12-21 起，Trae CN 对部分个人账号同时拒绝 `llm_utils_chat` 与 agent 任务 `create_agent_task`，返回 HTTP 403 `{"code":4011,"message":"access_rejected [U002]"}`，而额度页和模型列表仍正常。为此新增 `POST /api/agent/v5/generate` 通道（请求头 `X-Harness: true`），接入 `agentv5.mjs` 与 `index.mjs`。
- 请求体使用明文 JSON，包含 `turn`、`input.user_message.messages`、`run_context.agent`、`run_context.base_render_context.raw_rules` 和 `run_context.capabilities`；工具以 `mcp_client_<safe>` 名称挂载。请求与事件格式参照 `shuishuipingan/trae2api-hub` 的 `trae_v5.py`（MIT）及实际测试结果。
- 兜底顺序：优先 `llm_utils_chat`；Trae CN 个人账号被 4011 拒绝时先尝试 agent 任务；若任务未能成功给出响应（包括同样返回 4011），再尝试 v5 generate。v5 成功一次后，该账号在 1 小时（`V5_HOLD`）内优先使用 v5；若本次 v5 明确失败，则取消该账号的优先标记并直接返回本次 v5 的错误，不回退为 4011 的 429 重试，下一条请求重新走常规通道。若 v5 根本无法发起（返回 `null`），本次请求直接继续原有通道。
- agent 类型：默认 `solo_agent_lite`；`glm-5v-turbo`、`doubao-seed-2.2-turbo` 带工具时使用 `solo_agent`；遇到 HTTP 400/500 时改用 `solo_agent` 重试一次。
- 工具与事件：`v5Tools` 把 OpenAI 工具转换为 `available_tool_list`、`mcp_tool_names` 和 `mcp_tools`（server 为 `client`；工具名安全化，冲突加后缀，超过 48 字符时截断并带 SHA-1 摘要）。回包中的 `mcp_client_*`、裸名或 `run_mcp` 信封均还原为调用方声明的工具名。`v5Parts` 解析 `reasoning_delta`、`output_text_delta`、`tool_call_delta`（按 key 拼接 JSON 片段）、`token_usage`、`request_completion` 和 `error`。
- 加载器续跑：若模型在一轮中只返回 `ToolSearch` / `DeferExecuteTool` 而没有正文，会携带 `context_id`、`history_id_list` 和工具结果在同一 v5 会话续问，最多 2 轮。
- 分发与测试：`agentv5.mjs` 加入包文件、自检必需项与仓库结构测试；新增 13 项测试，覆盖请求头、工具映射、agent 类型选择、请求体、事件解析、参数片段拼接、`run_mcp` 解包、错误分支、加载器续跑与续跑请求体。

**验证**

- 29 项离线测试全部通过；`scripts/check.mjs` 输出 `CHECK_OK`。
- 实发 `trae-cn/kimi-k3.2-flash`：非流式返回 200 且正文正确，流式返回 200（`finish=stop`）；`trae-cn/glm-5.3`、`minimax-m4`、`deepseek-v4.1-flash-1214` 的纯文本请求返回 200；`trae-cn/kimi-k3.2-flash` 带工具时返回 `get_weather`（`finish=tool_calls`，参数合法）。
- `deepseek-v4.1-flash-1214` 带工具时约 4 秒返回明确错误，不再等待约 38 秒后返回 429。
- v5 直连探测：22 个公开模型中 19 个带工具可用，其中 17 个使用 `solo_agent_lite`，`glm-5v-turbo`、`doubao-seed-2.2-turbo` 使用 `solo_agent`。

**未验证**

- `glm-5v-turbo`、`doubao-seed-2.2-turbo` 仅完成 v5 直连验证，未经过完整插件链路；`qwen3-coder` 在 v5 直连返回 500。`deepseek-v4.1-flash-1214`、`qwen3.8-flash` 在 v5 带工具时不会挂载调用方工具，仅能纯文本使用。
- 图片上传（`image_id`）和多轮会话续跑（`context_id` + 非空 `history_id_list`）未实发验证；当前每轮按全新会话整段重发。`reasoning_effort` 在 v5 上的效果尚未对比。

## 0.2.93-local.20261224-r2 — 独立插件分发与文档整理

**主要变更**

- 将插件定位为可独立维护、独立安装的完整 magpie 插件，可直接从 Git 仓库安装，不再依赖 npm 包与二次改写；社区 `0.2.93` 包仅作为来源记录。
- README 与随包文档统一为独立插件说明，补充安装方式、登录、22 条公开模型表、命名与上下文徽章规则、插件选项（环境变量）、额度说明和已知限制。来源与许可信息单独归档，插件描述同步更新。
- 运行时代码与 `0.2.93-local.20261224-r1` 相同；公开模型表、命名、1M/K 上下文、请求别名、2xx 回显归一、`credits` / `outlasts` 规则均无行为变化。

## 0.2.93-local.20261224-r1 — 首个版本：Trae CN 22 条公开模型表与回显归一

**主要变更**

- 首个独立插件版本，来源为 `@magpie-community/opencode-trae-auth` 0.2.93。Trae CN 提供 22 条公开模型：每个厂商、每个系列保留最新或旗舰型号；同代有 `-max` 双胞胎时选上下文更大的版本；不展示内部代理、自动路由、顾问条目以及上下文分档。模型目录为空时保持原样。
- 命名与请求映射：公开 ID 为干净的 slug，带版本、不含厂商前缀；`api.id` 保留原始 `config_name`（含 `-max`）；显示名带版本或变体，不含厂商前缀和括号，去掉标点后包含公开 ID 的字母数字串。公开 ID、原始 ID、原始 ID + `-max`（不区分大小写）都会映射回 Trae 服务端原始 ID；存在 `-max` 双胞胎时优先使用 `-max`。
- 上下文与标签：上下文 ≥ 1,000,000 时写为 `limit.context = 1,000,000` 且不设置 `tag`；小于 1M 时保留真实值，并设置 `tag = round(ctx / 1000) + "K"`；上下文未知时两者均不设置。
- 回显归一：所有 2xx 响应（含 201/202）中的 `model` 统一为请求使用的公开 ID，覆盖非流式 JSON、SSE 每条 `data:` 帧、收尾 usage 帧以及 `message.model` / `response.model`；非 2xx 响应原样透传。改写 JSON 时移除旧的 `content-length` 与 `content-encoding`。
- 额度与既有能力：`outlasts` 沿用来源版本 0.2.92 起的规则（无截止时间的额度包不计入）；保留来源中的账号导入相关实现，以及 agent-v3 的图片上传和按 `task.session_id` 计费。
- 工程配套：补齐插件清单、图标资产、协议与错误码文档、许可与来源记录、自检/体检/探测脚本、离线测试及仓库结构测试。

**验证**

- 离线测试覆盖 22 条公开模型表的命名、上下文、`-max` 优先、请求别名、JSON 与 SSE 回显、非 2xx 原样透传，以及 `credits()` 的 `outlasts` 规则（无截止时间的包不计入、扣除已用量、上限为 `limit - used`、单包为 0）；全部通过，`scripts/check.mjs` 输出 `CHECK_OK`，`scripts/doctor.mjs` 返回 ok。
- 从仓库目录安装并重载后，`provider refresh trae-cn` 输出 `4/22`，额度查询结果包含 `outlasts`；实发 `trae-cn/deepseek-v4.1-flash-1214` 的非流式与流式请求均返回 200。

**未验证**

- 完整插件链路中，响应 `model` 会由宿主写成请求串，因此回显归一的差异在该链路不可见，相关行为由离线测试与代码覆盖。
- magpie 界面未做目视检查；agent-v3 新路径（图片上传、按 `task.session_id` 计费）未单独实发；来源项目的 `bun:test` 套件未在本仓库运行；企业席位与付费套餐未全量验证。
