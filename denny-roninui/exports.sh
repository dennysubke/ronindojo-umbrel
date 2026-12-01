# Capture only the active LAN interface's display fields. Route lookup is local.
_denny_roninui_lan_details() {
  local route iface address wireless
  route="$(ip -j -4 route get 192.0.2.1 2>/dev/null)" || return 0
  iface="$(jq -er '.[0].dev // empty' <<< "${route}")" || return 0
  address="$(jq -er '.[0].prefsrc // .[0].src // empty' <<< "${route}")" || return 0
  [[ "${iface}" =~ ^[[:alnum:]_.:-]+$ ]] || return 0
  wireless=false
  if [[ -d "/sys/class/net/${iface}/wireless" ]]; then wireless=true; fi
  ip -j -4 address show dev "${iface}" 2>/dev/null |
    jq -ce --arg address "${address}" --argjson wifi "${wireless}" '
      .[0] | (.addr_info[] | select(.local == $address)) as $ipv4 |
      {address: $address, interface: .ifname, prefix: $ipv4.prefixlen,
       type: (if $wifi then "Wi-Fi" elif .link_type == "ether" then "Ethernet" else .link_type end),
       mac: .address}' || true
}
export APP_DENNY_RONINUI_LAN_DETAILS="$(_denny_roninui_lan_details)"
export APP_DENNY_RONINUI_LAN_IPV4="$(jq -r '.address // empty' <<< "${APP_DENNY_RONINUI_LAN_DETAILS}" 2>/dev/null || true)"
unset -f _denny_roninui_lan_details

case "${APP_DOJO_INDEXER_BATCH_SUPPORT:-}" in
  active)   APP_DENNY_RONINUI_ELECTRUM_ONION="${APP_FULCRUM_RPC_HIDDEN_SERVICE:-}" ;;
  *)        APP_DENNY_RONINUI_ELECTRUM_ONION="${APP_ELECTRS_RPC_HIDDEN_SERVICE:-}" ;;
esac
APP_DENNY_RONINUI_MEMPOOL_ONION=""
if [[ "${REMOTE_TOR_ACCESS:-false}" == "true" ]]; then
  APP_DENNY_RONINUI_MEMPOOL_ONION="${APP_MEMPOOL_HIDDEN_SERVICE:-}"
fi
# Some dependency exports use notyetset.onion until their Tor keys exist.
[[ "$APP_DENNY_RONINUI_ELECTRUM_ONION" =~ ^[a-z2-7]{56}\.onion$ ]] || APP_DENNY_RONINUI_ELECTRUM_ONION=""
[[ "$APP_DENNY_RONINUI_MEMPOOL_ONION" =~ ^[a-z2-7]{56}\.onion$ ]] || APP_DENNY_RONINUI_MEMPOOL_ONION=""
export APP_DENNY_RONINUI_ELECTRUM_ONION APP_DENNY_RONINUI_MEMPOOL_ONION

# A Dojo using Bitcoin Knots exports the provider's IP as the Bitcoin RPC host.
APP_DENNY_RONINUI_BITCOIN_APP_ID=bitcoin
if [[ -n "${APP_BITCOIN_KNOTS_NODE_IP:-}" && "${APP_BITCOIN_NODE_IP:-}" == "$APP_BITCOIN_KNOTS_NODE_IP" ]]; then
  APP_DENNY_RONINUI_BITCOIN_APP_ID=bitcoin-knots
fi
export APP_DENNY_RONINUI_BITCOIN_APP_ID
