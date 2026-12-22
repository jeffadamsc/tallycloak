#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/opt/node@24/bin:/usr/local/opt/node@24/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)'; then
  print 'Install Node.js 24 LTS or newer and reopen this launcher.'
  exit 1
fi
if [[ ! -d node_modules/oauth4webapi || ! -d node_modules/pngjs ]]; then
  npm ci --no-fund --no-audit
fi
export TALLYCLOAK_OPEN=1
exec npm start
