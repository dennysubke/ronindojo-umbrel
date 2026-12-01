import assert from "node:assert/strict";
import test from "node:test";
import { getUmbrelSystemUrl } from "./umbrel-system-links.ts";

const app = "http://umbrel.local:8470/system?private=keep";

test("system power links open native owner confirmation and discard app query parameters", () => {
  assert.equal(
    getUmbrelSystemUrl("restart", "http://umbrel.local:10123/system"),
    null,
  );
  for (const action of ["restart", "shutdown"] as const) {
    assert.equal(
      getUmbrelSystemUrl(action, app),
      `http://umbrel.local/settings?dialog=${action}`,
    );
  }
  assert.equal(
    getUmbrelSystemUrl("software-update", app),
    "http://umbrel.local/settings/software-update",
  );
});

test("app and system log dialogs target the selected service", () => {
  assert.equal(
    getUmbrelSystemUrl({ appLogs: "denny-roninui" }, app),
    "http://umbrel.local/settings?dialog=troubleshoot&app=denny-roninui",
  );
  assert.equal(
    getUmbrelSystemUrl("system-logs", app),
    "http://umbrel.local/settings?dialog=troubleshoot&troubleshoot-target=umbrelos",
  );
  assert.throws(() => getUmbrelSystemUrl({ appLogs: "../settings?foo" }, app));
});

test("the reverse-proxy and Tor dashboard origins must be explicit", () => {
  assert.equal(getUmbrelSystemUrl("settings", "https://app.example.org"), null);
  assert.equal(getUmbrelSystemUrl("settings", "http://app.onion"), null);
  assert.equal(
    getUmbrelSystemUrl("settings", "http://app.onion", "http://dash.onion"),
    "http://dash.onion/settings",
  );
  assert.throws(() =>
    getUmbrelSystemUrl("settings", "http://app.onion", "http://umbrel.local"),
  );
  assert.throws(() =>
    getUmbrelSystemUrl("settings", app, "https://name:password@home.local"),
  );
  assert.throws(() => getUmbrelSystemUrl("settings", app, "javascript:1"));
});

test("the bundled Dojo uses its own app settings", () => {
  assert.equal(
    getUmbrelSystemUrl({ appSettings: "denny-roninui" }, app),
    "http://umbrel.local/?dialog=app-settings&app=denny-roninui",
  );
});
