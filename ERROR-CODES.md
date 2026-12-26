# 错误码规范

每条错误说清三件事：**状态码**（宿主决定换号 / 换模型 / 退避）、**code**（业务码或 Trae 原码）、**message**（人读，上游原话保留）。

## 本插件对外错误（`index.mjs` 的 `failure()` / `errorResponse()`）

| 场景 | 状态 | 头 / 说明 |
|---|---|---|
| 登录被 Trae 拒绝（401、业务码 1001；Trae Global 另有 20101；或 403 且文案像未登录） | 401 | `X-Magpie-Sign-In: expired`；文案 `<realm>'s sign-in has expired (…); sign in again` |
| 额度/限流类业务码 4008 / 1005 / 4011、上游 429、或 403 且文案含 quota/credit/limit（1005 带 plan 时按下一行归为 403） | 429 | `type: rate_limit_error`，原话保留；Trae CN 的 4008 且同日积分页已空时带 `resets_at`（下一北京时间 0 点）；Trae CN 的 4011 连续 30 分钟以上，或距上次请求已空闲 30 分钟后的首个 4011，带 `Retry-After: 1800` 与「不是短限流」说明 |
| 模型不在当前套餐（拒绝响应如 1005 且带回 plan） | 403 | `the model <id> is not available to this account's plan… (code <code>, plan <n>)`，并说明账号套餐、提供该模型的套餐与当前套餐可用的部分模型；该账号后续列表不再列它 |
| 请求不是 chat completions（缺 `messages`） | 400 | `only chat completions are served` |
| 其它上游 4xx/5xx | 原状态（< 400 记 502） | `<realm>: <message> (code <code>); <问过的 functions/host>` |
| 续期失败，但手上访问令牌尚未到期 | 继续用旧令牌（由该请求结果决定） | 不因这次续期失败单独判 401；非 401 失败保持 `kept`，普通 Trae 对话成功转为 `renewed`（企业模型自有端点成功时不改标记，本行情形仍为 `kept`） |
| 刷新令牌被拒且访问令牌已到期或临近到期 | 401 | `X-Magpie-Sign-In: expired`；需要重新登录 |
| 企业席位控制台拒绝聊天（4245） | — | 自动改用消费者网关重问一次；该账号标记 `consoleChat: false` 并随凭据保存，后续列表与聊天走消费者网关，不会自动恢复控制台 |
| Trae CN 的 4011 长时间拒绝（条件同上） | 429 | 文案引用其他用户反馈：Trae 自家 App 同账号仍可用、重登无效（plugins#2409）；`Retry-After: 1800` |
| Trae CN v5 generate 的 HTTP 非流式拒绝（4xx/5xx，或 200 JSON 错误） | 以上游 5xx 或该 200 记 502、4xx 保留原状态交给 `failure()`，再按登录/限流业务码分类 | 未转成登录/限流类的消息带 `asked of Trae CN's v5 generate channel as <model>`；不落回 4011 的 429 |
| Trae CN v5 generate 的流内 `error` | 尚未开始向调用方输出时以 502 交给 `failure()`；已开始输出后，是 HTTP 200 SSE 流中的 error 块，随后 `[DONE]` | 不落回 4011 的 429 |

## Trae 业务码速查

| code | 含义 |
|---|---|
| 1001 | 未登录 / 令牌被拒（Trae Global 还有 20101） |
| 1005 | 套餐/当前 function 不含该模型；响应带 `plan` 时归 403「模型不在套餐」，未带 `plan` 时按 429 处理（`wrongFunction` 含 1005） |
| 4001 / 4023 | 参数非法 / 请求形状不对（`wrongFunction`：换 function 重问） |
| 4008 | 额度用尽（`OUT`；积分页同日已空 → 带 `resets_at`） |
| 4011 | Trae CN 限流文案，但常是账号级长时间拒绝（`REFUSED`） |
| 4027 | 工具调用 schema 被拒 |
| 4245 | 企业控制台拒绝聊天 |
| 5900000 | Trae CN v5 generate 通用失败（`V5 request failed`）：模型在该通道不可用或该 agent 类型不接受 |
| 9074 / 9095 | 签到：本设备今日不可签 / 已签（`ineligible`，不是失败） |

## 回显与模型表

- 模型表：`TRAE_CN_KEEP` 共 22 条。`provider.models` 在 Trae CN 账号目录命中至少一条时，只返回命中的公开条目；若一条都未命中，则回退返回该账号过滤后的原始目录（可能为空）。请求侧，命中 `TRAE_CN_KEEP` 的公开 id、raw 或 `raw + "-max"` 仍可作为别名请求。
- 回显：仅改写 2xx 的 JSON / SSE 响应中已存在的字符串 `model`（顶层及 `message.model`、`response.model`），目标为 Trae CN 的公开 id（未命中公开表时及 Trae Global 为请求的模型 id）；`[DONE]` 与非 2xx 不改写；其它 `content-type` 原样返回。

## 脱敏

`index.mjs` 的错误文案不打印令牌；`docs/protocol.md` 与测试不写入真实账号、uid 或令牌。`tests/` 只用假令牌（`jwt-1` 等）。
