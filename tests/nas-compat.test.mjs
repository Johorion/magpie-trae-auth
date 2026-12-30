// Compatibility surface: the sign-in flow and anti-risk-control header set
// stay on the verified 0.2.71 baseline on top of the 0.2.114 chat runtime
// code. Offline only: reads files, builds objects, never opens a socket.
import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { _internal, TraeCNAuthPlugin, TraeGlobalAuthPlugin } from "../index.mjs"

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const source = readFileSync(path.join(ROOT, "index.mjs"), "utf8")
const cn = _internal.SITES["trae-cn"]
const globalSite = _internal.SITES["trae-global"]

test("sign-in device shape stays on the 0.2.71 baseline: CN 16 digits + 32 hex, Global 19 + 32 hex", () => {
  for (let i = 0; i < 20; i++) {
    const d = _internal.newDevice(cn)
    assert.match(d.deviceId, /^\d{16}$/)
    assert.match(d.machineId, /^[0-9a-f]{32}$/)
    assert.ok(d.devicePublicKey?.includes("BEGIN PUBLIC KEY"))
    assert.ok(d.devicePrivateKey?.includes("BEGIN PRIVATE KEY"))
    const g = _internal.newDevice(globalSite)
    assert.match(g.deviceId, /^\d{19}$/)
    assert.match(g.machineId, /^[0-9a-f]{32}$/)
  }
})

test("chatDevice derives the 15/64 chat shape for Trae CN only, deterministically and without touching the stored sign-in", () => {
  const a = { uid: "1234567890", deviceId: "1234567890123456", machineId: "ab".repeat(16), token: "t" }
  const d1 = _internal.chatDevice(a, cn)
  const d2 = _internal.chatDevice(a, cn)
  assert.notEqual(d1, a)
  assert.deepEqual(d1, d2)
  assert.match(d1.deviceId, /^\d{15}$/)
  assert.match(d1.machineId, /^[0-9a-f]{64}$/)
  assert.equal(a.deviceId, "1234567890123456")
  assert.equal(a.machineId, "ab".repeat(16))
  // already 15/64: nothing to change
  assert.equal(_internal.chatDevice(d1, cn), d1)
  // Trae Global keeps its stored device
  assert.equal(_internal.chatDevice(a, globalSite), a)
})

test("auth methods stay on the 0.2.71 baseline: two browser sign-ins, no file import hook, no uid merge rule", async () => {
  const cnHooks = await TraeCNAuthPlugin({ client: {} })
  const gHooks = await TraeGlobalAuthPlugin({ client: {} })
  assert.deepEqual(cnHooks.auth.methods.map((m) => m.label), ["Trae CN account (browser)", "Trae CN enterprise account (browser)"])
  assert.deepEqual(gHooks.auth.methods.map((m) => m.label), ["Trae Global account (browser)", "Trae Global enterprise account (browser)"])
  for (const m of [...cnHooks.auth.methods, ...gHooks.auth.methods]) {
    assert.equal(m.type, "oauth")
    assert.equal(typeof m.authorize, "function")
  }
  for (const hooks of [cnHooks, gHooks]) {
    assert.equal(hooks.auth.import, undefined)
    assert.equal(hooks.auth.importFrom, undefined)
    assert.equal(hooks.auth.importFroms, undefined)
    assert.equal(hooks.auth.same, undefined)
  }
})

test("authorization parameters and IDE identity stay on the verified baseline values", () => {
  assert.match(source, /auth_from: officialCN \? "trae" : enterprise \? "trae" : "solo"/)
  assert.equal(cn.ideVersion, "3.4.46")
  assert.equal(cn.ideVersionCode, "20250325")
  assert.equal(cn.deviceExchange.as[0].version, "0.1.64")
  assert.equal(cn.deviceExchange.as[1].version, "3.4.46")
  assert.equal(cn.pluginVersion, "2.3.127174")
})

test("ideHeaders carries the anti-risk-control header set and the per-channel client versions", () => {
  const a = { uid: "1234567890", deviceId: "1234567890123456", machineId: "ab".repeat(16), token: "jwt-test" }
  const h = _internal.ideHeaders(a, cn, { Accept: "text/event-stream" })
  const seed = createHash("sha256").update(String(a.deviceId || a.uid || a.machineId || "")).digest()
  const enc = (v) => encodeURIComponent(String(v ?? ""))
  // deviceProfile seeds on deviceId || uid || machineId
  assert.ok(_internal.WINDOWS_CPUS.includes(_internal.deviceProfile(a).cpu))
  assert.equal(_internal.deviceProfile(a).cpu, _internal.WINDOWS_CPUS[seed[0] % _internal.WINDOWS_CPUS.length])
  assert.equal(_internal.deviceProfile(a).os, "10.0.22631")
  assert.equal(h.traceparent.match(/^03-[0-9a-f]{32}-[0-9a-f]{16}-01$/)?.[0]?.length, 55)
  assert.equal(h["X-Device-Id"], enc(a.deviceId))
  assert.equal(h["X-Machine-Id"], enc(a.machineId))
  assert.equal(h["X-Device-Cpu"], enc(_internal.deviceProfile(a).cpu))
  assert.equal(h["X-Device-Brand"], enc(_internal.cleanModel(cn.brand)))
  assert.equal(h["X-Device-Type"], "Windows")
  assert.equal(h["X-Os-Version"], "10.0.22631")
  assert.equal(h["x-app-version"], "0.1.69")
  assert.equal(h["x-app-version-code"], "20260917")
  assert.equal(h["x-ide-version"], "0.1.69")
  assert.equal(h["x-ide-version-code"], "20260917")
  assert.equal(h["x-device-cpu"], undefined)
  assert.equal(h["x-os-version"], undefined)
  assert.equal(h["x-device-id"], undefined)
  assert.equal(h.Accept, "text/event-stream")
  const again = _internal.ideHeaders(a, cn)
  assert.notEqual(again.traceparent, h.traceparent)
  assert.equal(again["X-Device-Cpu"], h["X-Device-Cpu"])
  assert.equal(again["X-Os-Version"], h["X-Os-Version"])
  const ide = _internal.ideHeaders(a, cn, {}, cn.ideClient)
  assert.equal(ide["x-app-version"], cn.ideClient.version)
  assert.equal(ide["x-app-version"], "3.4.30")
  assert.equal(ide["x-app-version-code"], "20261201")
  const global = _internal.ideHeaders(a, globalSite)
  assert.equal(global["x-app-version"], "0.1.69")
  assert.equal(global["x-app-version-code"], "20260917")
})

test("encDevice / cleanModel match the verified encoding helpers", () => {
  assert.equal(_internal.encDevice("Windows 10"), "Windows%2010")
  assert.equal(_internal.encDevice(undefined), "")
  assert.equal(_internal.cleanModel("ASUS\x00 TUF\n\x7fGaming"), "ASUS TUFGaming")
  assert.equal(_internal.encDevice(_internal.cleanModel(cn.brand)), encodeURIComponent(cn.brand))
})

test("plugin manifest carries the Trae icon as magpie.icon (data URI, same as other magpie plugins)", () => {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"))
  assert.match(String(pkg.magpie?.icon ?? ""), /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/)
  assert.equal(pkg.magpie?.maxConcurrency, 3)
})
