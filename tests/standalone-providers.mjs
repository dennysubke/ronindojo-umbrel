import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';

// A read-only Bitcoin/Electrum provider at the mainnet genesis block. Dojo,
// MariaDB, Tor and NGINX run from the exact images and config in the app.
const genesis = '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f';
const header = '01000000' + '00'.repeat(32)
  + '3ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a'
  + '29ab5f49ffff001d1dac2b7c';
const block = {hash: genesis, height: 0, time: 1231006505, tx: []};
const subversion = process.env.SMOKE_BITCOIN_CLIENT === 'knots'
  ? '/Satoshi:29.0.0/Knots:20250518/' : '/Satoshi:29.0.0/';
const rpc = new Map(Object.entries({
  getblockhash: genesis, getbestblockhash: genesis, getblockcount: 0,
  getblock: block, getblockheader: block,
  getblockchaininfo: {chain: 'main', blocks: 0, headers: 0, bestblockhash: genesis, initialblockdownload: true},
  getrawmempool: [], getmempoolinfo: {size: 0, bytes: 0, usage: 0},
  getnetworkinfo: {version: 290000, subversion, connections: 0}, getnetworkhashps: 0,
  estimatesmartfee: {blocks: 2, errors: ['Insufficient data']},
}));
const electrum = new Map(Object.entries({
  'server.version': ['smoke', '1.4'],
  'blockchain.headers.subscribe': {height: 0, hex: header},
  'blockchain.block.header': header,
  'blockchain.scripthash.get_history': [],
}));
function reply(input, methods) {
  if (Array.isArray(input)) return input.map((item) => reply(item, methods));
  return methods.has(input.method)
    ? {id: input.id, result: methods.get(input.method), error: null}
    : {id: input.id, result: null, error: {code: -32601, message: 'Unsupported fixture method'}};
}
function serve() {
  http.createServer(async (req, res) => {
    try {
      let body = '';
      for await (const chunk of req) body += chunk.toString();
      res.writeHead(200, {'Content-Type': 'application/json'});
      res.end(JSON.stringify(reply(JSON.parse(body), rpc)));
    } catch { res.destroy(); }
  }).listen(28332, '0.0.0.0');
  net.createServer((socket) => {
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('error', () => socket.destroy());
    socket.on('data', (data) => {
      buffer += data;
      for (let end; (end = buffer.indexOf('\n')) >= 0;) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        try { socket.write(JSON.stringify(reply(JSON.parse(line), electrum)) + '\n'); }
        catch { socket.destroy(); return; }
      }
    });
  }).listen(28501, '0.0.0.0');
}
async function waitForDojo(description, check) {
  const deadline = Date.now() + 180_000;
  let lastError;
  do {
    try { return await check(); }
    catch (error) { lastError = error; await delay(1500); }
  } while (Date.now() < deadline);
  throw new Error(description, {cause: lastError});
}

async function probe() {
  const {GATEWAY, ADMIN_KEY, WALLET_KEY} = process.env;
  assert(GATEWAY && ADMIN_KEY && WALLET_KEY && ADMIN_KEY !== WALLET_KEY, 'Expected independent app keys');
  const api = `http://${GATEWAY}:8080/v2`;
  const login = (key) => fetch(`${api}/auth/login`, {
    method: 'POST', body: new URLSearchParams({apikey: key}), signal: AbortSignal.timeout(3000),
  });
  // The HTTP entrypoint starts after Dojo's account process binds its socket.
  const token = await waitForDojo('Dojo login did not become ready', async () => {
    const res = await login(ADMIN_KEY);
    if (!res.ok) throw new Error(`Login returned HTTP ${res.status}`);
    const access = (await res.json()).authorizations?.access_token;
    assert(typeof access === 'string' && access, 'Empty Dojo access token');
    return access;
  });
  // The tracker listens only after accepting the Bitcoin provider. Omitting
  // the block range verifies the authenticated handler without starting a rescan.
  await waitForDojo('Dojo tracker did not become ready', async () => {
    const res = await fetch(`${api}/tracker/support/rescan`, {
      headers: {authorization: `Bearer ${token}`}, signal: AbortSignal.timeout(3000),
    });
    assert.equal(res.status, 400, 'Tracker should request a block range');
    assert.equal((await res.json()).error, 'Invalid request arguments');
  });
  const pair = await fetch(`${api}/support/pairing`, {
    headers: {authorization: `Bearer ${token}`}, signal: AbortSignal.timeout(5000),
  });
  assert.equal(pair.status, 200, 'Authenticated pairing endpoint');
  const {pairing} = await pair.json();
  assert.equal(pairing.type, 'dojo.api');
  assert(typeof pairing.version === 'string' && pairing.version.length, 'Dojo version missing');
  assert(pairing.apikey === WALLET_KEY, 'Pairing must use this install’s wallet credential');
  const address = await fetch(`http://${GATEWAY}:8081/onion`, {signal: AbortSignal.timeout(5000)});
  assert.equal(address.status, 200, 'Internal onion hostname endpoint');
  assert(/^[a-z2-7]{56}\.onion$/.test((await address.text()).trim()), 'Tor v3 address missing');
  assert([400, 401, 403].includes((await login('deliberately-invalid-fixture-key')).status), 'Invalid credential accepted');
  console.log('Verified real Dojo tracker startup, admin login, wallet pairing, onion hostname and credential rejection.');

  const signIn = await fetch('http://web:8470/sign-in', {signal: AbortSignal.timeout(10000)});
  assert.equal(signIn.status, 200, 'RoninUI sign-in page');
  assert.match(await signIn.text(), /type="password"/i, 'Missing RoninUI sign-in form');
  const source = await fetch('http://web:8470/source.tgz', {signal: AbortSignal.timeout(15000)});
  assert.equal(source.status, 200, 'RoninUI corresponding source');
  const srcBytes = new Uint8Array(await source.arrayBuffer());
  assert.deepEqual([...srcBytes.subarray(0, 3)], [0x1f, 0x8b, 0x08], 'Expected a gzip source archive');
  console.log('Verified the shipped RoninUI sign-in form and source download.');
}
if (process.argv[2] === 'serve') serve();
else if (process.argv[2] === 'probe') await probe();
else throw new Error('Expected serve or probe');
