// A doorbell for push notifications from Microsoft Graph and Google Calendar.
// The relay keeps no data from a notification: it checks the secret and records that a
// channel rang. The agent on kilo long-polls /api/next and then reads the source itself.
import crypto from "node:crypto"
import { createServer as http } from "node:http"

/** The secret a channel's notifications carry: HMAC of the channel name under the relay token. */
export function channelSecret(token, channel) {
  return crypto.createHmac("sha256", token).update(channel).digest("hex")
}

function same(a, b) {
  const x = Buffer.from(String(a ?? ""))
  const y = Buffer.from(String(b ?? ""))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

const CHANNEL = /^[A-Za-z0-9._-]{1,64}$/

/**
 * The channel name inside a Google channel id. Google allows only [A-Za-z0-9-_+/=] in ids, so the
 * agent sends base64url(name)/suffix; the older name~suffix form is still read.
 * The suffix changes per renewal; the secret belongs to the name.
 */
export function googleChannelName(id) {
  const slash = id.indexOf("/")
  if (slash > 0) return Buffer.from(id.slice(0, slash), "base64url").toString("utf8")
  return id.split("~")[0]
}

export class Bell {
  constructor() {
    this.rung = new Map() // channel -> first ring time
    this.waiters = []
  }
  ring(channel) {
    if (!this.rung.has(channel)) this.rung.set(channel, Date.now())
    for (const w of this.waiters.splice(0)) w()
  }
  /** The channels that rang, cleared; waits up to waitMs for one. */
  async take(waitMs, signal) {
    if (this.rung.size === 0) {
      await new Promise((resolve) => {
        const done = () => (clearTimeout(t), signal?.removeEventListener("abort", done), resolve())
        const t = setTimeout(done, waitMs)
        signal?.addEventListener("abort", done, { once: true })
        this.waiters.push(done)
      })
    }
    const out = [...this.rung.keys()]
    this.rung.clear()
    return out
  }
}

async function body(req, limit = 256 * 1024) {
  let size = 0
  const parts = []
  for await (const c of req) {
    size += c.length
    if (size > limit) throw new Error("too large")
    parts.push(c)
  }
  return Buffer.concat(parts).toString("utf8")
}

/**
 * Routes:
 *   POST /hook/graph            Graph change notifications; ?validationToken= is echoed back
 *   POST /hook/google           Google Calendar push (X-Goog-Channel-ID and -Token headers)
 *   POST /api/next              the agent: channels that rang (Bearer token), long poll
 *   GET  /healthz
 */
export function createServer({ token, version = "dev", pollMs = 25_000, bell = new Bell() }) {
  if (!token) throw new Error("RELAY_TOKEN is not set")
  let agentSeen = 0
  return http(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://relay")
    const send = (code, value, type = "application/json") => {
      res.writeHead(code, { "content-type": type, "cache-control": "no-store" })
      res.end(type === "application/json" ? JSON.stringify(value) : value)
    }
    try {
      if (url.pathname === "/healthz") return send(200, { ok: true, version, agent: Date.now() - agentSeen < 60_000 ? "online" : "offline" })
      if (req.method !== "POST") return send(404, { error: "not found" })

      if (url.pathname === "/hook/graph") {
        // Graph checks the URL with a token it expects back as plain text, within 10 s.
        const v = url.searchParams.get("validationToken")
        if (v !== null) return send(200, v.slice(0, 1024), "text/plain")
        const b = JSON.parse((await body(req)) || "{}")
        let ok = 0
        for (const n of Array.isArray(b.value) ? b.value : []) {
          const ch = String(n.clientState ?? "").split(":")[0]
          if (!CHANNEL.test(ch) || !same(n.clientState, `${ch}:${channelSecret(token, ch)}`)) continue
          bell.ring(ch)
          ok++
        }
        return send(ok ? 202 : 403, { ok })
      }

      if (url.pathname === "/hook/google") {
        await body(req)
        const ch = String(req.headers["x-goog-channel-id"] ?? "")
        const name = googleChannelName(ch)
        if (!CHANNEL.test(name) || !same(req.headers["x-goog-channel-token"], channelSecret(token, name))) return send(403, { ok: 0 })
        // "sync" only says the channel is open; nothing changed yet.
        if (req.headers["x-goog-resource-state"] !== "sync") bell.ring(name)
        return send(200, { ok: 1 })
      }

      if (url.pathname === "/api/next") {
        if (!same(req.headers.authorization, `Bearer ${token}`)) return send(401, { error: "unauthorized" })
        await body(req)
        agentSeen = Date.now()
        const gone = new AbortController()
        res.on("close", () => gone.abort())
        const rang = await bell.take(pollMs, gone.signal)
        agentSeen = Date.now()
        // The agent left while waiting: keep what rang for its next ask.
        if (gone.signal.aborted) {
          for (const c of rang) bell.ring(c)
          return
        }
        return send(200, { rang })
      }
      return send(404, { error: "not found" })
    } catch (e) {
      return send(400, { error: String(e?.message ?? e).slice(0, 100) })
    }
  })
}
