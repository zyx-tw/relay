<!-- 翻譯自 README.md(2026-12-12 版)。只翻 "For AI agents" 以上的章節，英文版更新時一起改。 -->

<div align="center">

<h1>relay</h1>

<p><strong>推播通知的門鈴：Microsoft Graph 與 Google Calendar 按鈴，防火牆後的 agent 聽見。</strong></p>

[![CI](https://img.shields.io/github/actions/workflow/status/zyx-tw/relay/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/zyx-tw/relay/actions)
[![Image](https://img.shields.io/badge/ghcr.io-zyx--tw%2Frelay-111111?style=flat-square&logo=docker&logoColor=white)](https://github.com/zyx-tw/relay/pkgs/container/relay)
[![License](https://img.shields.io/github/license/zyx-tw/relay?style=flat-square)](LICENSE)

[English](README.md) | **繁體中文** | [简体中文](README.zh-CN.md)

</div>

```text
Graph  POST /hook/graph   { value: [{ clientState: "cal.outlook:<hmac>" }] }   -> 202
agent  POST /api/next     (long poll, Bearer token)                            -> { "rang": ["cal.outlook"] }
agent  reads the calendar itself, with its own token
```

給不能接受網際網路請求的主機用。推播服務需要公開的 HTTPS 位址，所以 relay 收下通知、檢查密鑰，只留下頻道名稱。agent 向 relay 問哪個頻道響過，再自己去讀來源。

## 功能

- **Graph**：回應 `validationToken` 驗證；`clientState` 正確的通知才算數。
- **Google Calendar**：檢查 `X-Goog-Channel-Token`；`sync` 訊息不按鈴。
- **不留資料**：不存通知內容，也不寫磁碟。重啟會忘記響過什麼，由 agent 自己的輪詢補上。
- **只有一個密鑰**：每個頻道的密鑰是 `RELAY_TOKEN` 對頻道名稱的 HMAC，所以 relay 不存頻道清單。

## 快速開始

```bash
cp .env.example .env   # 設定 RELAY_TOKEN
docker compose up -d
curl -s localhost:3220/healthz
```

## 使用方式

| 路徑 | 誰呼叫 | 內容 |
| --- | --- | --- |
| `POST /hook/graph` | Microsoft Graph | 變更通知；`clientState` 是 `<channel>:<hmac>` |
| `POST /hook/google` | Google Calendar | `X-Goog-Channel-ID` 是 `<channel>` 或 `<channel>~<n>`；token 是 `<hmac>` |
| `POST /api/next` | agent | 上次詢問後響過的頻道；最多等 25 秒 |
| `GET /healthz` | 任何人 | 版本，以及最近 1 分鐘內有沒有 agent 來問 |

`<hmac>` 是十六進位的 `HMAC-SHA256(RELAY_TOKEN, channel)`。頻道名稱是 1 到 64 個 `A-Z a-z 0-9 . _ -` 字元。

## 設定

| 參數 | 作用 | 預設 |
|------|------|------|
| `RELAY_TOKEN` | agent 的 bearer token，也是每個頻道密鑰的金鑰 | 無，必填 |
| `RELAY_PORT` | Compose 對外開的 port | `3220` |
| `RELAY_BIND` | Compose 綁定的位址 | `127.0.0.1`(`.env.example` 是 `0.0.0.0`) |
| `RELAY_VERSION` | Compose 跑的 image tag | `main` |

## 其他

給 AI agent 的結構化資訊與開發說明在[英文版](README.md#for-ai-agents)。

## 授權

[MIT](LICENSE)
