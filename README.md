<div align="center">

<h1>relay</h1>

<p><strong>A doorbell for push notifications: Microsoft Graph and Google Calendar ring it, an agent behind a firewall hears it.</strong></p>

[![CI](https://img.shields.io/github/actions/workflow/status/zyx-tw/relay/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/zyx-tw/relay/actions)
[![Image](https://img.shields.io/badge/ghcr.io-zyx--tw%2Frelay-111111?style=flat-square&logo=docker&logoColor=white)](https://github.com/zyx-tw/relay/pkgs/container/relay)
[![License](https://img.shields.io/github/license/zyx-tw/relay?style=flat-square)](LICENSE)

**English** | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md)

</div>

```text
Graph  POST /hook/graph   { value: [{ clientState: "cal.outlook:<hmac>" }] }   -> 202
agent  POST /api/next     (long poll, Bearer token)                            -> { "rang": ["cal.outlook"] }
agent  reads the calendar itself, with its own token
```

For a host that must not take requests from the internet. Push services need a public HTTPS address, so the relay takes the notification, checks its secret and keeps only the channel name. The agent asks the relay what rang and reads the source itself.

## Features

- **Graph**: echoes the `validationToken` check; a notice counts only with the right `clientState`.
- **Google Calendar**: checks `X-Goog-Channel-Token`; the `sync` message does not ring.
- **No data kept**: no notification body, no disk. A restart forgets what rang; the agent's own polling covers it.
- **One secret**: each channel's secret is the HMAC of its name under `RELAY_TOKEN`, so the relay stores no channel list.

## Quick start

```bash
cp .env.example .env   # set RELAY_TOKEN
docker compose up -d
curl -s localhost:3220/healthz
```

## Usage

| Route | Who | What |
| --- | --- | --- |
| `POST /hook/graph` | Microsoft Graph | change notifications; `clientState` is `<channel>:<hmac>` |
| `POST /hook/google` | Google Calendar | `X-Goog-Channel-ID` is `<channel>` or `<channel>~<n>`; the token is `<hmac>` |
| `POST /api/next` | the agent | channels that rang since the last ask; waits up to 25 s |
| `GET /healthz` | anyone | version, and whether an agent asked in the last minute |

`<hmac>` is `HMAC-SHA256(RELAY_TOKEN, channel)` in hex. A channel name is 1 to 64 of `A-Z a-z 0-9 . _ -`.

## Configuration

| Key | Sets | Default |
|-----|------|---------|
| `RELAY_TOKEN` | the agent's bearer token and the key of every channel secret | none, required |
| `RELAY_PORT` | the port Compose publishes | `3220` |
| `RELAY_BIND` | the address Compose publishes on | `127.0.0.1` (`0.0.0.0` in `.env.example`) |
| `RELAY_VERSION` | the image tag Compose runs | `main` |

## For AI agents

Facts for coding agents and LLM tools. The rules for changing the code are in [AGENTS.md](AGENTS.md).

- **Summary**: Node service that turns Graph and Google Calendar push notifications into channel names an agent long-polls.
- **Type**: service
- **Interfaces**: HTTP `POST /hook/graph`, `POST /hook/google`, `POST /api/next`, `GET /healthz`
- **Install**: none: no dependencies, Node 24 or later
- **Run**: `npm start`, or `docker compose up -d`
- **Verify**: `npm test`, then `curl -s localhost:3220/healthz`
- **Config**: `RELAY_TOKEN`, `RELAY_PORT`, `RELAY_BIND`, `RELAY_VERSION`
- **Secrets**: `RELAY_TOKEN`, in `.env` on the host
- **Limits**: keeps what rang in memory only. The agent is satchel's calendar watch on kilo (`zyx1121/satchel`, `src/cal/push.ts`), and deploys go through land to VM 117 on merge to main.

## Development

```bash
npm test
bash deploy/smoke.sh   # needs the image as ghcr.io/zyx-tw/relay:ci
```

## License

[MIT](LICENSE)
