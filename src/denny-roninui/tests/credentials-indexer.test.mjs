import assert from "node:assert/strict";
import { once } from "node:events";
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { readIndexerHeight } from "../overlay/src/lib/umbrel/electrum.server.ts";
import {
  changePassword,
  matchesPassword,
  sessionIdentity,
} from "../overlay/src/lib/umbrel/password.server.ts";

function temporaryEnv(t, values) {
  const before = {};
  for (const [key, value] of Object.entries(values)) {
    before[key] = process.env[key];
    process.env[key] = value;
  }
  t.after(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test("rotation replaces the credential atomically, persists it and invalidates past identities", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "roninui-credential-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const initial = "installPassword123";
  temporaryEnv(t, { RONINUI_DATA_DIR: dir, RONINUI_PASSWORD: initial });
  const firstIdentity = await sessionIdentity();
  assert.equal(await matchesPassword(initial), true);
  assert.equal(await changePassword("wrong", "otherpassword"), false);
  assert.equal(await changePassword(initial, "x".repeat(257)), false);
  assert.equal(await sessionIdentity(), firstIdentity);

  const choices = ["AlphaNewPass123", "BetaNewPass123"];
  const results = await Promise.all(
    choices.map((password) => changePassword(initial, password)),
  );
  const winner = choices[results.indexOf(true)];
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(await matchesPassword(initial), false);
  assert.equal(await matchesPassword(winner), true);
  assert.equal(await matchesPassword(choices[results.indexOf(false)]), false);
  assert.notEqual(await sessionIdentity(), firstIdentity);
  const credentials = path.join(dir, "password");
  assert.match(
    await readFile(credentials, "utf8"),
    /^[0-9a-f]{32}:[0-9a-f]{64}$/,
  );
  if (process.platform !== "win32")
    assert.equal((await stat(credentials)).mode & 0o777, 0o600);
  assert.deepEqual(await readdir(dir), ["password"]);

  const previous = await sessionIdentity();
  assert.equal(await changePassword(winner, winner), true);
  assert.notEqual(await sessionIdentity(), previous);
  await writeFile(credentials, "broken");
  await assert.rejects(matchesPassword(initial), /Invalid password record/);
});

test("Electrum validates a newline-delimited response and bounds bytes before parsing", async (t) => {
  let reply;
  const server = net.createServer((socket) => {
    socket.on("error", () => {});
    let request = "";
    socket.setEncoding("utf8");
    socket.on("data", (chunk) => {
      request += chunk;
      if (!request.includes("\n")) return;
      assert.deepEqual(JSON.parse(request.trim()), {
        id: 1,
        method: "blockchain.headers.subscribe",
        params: [],
      });
      reply(socket);
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  temporaryEnv(t, {
    ELECTRUM_HOST: "127.0.0.1",
    ELECTRUM_PORT: String(server.address().port),
  });

  reply = (s) => {
    s.write('{"id":1,"result":');
    setImmediate(() => s.end('{"height":0}}\n'));
  };
  assert.equal(await readIndexerHeight(), 0);

  const valid = '{"id":1,"result":{"height":910234}}';
  reply = (s) => s.end(valid.padEnd(16384, " ") + "\n");
  assert.equal(await readIndexerHeight(), 910234);
  reply = (s) => s.end(valid + "\n" + "x".repeat(16384));
  assert.equal(await readIndexerHeight(), 910234);

  for (const packet of [
    "null",
    "[]",
    "{}",
    "{",
    '{"id":2,"result":{"height":1}}',
    '{"id":1,"error":"error","result":{"height":1}}',
    '{"id":1,"result":{"height":"1"}}',
    '{"id":1,"result":{"height":-1}}',
    '{"id":1,"result":{"height":0.5}}',
  ]) {
    reply = (s) => s.end(packet + "\n");
    await assert.rejects(
      readIndexerHeight(),
      /Invalid Electrum header response/,
    );
  }
  reply = (s) => s.end(valid.padEnd(16385, " ") + "\n");
  await assert.rejects(readIndexerHeight(), /Invalid Electrum response/);
  reply = (s) => s.end("é".repeat(8193));
  await assert.rejects(readIndexerHeight(), /Invalid Electrum response/);
  reply = (s) => s.end(valid);
  await assert.rejects(readIndexerHeight(), /Electrum connection closed/);
  process.env.ELECTRUM_PORT = "65536";
  await assert.rejects(readIndexerHeight(), /Missing Electrum service address/);
});
