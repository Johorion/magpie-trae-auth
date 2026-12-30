// Official Trae CN 3.4.46 browser sign-in: PKCE code challenge in the
// authorization URL, authCodeInfo callback, ExchangeToken + GetUserInfo.
import test from "node:test"
import assert from "node:assert/strict"
import { request as httpRequest } from "node:http"
import { TraeCNAuthPlugin } from "../index.mjs"

test("the Trae CN authorization URL carries the official PKCE login parameters", async () => {
  const p = await TraeCNAuthPlugin({ client: {} })
  const method = p.auth.methods[0]
  const started = await method.authorize()
  const u = new URL(started.url)
  try {
    assert.equal(u.origin, "https://www.trae.cn")
    assert.equal(u.pathname, "/authorization")
    const q = u.searchParams
    assert.equal(q.get("auth_from"), "trae")
    assert.equal(q.get("login_channel"), "native_ide")
    assert.equal(q.get("plugin_version"), "2.3.127174")
    assert.equal(q.get("client_id"), "ono9krqynydwx5")
    assert.equal(q.get("code_challenge_method"), "S256")
    assert.match(q.get("code_challenge"), /^[A-Za-z0-9_-]{43}$/)
    assert.equal(q.get("doubao_passport"), "1")
    assert.equal(q.get("loginScope"), "toc")
    assert.equal(q.get("x_app_version"), "3.4.46")
    assert.match(q.get("auth_callback_url"), /^http:\/\/127\.0\.0\.1:\d+\/authorize$/)
  } finally {
    const port = new URL(u.searchParams.get("auth_callback_url")).port
    await new Promise((resolve) => {
      const req = httpRequest({ host: "127.0.0.1", port, path: "/authorize?error=1&error_description=cancel", method: "GET", agent: false, headers: { connection: "close" } }, (res) => {
        res.resume()
        res.on("end", resolve)
      })
      req.on("error", resolve)
      req.end()
    })
    await started.callback()
  }
})

test("the authCodeInfo callback exchanges AuthCode + CodeVerifier with the official endpoints", async () => {
  const realFetch = globalThis.fetch
  const p = await TraeCNAuthPlugin({ client: {} })
  const method = p.auth.methods[0]
  const started = await method.authorize()
  const u = new URL(started.url)
  const challenge = u.searchParams.get("code_challenge")
  const port = new URL(u.searchParams.get("auth_callback_url")).port
  let exchange = null
  let userInfo = null
  const token = `${Buffer.from(JSON.stringify({ alg: "HS256" })).toString("base64url")}.${Buffer.from(JSON.stringify({ username: "u1", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.sig`
  globalThis.fetch = async (url, init) => {
    const href = String(url)
    if (href.endsWith("/trae/api/v3/oauth/ExchangeToken")) {
      exchange = JSON.parse(String(init?.body ?? "{}"))
      return new Response(JSON.stringify({ Result: { Token: token, RefreshToken: "r1", TokenExpireAt: Math.floor(Date.now() / 1000) + 3600 } }), { status: 200, headers: { "content-type": "application/json" } })
    }
    if (href.endsWith("/cloudide/api/v3/trae/GetUserInfo")) {
      userInfo = { token: init?.headers?.["x-cloudide-token"], body: JSON.parse(String(init?.body ?? "{}")) }
      return new Response(JSON.stringify({ Result: { UserID: "u1", ScreenName: "Ann", TenantID: "t1" } }), { status: 200, headers: { "content-type": "application/json" } })
    }
    return realFetch(url, init)
  }
  try {
    const callbackURL = `http://127.0.0.1:${port}/authorize?authCodeInfo=${encodeURIComponent(JSON.stringify({ AuthCode: "auth-code-1" }))}`
    const status = await new Promise((resolve, reject) => {
      const req = httpRequest(callbackURL, { agent: false, headers: { connection: "close" } }, (res) => {
        res.resume()
        res.on("end", () => resolve(res.statusCode))
      })
      req.on("error", reject)
      req.end()
    })
    assert.equal(status, 200)
    const got = await started.callback()
    assert.equal(got.type, "success")
    assert.equal(got.access, token)
    assert.equal(got.refresh, "r1")
    assert.equal(got.accountId, "Ann")
    assert.equal(got.uid, "u1")
    assert.equal(exchange.AuthCode, "auth-code-1")
    assert.equal(exchange.ClientID, "ono9krqynydwx5")
    assert.equal(exchange.IDEVersion, "3.4.46")
    assert.equal(exchange.CodeVerifier.length, 64)
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(exchange.CodeVerifier))
    assert.equal(Buffer.from(digest).toString("base64url"), challenge)
    assert.equal(exchange.DeviceInfo.DeviceID, got.deviceId)
    assert.equal(userInfo.token, token)
    assert.equal(userInfo.body.IDEVersion, "3.4.46")
  } finally {
    globalThis.fetch = realFetch
  }
})
