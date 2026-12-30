# Trae 协议事实与插件规则

适用版本：`magpie-trae-auth` `0.2.114-nas.20261230-r4`；provider id：`trae-cn`、`trae-global`。

来源记录：`@magpie-community/opencode-trae-auth` 0.2.93 的 `index.mjs` / `agentv3.mjs` 注释与源码（`magpie-community/plugins` `packages/trae`，commit `01c5f3ca930c`）。当前实现保留 `magpie-provider-Zey/magpie-trae-auth` `0.2.93-local.20261226-r1` 的 Trae CN 公开模型表（22 条）、请求别名、2xx 回显归一、agent-v3 与 v5 通道，也保留本仓库的浏览器登录与抗风控请求头改动。来源 README 原文保留在 `README.upstream.md`。

## 两个站点

| id | 网页 | 登录/账号 | 模型 | 其它 |
|---|---|---|---|---|
| `trae-cn` | `https://www.trae.cn` | `https://api.trae.cn` | `https://trae-api-cn.mchost.guru` | `api5-normal.mchost.guru`（结算）、`console.enterprise.trae.cn`（企业席位，人民币） |
| `trae-global` | `https://www.trae.ai` | `https://growsg-normal.trae.ai` | `https://coresg-normal.trae.ai`（SG）/ `https://coreva-normal.trae.ai`（US） | `api-sg-central.trae.ai` / `api-us-east.trae.ai`（用量）、`console.enterprise.trae.ai` |

- 授权页把浏览器回调到回环地址，带回 Cloud-IDE-JWT 与 refresh token；refresh token 在 `/cloudide/api/v3/trae/oauth/ExchangeToken` 换新 JWT。续期也会用设备绑定的 `/trae/api/v3/oauth/ExchangeToken`（P-256 DeviceProof）。
- 对话：首选 `POST /api/agent/v3/llm_utils_chat`（SSE）；Trae CN 个人账号被 4011 拒绝时改走 `POST /api/agent/v3/create_agent_task`（`agentv3.mjs`，请求体 AES-256-GCM 加密，图片先 `uploadImage`，按 `task.session_id` 读结算 `turnBilling`）；若 agent-v3 任务未能成功给出响应（包括同样返回 4011），再尝试 `POST /api/agent/v5/generate`（`agentv5.mjs`，明文 JSON + `X-Harness: true`；工具放 `run_context.capabilities` 的 `mcp_client_*`；SSE 事件 `context_config` / `history` / `metadata` / `reasoning_delta` / `output_text_delta` / `tool_call_delta` / `token_usage` / `request_completion` / `error`）。v5 成功一次后该账号 1 小时（`V5_HOLD`）内优先走 v5；v5 返回明确错误时取消该账号的 hold 并把本次错误直接返回，下一条请求重新走常规通道；只有 v5 无法发起时本次才继续后续通道。默认 `solo_agent_lite`，`glm-5v-turbo`、`doubao-seed-2.2-turbo` 带工具时用 `solo_agent`，HTTP 400/500 改 `solo_agent` 重试一次；整轮只回 `ToolSearch` / `DeferExecuteTool` 时带 `context_id`、`history_id_list`、`tool_results` 在同一会话续问（最多 2 轮）。
- 模型列表：`POST /api/ide/v1/batch_get_detail_param`（备 `/api/ide/v1/get_detail_param`），按 `onPlan` 与账号被拒记录过滤；Trae CN 3.4.x IDE 的 `builder_v3`/`builder` 也问。
- 签到：`/trae/api/v2/ug/checkin_credits/status`、`/claim`；按设备计，一天一台设备只记一个账号（9074/9095）。
- 额度：消费者账号 Credits 页 `usage`；`credits()` 汇总 `user_entitlement_pack_list`。

## Credits / outlasts

```js
const outlasts = Math.max(0, Math.min(dated - lapsing, limit - used))
```

- `dated`：有可读截止时间、仍有余额、未到期包的剩余之和。
- `lapsing`：最早到期那批的剩余；`until` 是它。
- **没有截止时间的包不计入 outlasts**（同 WorkBuddy 规则），`until` 也只看有截止时间的包。
- 窗口在 `runsOut` 旁按需附 `outlasts`（`round(c.outlasts) > 0` 才写）。
- 当前实现沿用 0.2.93 的 `outlasts` 规则，未改动公式。

## Trae CN 公开模型表

`index.mjs` 的 `TRAE_CN_KEEP` 22 条，按 `[raw config_name, 公开 id, 显示名]`；`provider.models` 只把 Trae 目录里列出（`listed[raw]` 或 `listed[raw + "-max"]`，优先 `-max`）的条目变成公开表。若一条 KEEP 条目都未命中，则回退返回该账号过滤后的原始 `listed` 表：

- `id` = 公开 id（干净 slug、带版本、无厂商前缀）；`api.id` = 上游 raw（含 `-max`）。
- `name` = 显示名；去非字母数字小写后包含公开 id 的字母数字串。
- `limit.context`：≥ 1,000,000 写 1,000,000，不写 `tag`；< 1M 保留真实值并写 `tag = round(ctx/1000) + "K"`；未知跳过。
- 请求侧 `loader.fetch`：`traeCnKeepOf(req.model)` 认公开 id、raw、raw + `-max`（大小写不敏感），命中后 `req.model` 换成 `listedBy` 有的 `raw + "-max"` 或 `raw`，并记下 `publicModel` 供回显。
- 回显 `traeEchoPublic(response, publicModel)`：仅 2xx 改写；把已存在的字符串 `model` 字段（顶层、`message.model`、`response.model`）改为目标 id——命中 Trae CN 公开表时为公开 id，否则为本次请求的模型 id。`content-type` 含 `event-stream` 时逐行改写 `data:` JSON（`[DONE]` 不动，删 `content-length`）；含 `json` 时整包解析改写（另删 `content-encoding`）；其它 `content-type` 或非 2xx 原样返回。
- 纯函数经 `__traeLocalTest` 导出给离线测试；`_internal` 导出（`credits` 等）照旧。

## 错误与状态

- 401 / 1001 / 20101 / 429 等见 `ERROR-CODES.md`。
- `X-Magpie-Sign-In`：`expired`（登录被拒或失效，需要重新登录）、`kept`（未续期，继续使用已有令牌）、`renewed`（本轮续期成功，或成功的 Trae 对话/额度读取清除了旧的过期标记；企业模型自有端点成功时不改标记）。
- Trae CN 的 4011 长时间连续（`REFUSED_LONG` 30 分钟，或距上次请求已空闲 30 分钟后的首个 4011）时错误文案改为「不是短限流」并带 `Retry-After: 1800`；4008 且账号积分页同日已空时给 `resets_at` 下一个北京时间 0 点。
- v5 generate 有明确拒绝时（HTTP 非流式拒绝或流内 `error`）直接返回它自己的错误，不落回 4011 的 429；状态、消息与流式错误形态见 `ERROR-CODES.md`。
- 错误层以 `failure()` / `errorResponse()` 为准；具体状态、头与文案见 `ERROR-CODES.md`。
