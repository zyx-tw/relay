#!/usr/bin/env bash
# The image as deployed: health, Graph's validation echo, the token gate and one ring end to end.
# ci runs it with the image loaded as ghcr.io/zyx-tw/relay:ci. No request leaves the container.
set -euo pipefail
name=relay-smoke
token=smoke-$RANDOM$RANDOM
trap 'docker logs $name; docker rm -f $name >/dev/null' EXIT
docker run -d --name $name -p 127.0.0.1:3998:8080 -e RELAY_TOKEN=$token ghcr.io/zyx-tw/relay:ci >/dev/null
base=http://127.0.0.1:3998
for i in $(seq 1 50); do curl -sf "$base/healthz" >/dev/null && break; sleep 0.2; done
code=$(curl -s -o /dev/null -w '%{http_code}' "$base/healthz")
echo "/healthz $code"
test "$code" = 200
out=$(curl -s -X POST "$base/hook/graph?validationToken=ping123")
echo "/hook/graph validation $out"
test "$out" = ping123
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$base/api/next")
echo "/api/next without token $code"
test "$code" = 401
secret=$(printf %s cal.smoke | openssl dgst -sha256 -hmac "$token" -r | cut -d' ' -f1)
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$base/hook/google" -H "x-goog-channel-id: cal.smoke~1" -H "x-goog-channel-token: $secret" -H "x-goog-resource-state: exists")
echo "/hook/google $code"
test "$code" = 200
out=$(curl -s -X POST "$base/api/next" -H "authorization: Bearer $token")
echo "/api/next $out"
test "$out" = '{"rang":["cal.smoke"]}'
echo smoke ok
