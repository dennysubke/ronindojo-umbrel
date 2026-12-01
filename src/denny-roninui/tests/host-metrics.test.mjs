import assert from "node:assert/strict";
import { test, mock } from "node:test";

const root = "/sys/class/thermal/thermal_zone0";
const cpuDetails = [
  "processor : 0\nmodel name : Intel N150\nphysical id : 0\ncore id : 0",
  "processor : 1\nmodel name : Intel N150\nphysical id : 0\ncore id : 1",
].join("\n\n");
const mem =
  "MemTotal: 100 kB\nMemFree: 20 kB\nMemAvailable: 45 kB\nSwapTotal: 10 kB\nSwapFree: 8 kB\n";
const files = new Map([
  ["/proc/cpuinfo", cpuDetails],
  ["/proc/meminfo", mem],
  ["/proc/uptime", "100.31 23.0"],
  [root + "/type", "x86_pkg_temp"],
  [root + "/temp", "44625"],
  ["/sys/devices/system/cpu/cpu0/cpufreq/base_frequency", "1600000"],
]);
let stat = 0;
const fs = mock.module("node:fs/promises", {
  exports: {
    readFile: async (path) => {
      if (path === "/proc/stat")
        return ++stat % 2 === 1
          ? "cpu  10 0 0 10 0 0 0 0 5 0"
          : "cpu  13 0 0 11 0 0 0 0 5 0";
      if (!files.has(path)) throw Error("not available");
      return files.get(path);
    },
    readdir: async (path) =>
      path === "/sys/class/thermal" ? ["thermal_zone0"] : [],
    statfs: async (path) => {
      assert.equal(path, "/data");
      return { blocks: 100, bfree: 30, bavail: 20, bsize: 2048 };
    },
  },
});
test("host metrics use kernel and actual app volume, confirmed Umbrel device discovery and never expose device ID", async () => {
  const request = mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "http://host.docker.internal/trpc/system.discoveryInfo");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers, undefined);
    return Response.json({
      result: {
        data: {
          id: "private identifier",
          device: "Umbrel Home",
          version: "2.0.0",
        },
      },
    });
  });
  const { getHostMetrics } =
    await import("../overlay/src/server/umbrel-host-metrics.server.ts?test=1");
  process.env.UMBREL_HOSTNAME = "umbrel.local";
  process.env.UMBREL_LAN_DETAILS = JSON.stringify({
    address: "172.20.1.30",
    prefix: 21,
    interface: "eth0",
    mac: "12:02:ff:23:34:11",
    type: "Ethernet",
  });
  const [a, b] = await Promise.all([getHostMetrics(), getHostMetrics()]);
  assert.equal(a, b);
  assert.deepEqual(a, {
    device: "Umbrel Home",
    osVersion: "2.0.0",
    hostname: "umbrel.local",
    lanIPv4: "172.20.1.30",
    network: {
      address: "172.20.1.30",
      name: "eth0",
      type: "Ethernet",
      mac: "12:02:ff:23:34:11",
      subnet: "255.255.248.0",
    },
    cpu: {
      model: "Intel N150",
      logicalCores: 2,
      physicalCores: 2,
      loadPercent: 75,
      temperatureC: 44.625,
      baseGHz: 1.6,
    },
    memory: {
      total: 102400,
      free: 20480,
      available: 46080,
      used: 56320,
      swapTotal: 10240,
      swapUsed: 2048,
    },
    storage: { total: 204800, used: 143360, available: 40960, usePercent: 70 },
    uptimeSeconds: 100,
  });
  assert.equal(request.mock.callCount(), 1);
  request.mock.restore();
});
test("missing resources remain unavailable; kernel memory and CPU collection survive", async () => {
  const request = mock.method(globalThis, "fetch", async () => {
    throw Error("offline");
  });
  const { getHostMetrics } =
    await import("../overlay/src/server/umbrel-host-metrics.server.ts?test=2");
  files.delete(root + "/temp");
  files.delete("/sys/devices/system/cpu/cpu0/cpufreq/base_frequency");
  process.env.UMBREL_LAN_DETAILS = "malformed";
  process.env.UMBREL_LAN_IPV4 = "not-an-address";
  const a = await getHostMetrics();
  assert.equal(a.cpu.temperatureC, null);
  assert.equal(a.cpu.baseGHz, null);
  assert.equal(a.osVersion, null);
  assert.equal(a.device, null);
  assert.equal(a.lanIPv4, null);
  assert.equal(a.network, null);
  assert.equal(a.cpu.loadPercent, 75);
  request.mock.restore();
  fs.restore();
});
