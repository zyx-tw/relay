// The doorbell: secrets checked, Graph's validation echoed, rings handed to the agent once.
import { test } from "node:test"
import assert from "node:assert/strict"
import { createServer, channelSecret, googleChannelName } from "../lib/relay.mjs"

const token = "t0ken"
async function up() {
  const srv = createServer({ token, pollMs: 300 })
  await new Promise((r) => srv.listen(0, "127.0.0.1", r))
  const base = `http://127.0.0.1:${srv.address().port}`
  return { srv, base }
}
const next = (base, t = token) => fetch(`${base}/api/next`, { method: "POST", headers: { authorization: `Bearer ${t}` } })

test("graph: validation token echoed as plain text", async () => {
  const { srv, base } = await up()
  const r = await fetch(`${base}/hook/graph?validationToken=abc%20123`, { method: "POST" })
  assert.equal(r.status, 200)
  assert.match(r.headers.get("content-type"), /text\/plain/)
  assert.equal(await r.text(), "abc 123")
  srv.close()
})

test("graph: a notice with the right clientState rings its channel once; a wrong one does not", async () => {
  const { srv, base } = await up()
  const good = { clientState: `cal.outlook:${channelSecret(token, "cal.outlook")}` }
  const bad = { clientState: `cal.evil:${channelSecret("other", "cal.evil")}` }
  let r = await fetch(`${base}/hook/graph`, { method: "POST", body: JSON.stringify({ value: [good, good, bad] }) })
  assert.equal(r.status, 202)
  r = await fetch(`${base}/hook/graph`, { method: "POST", body: JSON.stringify({ value: [bad] }) })
  assert.equal(r.status, 403)
  assert.deepEqual(await (await next(base)).json(), { rang: ["cal.outlook"] })
  assert.deepEqual(await (await next(base)).json(), { rang: [] })
  srv.close()
})

test("google: token per channel name, sync does not ring", async () => {
  const { srv, base } = await up()
  const h = (id, tok, state) => ({ "x-goog-channel-id": id, "x-goog-channel-token": tok, "x-goog-resource-state": state })
  assert.equal((await fetch(`${base}/hook/google`, { method: "POST", headers: h("cal.nycu~3", channelSecret(token, "cal.nycu"), "sync") })).status, 200)
  assert.deepEqual(await (await next(base)).json(), { rang: [] })
  assert.equal((await fetch(`${base}/hook/google`, { method: "POST", headers: h("cal.nycu~3", "nope", "exists") })).status, 403)
  assert.equal((await fetch(`${base}/hook/google`, { method: "POST", headers: h("cal.nycu~4", channelSecret(token, "cal.nycu"), "exists") })).status, 200)
  assert.deepEqual(await (await next(base)).json(), { rang: ["cal.nycu"] })
  srv.close()
})

test("agent: token required; a long poll wakes on a ring", async () => {
  const { srv, base } = await up()
  assert.equal((await next(base, "wrong")).status, 401)
  const waiting = next(base)
  await new Promise((r) => setTimeout(r, 50))
  await fetch(`${base}/hook/google`, { method: "POST", headers: { "x-goog-channel-id": "cal.nycu", "x-goog-channel-token": channelSecret(token, "cal.nycu"), "x-goog-resource-state": "exists" } })
  assert.deepEqual(await (await waiting).json(), { rang: ["cal.nycu"] })
  assert.equal((await (await fetch(`${base}/healthz`)).json()).agent, "online")
  srv.close()
})

test("Google channel ids: base64url(name)/suffix and the older name~suffix", () => {
  const id = `${Buffer.from("cal.nycu").toString("base64url")}/0a1b2c`
  assert.match(id, /^[A-Za-z0-9\-_+/=]+$/)
  assert.equal(googleChannelName(id), "cal.nycu")
  assert.equal(googleChannelName("cal.nycu~5"), "cal.nycu")
})
