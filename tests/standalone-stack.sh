#!/usr/bin/env bash
# Run on a Linux host with Docker Compose v2, Bash, mikefarah/yq v4, jq and openssl. All state is temporary.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
app=$repo/denny-ronindojo
work=$(mktemp -d)
export APP_ID="roninsmoke$(openssl rand -hex 5)" APP_DATA_DIR="$work/app" UMBREL_ROOT="$work/umbrel"
export EXPORTS_APP_ID=$APP_ID EXPORTS_APP_DIR=$APP_DATA_DIR EXPORTS_TOR_DATA_DIR="$work/umbrel/tor"
export APP_SEED="$(openssl rand -hex 32)" APP_PASSWORD="$(openssl rand -hex 16)"
export APP_BITCOIN_NETWORK=mainnet APP_BITCOIN_NODE_IP=providers APP_BITCOIN_RPC_PORT=28332
export APP_BITCOIN_RPC_USER=fixture APP_BITCOIN_RPC_PASS="$(openssl rand -hex 16)"
export APP_BITCOIN_ZMQ_RAWTX_PORT=28336 APP_BITCOIN_ZMQ_HASHBLOCK_PORT=28337
export APP_ELECTRS_NODE_IP=providers APP_ELECTRS_NODE_PORT=28501
export DEVICE_DOMAIN_NAME=smoke.local TOR_PROXY_IP=providers TOR_PROXY_PORT=28950
export SMOKE_FIXTURE="$repo/tests/standalone-providers.mjs"
export SMOKE_BITCOIN_CLIENT="${SMOKE_BITCOIN_CLIENT:-core}"
case "$SMOKE_BITCOIN_CLIENT" in
  core) expected_provider=bitcoin ;;
  knots)
    expected_provider=bitcoin-knots
    for field in NODE_IP RPC_PORT RPC_USER RPC_PASS ZMQ_RAWTX_PORT ZMQ_HASHBLOCK_PORT NETWORK; do
      var="APP_BITCOIN_$field"
      export "APP_BITCOIN_KNOTS_$field=${!var}"
    done
    # Keep Core's address distinct so the test exercises the explicit Knots selection.
    APP_BITCOIN_NODE_IP=unselected-core ;;
  *) echo "Expected SMOKE_BITCOIN_CLIENT to be core or knots." >&2; exit 2 ;;
esac

# Provide the app-specific entropy interface normally supplied by umbreld.
derive_entropy() {
  printf '%s' "$1" | openssl dgst -sha256 -hmac "$APP_SEED" -r | cut -d' ' -f1
}
mkdir -p "$APP_DATA_DIR" "$EXPORTS_TOR_DATA_DIR"
cp -R "$app/hooks" "$APP_DATA_DIR/"
cp "$app/torrc" "$APP_DATA_DIR/torrc"
cp "$app/soroban.env.template" "$APP_DATA_DIR/soroban.env"
printf 'dependencies:\n  bitcoin: %s\n' "$expected_provider" > "$APP_DATA_DIR/settings.yml"
source "$app/exports.sh"
test "$APP_DENNY_RONINDOJO_BITCOIN_APP_ID" = "$expected_provider"

# The hook creates private app directories with the UID used by each upstream container.
admin=()
if [[ $(id -u) != 0 && $(id -u) != 1000 ]]; then admin=(sudo -n); fi
compose=(docker compose --project-name "$APP_ID" -f "$app/docker-compose.yml" -f "$work/fixture.yml")
cleanup() {
  status=$?
  set +e
  if [[ -f "$work/fixture.yml" ]]; then
    if (( status != 0 )); then "${compose[@]}" ps -a; fi
    "${compose[@]}" down --volumes --remove-orphans --timeout 15 >/dev/null
  fi
  "${admin[@]}" rm -rf -- "$work"
  return "$status"
}
trap cleanup EXIT
"${admin[@]}" env APP_DATA_DIR="$APP_DATA_DIR" APP_DENNY_RONINDOJO_CHAIN="$APP_DENNY_RONINDOJO_CHAIN" APP_DENNY_RONINDOJO_EXPLORER="$APP_DENNY_RONINDOJO_EXPLORER" bash "$app/hooks/pre-start"

# Supply only the platform-owned app proxy definition, service DNS names and external providers.
# Both networks are private. Tor can create its service keys without publishing an onion.
cat > "$work/fixture.yml" <<'YAML'
services:
  app_proxy:
    image: node:24.22.0-bookworm-slim@sha256:91acba91b842bec0bf7ea6f5e09c644c7ccad72c4996ed9616d861d1c7cd60d4
    profiles: [umbrel]
  db:
    container_name: ${APP_ID}_db_1
  node:
    container_name: ${APP_ID}_node_1
  tor:
    container_name: ${APP_ID}_tor_1
  nginx:
    container_name: ${APP_ID}_nginx_1
  soroban:
    container_name: ${APP_ID}_soroban_1
  providers:
    image: node:24.22.0-bookworm-slim@sha256:91acba91b842bec0bf7ea6f5e09c644c7ccad72c4996ed9616d861d1c7cd60d4
    user: "1000:1000"
    networks: [default, dojo]
    environment:
      SMOKE_BITCOIN_CLIENT: ${SMOKE_BITCOIN_CLIENT}
    volumes:
      - ${SMOKE_FIXTURE}:/fixtures.mjs:ro
    command: [node, /fixtures.mjs, serve]
networks:
  default: {internal: true}
  dojo: {internal: true}
YAML
"${compose[@]}" up --detach providers db tor node nginx soroban web

# Use the backend's own MariaDB client and image initialization schema. Credentials stay in the container.
"${compose[@]}" exec -T db sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" mariadb -h 127.0.0.1 -u "$MYSQL_USER" "$MYSQL_DATABASE" --batch --skip-column-names -e "SHOW TABLES" | grep -q .'
"${compose[@]}" exec -T -e "GATEWAY=${APP_ID}_tor_1" -e "ADMIN_KEY=$APP_DENNY_RONINDOJO_ADMIN_KEY" -e "WALLET_KEY=$APP_DENNY_RONINDOJO_API_KEY" providers node /fixtures.mjs probe

if [[ -n ${SMOKE_BROWSER_PYTHON:-} ]]; then
  web_id=$("${compose[@]}" ps -q web)
  web_ip=$(docker inspect --format "{{(index .NetworkSettings.Networks \"${APP_ID}_default\").IPAddress}}" "$web_id")
  "$SMOKE_BROWSER_PYTHON" "$repo/tests/http-sign-in.py" "$web_ip"
fi
