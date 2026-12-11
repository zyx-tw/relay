<!-- 翻译自 README.md(2026-12-12 版)。只翻 "For AI agents" 以上的章节，英文版更新时一起改。 -->

<div align="center">

<h1>relay</h1>

<p><strong>推播通知的门铃：Microsoft Graph 与 Google Calendar 按铃，防火墙后的 agent 听见。</strong></p>

[![CI](https://img.shields.io/github/actions/workflow/status/zyx-tw/relay/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/zyx-tw/relay/actions)
[![Image](https://img.shields.io/badge/ghcr.io-zyx--tw%2Frelay-111111?style=flat-square&logo=docker&logoColor=white)](https://github.com/zyx-tw/relay/pkgs/container/relay)
[![License](https://img.shields.io/github/license/zyx-tw/relay?style=flat-square)](LICENSE)

[English](README.md) | [繁體中文](README.zh-TW.md) | **简体中文**

</div>

```text
Graph  POST /hook/graph   { value: [{ clientState: "cal.outlook:<hmac>" }] }   -> 202
agent  POST /api/next     (long poll, Bearer token)                            -> { "rang": ["cal.outlook"] }
agent  reads the calendar itself, with its own token
```

给不能接受互联网请求的主机用。推播服务需要公开的 HTTPS 地址，所以 relay 收下通知、检查密钥，只留下频道名称。agent 向 relay 问哪个频道响过，再自己去读来源。

## 功能

- **Graph**：回应 `validationToken` 验证；`clientState` 正确的通知才算数。
- **Google Calendar**：检查 `X-Goog-Channel-Token`；`sync` 消息不按铃。
- **不留数据**：不存通知内容，也不写磁盘。重启会忘记响过什么，由 agent 自己的轮询补上。
- **只有一个密钥**：每个频道的密钥是 `RELAY_TOKEN` 对频道名称的 HMAC，所以 relay 不存频道清单。

## 快速开始

```bash
cp .env.example .env   # 设置 RELAY_TOKEN
docker compose up -d
curl -s localhost:3220/healthz
```

## 使用方式

| 路径 | 谁调用 | 内容 |
| --- | --- | --- |
| `POST /hook/graph` | Microsoft Graph | 变更通知；`clientState` 是 `<channel>:<hmac>` |
| `POST /hook/google` | Google Calendar | `X-Goog-Channel-ID` 是 `<channel>` 或 `<channel>~<n>`；token 是 `<hmac>` |
| `POST /api/next` | agent | 上次询问后响过的频道；最多等 25 秒 |
| `GET /healthz` | 任何人 | 版本，以及最近 1 分钟内有没有 agent 来问 |

`<hmac>` 是十六进位的 `HMAC-SHA256(RELAY_TOKEN, channel)`。频道名称是 1 到 64 个 `A-Z a-z 0-9 . _ -` 字符。

## 设置

| 参数 | 作用 | 预设 |
|------|------|------|
| `RELAY_TOKEN` | agent 的 bearer token，也是每个频道密钥的密钥 | 无，必填 |
| `RELAY_PORT` | Compose 对外开的 port | `3220` |
| `RELAY_BIND` | Compose 绑定的地址 | `127.0.0.1`(`.env.example` 是 `0.0.0.0`) |
| `RELAY_VERSION` | Compose 跑的 image tag | `main` |

## 其他

给 AI agent 的结构化信息与开发说明在[英文版](README.md#for-ai-agents)。

## 授权

[MIT](LICENSE)
