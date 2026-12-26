# Provenance

This repository is the public source and distribution point for the community-enhanced Trae provider plugin for magpie. It publishes `magpie-trae-auth` version `0.2.93-nas.20261226-r2` and exposes provider IDs `trae-cn` and `trae-global`. The repository is maintained independently and does not follow automatic updates from other repositories.

## Source chain and license

- **Immediate source:** `magpie-provider-Zey/magpie-trae-auth` at version `0.2.93-local.20261226-r1` (MIT; author Zey0829; repository `github:magpie-provider-Zey/magpie-trae-auth`).
- **Earlier upstream:** `@magpie-community/opencode-trae-auth` version `0.2.93`, from `magpie-community/plugins` `packages/trae` (MIT; commit `01c5f3ca930c`; npm tarball `gitHead` `01c5f3ca930c`). The unmodified upstream README for 0.2.93 is kept as `README.upstream.md`.
- **License:** MIT. `LICENSE` contains the full MIT text and the copyright notice `Copyright (c) 2026 magpie-community contributors`. The Trae CN implementation also adapts or references code and protocol details from several MIT-licensed third-party projects (`shuishuipingan/trae2api-hub`, `dingminhua/dsh-connect-trae`, `luckymiaow/trae-mate`, `iJetLi/dsh-providers-hub`, `wangqi233/trae2api`, `autumnsentiment/Trae2api-cn`); their notices and license texts are reproduced in `THIRD_PARTY_NOTICES.md`.
- Upstream names and package identifiers are attribution only; this repository is not affiliated with, maintained by, or published by the upstream projects.

## Current release (r2)

- Package: `magpie-trae-auth`, version `0.2.93-nas.20261226-r2`.
- Functional change from r1: `magpie.icon` was removed from the `magpie` field in `package.json`; magpie therefore falls back to its default plugin icon. The runtime code (`index.mjs`, `agentv3.mjs`, `agentv5.mjs`, `opencode.mjs`, `opencode2.mjs`) is unchanged from r1.
- `assets/icon.svg` is retained only as the README header logo, not as the runtime plugin icon.

## Changes and retained behaviour

The published source tree includes the following enhancements and fixes. They are present in `0.2.93-local.20261226-r1`; the 22-entry public model table and echo normalization were introduced earlier in the `0.2.93-local` series, the v5 generate channel was introduced in `0.2.93-local.20261226-r1`, and the agent-v3, retry/timeout, `outlasts`, and related upstream fixes were carried from the upstream 0.2.93 version line.

- **Trae CN public model table (22 entries):** `TRAE_CN_KEEP`, `traeCnPublicTable`, `traeCnKeepOf`, and `traeCnLimitOf` provide public IDs, display names, `1M` or `<n>K` context values, and request aliases for the old raw IDs (including `-max` twins where present).
- **2xx echo normalization:** `traeEchoPublic` and `traeEchoFields` rewrite only existing string `model` fields (top level and nested `message.model` / `response.model`) in 2xx JSON / SSE responses: to the Trae CN public ID when the model belongs to the public table, otherwise to the requested model ID. They do not add fields; non-2xx responses, `[DONE]` chunks, and other content types pass through unchanged.
- **Trae CN agent-v3 task channel:** `agentv3.mjs` implements the task path with image uploads and billing by `task.session_id`.
- **Trae CN v5 generate channel:** `agentv5.mjs` is tried for a Trae CN personal account after `llm_utils_chat` returned 4011 and the agent-v3 task did not produce a successful response (including when the task also returned 4011). It includes parsing of v5 SSE events and continuation for internal loader-only calls (`ToolSearch` / `DeferExecuteTool`). After one successful v5 answer, the account prefers v5 for one hour; a definite v5 error clears that preference and is returned for the current request (it does not fall back to the 4011 429), while only an uninitiated v5 attempt (`null`) falls through to the other channels in the same request.
- **4011 handling, retries, timeouts, and quota:** long 4011 refusals are reported as 429. Retries apply only to failures that never produced an answer: fetch/network errors, gateway responses 502/503/504, and an SSE stream that stays quiet past the stream-head timeout before its first event (default up to 3 attempts with 400/1200 ms plus 0–199 ms jitter). Ordinary 4xx/429/500 responses are not retried, and nothing is retried after the first streamed event. Stream head and idle timeouts are 300,000 ms and 120,000 ms by default, configurable through `MAGPIE_TRAE_STREAM_HEAD_MS` and `MAGPIE_TRAE_STREAM_IDLE_MS`. `outlasts` follows `Math.max(0, Math.min(dated - lapsing, limit - used))` and excludes packages without a deadline. Related credit and accounting fixes are retained.
- **Browser sign-in and anti-risk-control headers from 0.2.71:** each provider exposes two browser sign-in methods (personal and enterprise), uses `auth_from=solo`, and creates new sign-in devices as 16 digits + 32-hex machine ID for Trae CN (19 digits + 32-hex for Trae Global). The request path URL-encodes device values, selects CPU by account hash, fixes OS to `10.0.22631`, sends `X-Device-*` / `X-Os-Version` and a random `traceparent`, and uses `cleanModel` to strip control characters. Client versions differ by channel and are stated accurately in README, NOTICE.md, and CHANGELOG.md; the `3.4.32` / `20250325` values apply to sign-in and device exchange, not to the main chat request headers.
- **Local Trae CN client read (check-in only):** on Trae CN check-in the plugin scans, read-only, the local Trae CN / TRAE SOLO CN / trae-cn client `User/globalStorage/storage.json` files to match the signed-in `userId` with its client `deviceId`. It does not save, use, or upload the client token, does not write to those files, and falls back to the plugin's own device when a profile is absent or cannot be decoded. This read is not used for login, renewal, or quota queries. README.md documents the platforms, locations, and purpose.
- **Not exposed as sign-in methods:** `auth.import`, `importFrom`, `importFroms`, and `auth.same` are not available on the `auth` hook. `chatDevice()` still derives the 15-digit + 64-hex chat device shape for Trae CN only; it is used for the 4011 fallback, agent-task, and v5 channels and never rewrites the stored sign-in, renewal device, or device key.
- **Repository layer:** offline tests under `tests/`, static checks and helper scripts under `scripts/`, protocol notes in `docs/protocol.md`, version history in `CHANGELOG.md`, error codes in `ERROR-CODES.md`, and the preserved upstream README.

## Verification scope

Repository checks such as `npm test` and `npm run check` are offline and static: they do not read real account credentials or send requests to Trae. They do not replace validation against the live service, whose protocol and behaviour may change independently.
