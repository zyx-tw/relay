# AGENTS.md

Rules for changing this repository.

## Layout

- `app.mjs`: reads the environment and starts the server.
- `lib/relay.mjs`: the routes, the secret check and the bell the agent long-polls.
- `deploy/`: the smoke test ci runs and the start script land runs on VM 117.

## Rules

1. Keep nothing from a notification but the channel name: no body, no headers, no disk.
2. Every hook checks a secret before it rings; a wrong secret gets 403.
3. Graph's validation answer is plain text, within 10 seconds, with no secret check.
4. Tests and smoke make no request outside the runner.
