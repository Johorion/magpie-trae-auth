// Offline regression tests for the Trae CN create_agent_task path: client
// tools ride as deferred MCP tools, calls come back to the client under the
// client's own tool name and argument names, Read/Glob stay local only for
// this conversation's attachments (or when the client declared no such tool),
// and the prompt lists every declared tool.
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createDecipheriv } from "node:crypto"
import assert from "node:assert/strict"

const ROOT = new URL("../", import.meta.url)
process.env.MAGPIE_TRAE_AGENT = "1"
const ATT = join(tmpdir(), "trae-agent-tools-test-" + process.pid)
process.env.MAGPIE_TRAE_ATTACHMENTS = ATT
rmSync(ATT, { recursive: true, force: true })
mkdirSync(join(ATT, "conv1"), { recursive: true })
writeFileSync(join(ATT, "conv1", "note.txt"), "hello-from-attachment\n")

const { v5Request, v5Events } = await import(new URL("v5bridge.mjs", ROOT).href)
const { _internal } = await import(new URL("index.mjs", ROOT).href)
const site = _internal.SITES["trae-cn"]
const acct = { token: "tok", uid: "u1", deviceId: "d1", machineId: "m1" }

const fn = (name, props = {}, required = []) => ({ type: "function", function: { name, description: name + " does things", parameters: { type: "object", properties: props, required } } })
const reqWith = (tools, messages) => ({ model: "deepseek-v4.1-flash-1214", tools, tool_choice: "auto", messages })

const enc = new TextEncoder()
const sseStream = (events) => new ReadableStream({
  start(c) { c.enqueue(enc.encode(events.map((e) => "event: " + e.event + "\ndata: " + JSON.stringify(e.data) + "\n\n").join(""))); c.close() },
})
const decodeCommit = (body, pin, at) => {
  const key = Buffer.from("6195f24ca4d430f8a4833de7db8dac37d148a084e7464a351ffa68585c16b955", "hex")
  const salt = Buffer.from(pin, "hex")
  for (let i = 0; i < 8; i++) key[i] ^= salt[i]
  const raw = Buffer.from(body, "base64")
  const d = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12))
  d.setAAD(Buffer.from(String(at), "ascii"))
  d.setAuthTag(raw.subarray(raw.length - 16))
  return JSON.parse(Buffer.concat([d.update(raw.subarray(12, raw.length - 16)), d.final()]).toString("utf8"))
}
const runAgent = async (req, meta, firstEvents, commitEvents) => {
  const out = []
  const commits = []
  globalThis.fetch = async (url, init) => {
    commits.push(decodeCommit(init.body, init.headers["x-request-pin"], init.headers["x-requested-at"]))
    return new Response(sseStream(commitEvents), { status: 200, headers: { "content-type": "text/event-stream" } })
  }
  const v5 = { obj: {}, agent: { conv: meta.conv, key: meta.key, seq: meta.seq, lock: meta.lock } }
  for await (const ev of v5Events(sseStream(firstEvents), { dev: acct, site, req, tools: req.tools, v5 })) out.push(ev)
  return { out, commits }
}
const callEvent = (id, inner, args) => ({ event: "tool_call", data: { toolcall_id: id, tool_name: "run_mcp", arguments: JSON.stringify({ server_name: "client", tool_name: inner, args }), require_local_execution: true } })
const endTools = { event: "request_completion", data: { finish_reason: "tool_calls" } }
const doneEvents = [
  { event: "history", data: { history_data: { history_id: "h9", messages: JSON.stringify({ raw_messages: [{ role: "assistant", content: [{ type: "text", text: "DONE" }] }] }) } } },
  { event: "request_completion", data: { finish_reason: "stop" } },
]
let pass = 0
const ok = (name, f) => { try { f(); pass++; console.log("PASS", name) } catch (e) { console.log("FAIL", name, e.message); process.exitCode = 1 } }

try {
  // 1. prompt lists all tools with params, 40 tools no omission
  {
    const tools = [fn("Read", { file_path: { type: "string" } }, ["file_path"]), fn("Glob", { pattern: { type: "string" }, path: { type: "string" } }, ["pattern"]), fn("Bash", { command: { type: "string" } }, ["command"]), fn("get_weather", { city: { type: "string" } }, ["city"])]
    const v5 = v5Request(reqWith(tools, [{ role: "user", content: "read /tmp/xxx.txt" }]), acct, site, "deepseek-v4.1-flash-1214", {})
    const text = v5.obj.user_input.messages[0].text_content
    ok("prompt: 4 declared tools all named with params", () => {
      for (const n of ["Read", "Glob", "Bash", "get_weather"]) assert.ok(new RegExp("^- " + n + "\\(", "m").test(text), "missing " + n)
      assert.match(text, /get_weather\(city:string\*\)/)
      assert.match(text, /Read\(file_path:string\*\)/)
      assert.match(text, /complete list -- nothing is omitted/)
    })
    const many = Array.from({ length: 40 }, (_, i) => fn("custom_tool_" + i + "_" + "x".repeat(10), { alpha: { type: "string" }, beta: { type: "number" } }, ["alpha"]))
    many[39].function.description = "y".repeat(500)
    const v5b = v5Request(reqWith(many, [{ role: "user", content: "hi" }]), acct, site, "deepseek-v4.1-flash-1214", {})
    const tb = v5b.obj.user_input.messages[0].text_content
    ok("prompt: 40 tools all present, last one has params", () => {
      for (let i = 0; i < 40; i++) assert.ok(tb.includes("- custom_tool_" + i + "_"), "missing tool " + i)
      assert.match(tb, /custom_tool_39_xxxxxxxxxx\(alpha:string\*, beta:number\)/)
    })
  }

  // 2. Read outside attachments declared -> handed back to client
  {
    const tools = [fn("Read", { file_path: { type: "string" } }, ["file_path"]), fn("Glob", { pattern: { type: "string" } }, ["pattern"]), fn("Bash", { command: { type: "string" } }, ["command"]), fn("get_weather", { city: { type: "string" } }, ["city"])]
    const req = reqWith(tools, [{ role: "user", content: "read /tmp/xxx.txt" }])
    const meta = { conv: "convX", key: "", seq: 1, hist: [], lock: "", req }
    const { out, commits } = await runAgent(req, meta, [{ event: "task_created", data: { task_id: "t1", agent_run_id: "r1" } }, callEvent("tc1", "Read", { file_path: "/tmp/xxx.txt" }), endTools], doneEvents)
    ok("Read outside attachments -> client tool_calls Read(file_path)", () => {
      const tc = out.find((e) => e.data?.tool_calls)?.data.tool_calls
      assert.ok(tc, "no tool_calls: " + JSON.stringify(out).slice(0, 400))
      assert.equal(tc[0].function.name, "Read")
      assert.deepEqual(JSON.parse(tc[0].function.arguments), { file_path: "/tmp/xxx.txt" })
      assert.equal(out.at(-1).data.finish_reason, "tool_calls")
      assert.equal(commits.length, 0)
    })
    const r2 = reqWith(tools, [{ role: "user", content: "run ls" }])
    const a2 = await runAgent(r2, { ...meta, req: r2 }, [{ event: "task_created", data: { task_id: "t1", agent_run_id: "r1" } }, callEvent("tc2", "Bash", { command: "ls -la" }), endTools], doneEvents)
    ok("Bash declared -> client tool_calls Bash(command)", () => {
      const tc = a2.out.find((e) => e.data?.tool_calls)?.data.tool_calls
      assert.ok(tc)
      assert.equal(tc[0].function.name, "Bash")
      assert.deepEqual(JSON.parse(tc[0].function.arguments), { command: "ls -la" })
    })
  }

  // 3. lowercase read(filePath) + bash(command): model calls Read / Shell -> renamed + args renamed
  {
    const tools = [fn("read", { filePath: { type: "string" }, offset: { type: "integer" } }, ["filePath"]), fn("bash", { command: { type: "string" } }, ["command"])]
    const req = reqWith(tools, [{ role: "user", content: "read and shell" }])
    const meta = { conv: "convY", key: "", seq: 1, hist: [], lock: "", req }
    const { out } = await runAgent(req, meta, [{ event: "task_created", data: { task_id: "t1", agent_run_id: "r1" } }, callEvent("tc3", "Read", { file_path: "/tmp/a.txt", offset: 2 }), callEvent("tc4", "Shell", { command: "uname -a" }), endTools], doneEvents)
    ok("read(filePath)/bash(command) renamed from Read/Shell + file_path", () => {
      const tc = out.find((e) => e.data?.tool_calls)?.data.tool_calls
      assert.ok(tc, JSON.stringify(out).slice(0, 400))
      assert.equal(tc.length, 2)
      assert.equal(tc[0].function.name, "read")
      assert.deepEqual(JSON.parse(tc[0].function.arguments), { filePath: "/tmp/a.txt", offset: 2 })
      assert.equal(tc[1].function.name, "bash")
      assert.deepEqual(JSON.parse(tc[1].function.arguments), { command: "uname -a" })
    })
  }

  // 4. Read inside conversation attachments declared -> answered locally (commit successful, result read)
  {
    const tools = [fn("Read", { file_path: { type: "string" } }, ["file_path"]), fn("get_weather", { city: { type: "string" } }, ["city"])]
    const req = reqWith(tools, [{ role: "user", content: "read note" }])
    const meta = { conv: "conv1", key: "", seq: 1, hist: [], lock: "", req }
    const note = join(ATT, "conv1", "note.txt")
    const { out, commits } = await runAgent(req, meta, [{ event: "task_created", data: { task_id: "t1", agent_run_id: "r1" } }, callEvent("tc5", "Read", { file_path: note }), endTools], doneEvents)
    ok("Read inside attachment dir -> local answer, no tool_calls", () => {
      assert.equal(out.some((e) => e.data?.tool_calls), false, JSON.stringify(out).slice(0, 500))
      assert.equal(commits.length, 1)
      const r = commits[0].toolcall_results[0]
      assert.equal(r.toolcall_status, "success")
      assert.match(r.toolcall_resp, /hello-from-attachment/)
      assert.equal(out.at(-1).data.finish_reason, "stop")
    })
  }

  // 5. Glob declared, pattern only (no path) -> handed back; undeclared -> local
  {
    const tools = [fn("glob", { pattern: { type: "string" } }, ["pattern"])]
    const req = reqWith(tools, [{ role: "user", content: "find" }])
    const { out } = await runAgent(req, { conv: "convZ", key: "", seq: 1, hist: [], lock: "", req }, [{ event: "task_created", data: { task_id: "t1", agent_run_id: "r1" } }, callEvent("tc6", "Glob", { pattern: "*.js", path: "src" }), endTools], doneEvents)
    ok("Glob declared with project path -> client glob(pattern,path)", () => {
      const tc = out.find((e) => e.data?.tool_calls)?.data.tool_calls
      assert.ok(tc)
      assert.equal(tc[0].function.name, "glob")
      assert.deepEqual(JSON.parse(tc[0].function.arguments), { pattern: "*.js", path: "src" })
    })
    const req2 = reqWith([], [{ role: "user", content: "find" }])
    const a2 = await runAgent(req2, { conv: "conv1", key: "", seq: 1, hist: [], lock: "", req: req2 }, [{ event: "task_created", data: { task_id: "t1", agent_run_id: "r1" } }, callEvent("tc7", "Glob", { pattern: "*.txt" }), endTools], doneEvents)
    ok("Glob undeclared -> local glob reply from attachment dir", () => {
      assert.equal(a2.out.some((e) => e.data?.tool_calls), false)
      assert.equal(a2.commits.length, 1)
      assert.match(a2.commits[0].toolcall_results[0].toolcall_resp, /note\.txt/)
    })
  }

  // 6. big text attachment stays under the prompt byte ceiling
  {
    process.env.MAGPIE_TRAE_AGENT_MAX_BYTES = "120000"
    const big = "A".repeat(60_000)
    const content = [{ type: "text", text: "summarize the attached files" }]
    for (let i = 0; i < 5; i++) content.push({ type: "file", file: { filename: "big" + i + ".txt", file_data: Buffer.from(big).toString("base64") } })
    const v5 = v5Request({ model: "deepseek-v4.1-flash-1214", tools: [], messages: [{ role: "user", content }] }, acct, site, "deepseek-v4.1-flash-1214", {})
    const text = v5.obj.user_input.messages[0].text_content
    ok("large text attachments counted before fit, prompt stays under byte cap", () => {
      assert.ok(Buffer.byteLength(text, "utf8") <= 120_000, "text bytes " + Buffer.byteLength(text, "utf8"))
      assert.match(text, /attached text is longer than this turn carries/)
    })
    delete process.env.MAGPIE_TRAE_AGENT_MAX_BYTES
  }
  console.log("passed", pass)
} finally {
  try { rmSync(ATT, { recursive: true, force: true }) } catch {}
}
