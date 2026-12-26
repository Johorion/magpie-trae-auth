# Provenance

This repository (`Johorion/magpie-trae-auth`) is the community enhanced build of the Trae provider plugin for magpie.
It is the install source (`github:Johorion/magpie-trae-auth`) and does not follow automatic updates.

- Current package: `magpie-trae-auth` `0.2.93-nas.20261226-r2` (provider ids `trae-cn`, `trae-global`).
- r2 change: the `magpie.icon` override was removed from `package.json`; magpie now falls back to its default plugin icon. `assets/icon.svg` is kept for the README header only and is not the runtime icon. No code changed in r2.
- Code base: `magpie-provider-Zey/magpie-trae-auth` `0.2.93-local.20261226-r1`
  (`@magpie-community/opencode-trae-auth`, default branch `feat/trae-0.2.93-local`, MIT, author
  Zey0829; repository `github:magpie-provider-Zey/magpie-trae-auth`). That release was built from
  `magpie-community/plugins` `packages/trae` @ 0.2.93 (`@magpie-community/opencode-trae-auth`, npm
  tarball gitHead `01c5f3ca930c`; MIT). The unmodified upstream README of 0.2.93 is kept as
  `README.upstream.md`.
- Earlier source: the 0.2.71 build previously installed on the maintainer's NAS, which is upstream npm
  0.2.70 plus anti-risk-control header additions (29 lines added, 9 removed in `index.mjs`: `encDevice`,
  `cleanModel`, `WINDOWS_CPUS`, `deviceProfile`, `traceparent`, `X-Device-*` / `X-Os-Version` headers,
  IDE version `3.4.32` / code `20250325`).
- What this build keeps from 0.2.71: the sign-in surface is unchanged — two browser
  sign-in methods per provider (personal and enterprise console), `auth_from=solo`, new sign-in
  device ids of 16 digits + 32-hex machine id for Trae CN (19 + 32 for Trae Global), no
  `auth.import` / `importFrom` / `importFroms` / `same` hook. The NAS anti-risk-control header
  code is carried over verbatim into `ideHeaders` and `SITES`.
- What this build brings from `0.2.93-local.20261226-r1`: the Trae CN public model table (22 clean
  public ids, display names carrying the public id's alphanumerics, 1M/`<n>K` context rules, old
  raw ids kept as aliases), 2xx JSON/SSE/usage echo normalized to the requested public id,
  Trae CN's agent-v3 task channel (`agentv3.mjs`, image upload, billing by `task.session_id`),
  the v5 generate channel (`agentv5.mjs`, third path after both 4011 refusals, loader-only
  continuation), long-4011 reporting, retry and stream head/idle timeouts, `outlasts` and other
  0.2.75–0.2.93 upstream fixes, the OpenCode 2.x `wrapFetch` fix, and the repository layer
  (tests, scripts, docs, package metadata).
- Deliberately not wired in: `auth.import` and `auth.same`; the enterprise `auth_from=trae`
  parameter; a 15/64 sign-in device. `chatDevice()` still derives the 15-digit + 64-hex chat
  shape for Trae CN only, for the 4011 fallback and the agent-task / v5 channels; it never
  rewrites the stored sign-in, renewal device or device key.
- Verification: offline `node --test "tests/**/*.test.mjs"` (35 tests, including
  `tests/nas-compat.test.mjs`) and `node scripts/check.mjs` (`CHECK_OK`). No live request was sent
  with a real account from this build; the live claims in `CHANGELOG.md` history belong to the
  0.2.93-local.r1 author and were not re-run here.
- License: MIT, Copyright (c) 2026 magpie-community contributors; see `LICENSE`.
