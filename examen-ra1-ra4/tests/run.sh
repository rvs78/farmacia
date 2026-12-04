#!/bin/sh
# Reinicia el servidor simulat i executa les proves de punta a punta (ordinador i mòbil).
cd "$(dirname "$0")/.."
node tests/server.test.mjs || exit 1
for m in d m; do
  pkill -f "tests/serve.mjs" 2>/dev/null; sleep .3
  (node tests/serve.mjs 8790 > /tmp/exsrv.log 2>&1 &); sleep 1
  python3 tests/e2e.py $m 2>&1 | grep -v '^\s*-\|retrying\|waiting\|×'
done
