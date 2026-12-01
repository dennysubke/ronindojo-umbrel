// oxlint-disable-next-line effecttsgo/node-builtin-import -- Node statfs reads the mounted host data volume.
import { readFile, readdir, statfs } from "node:fs/promises";
import { isIPv4 } from "node:net";
import { performance } from "node:perf_hooks";

// oxlint-disable-next-line effecttsgo/node-builtin-import -- Independent kernel counter sampling interval.
import { setTimeout as delay } from "node:timers/promises";

async function readOptional(path: string) {
  try {
    return (await readFile(path, "utf8")).trim();
  } catch {
    return null;
  }
}

async function listOptional(path: string) {
  try {
    return await readdir(path);
  } catch {
    return [];
  }
}

function cpuTimes(raw: string | null) {
  if (!raw) return null;
  const line = /^cpu\s+([^\n]+)/m.exec(raw)?.[1];
  if (!line) return null;
  // The guest counters are already included in user/nice.
  const values = line.trim().split(/\s+/).slice(0, 8).map(Number);
  if (values.length < 4 || !values.every(Number.isFinite)) return null;
  return {
    total: values.reduce((sum, value) => sum + value, 0),
    idle: (values[3] ?? 0) + (values[4] ?? 0),
  };
}

async function cpuLoad() {
  const first = cpuTimes(await readOptional("/proc/stat"));
  if (!first) return null;
  await delay(250);
  const last = cpuTimes(await readOptional("/proc/stat"));
  if (!last || last.total <= first.total || last.idle < first.idle) return null;
  return (
    100 * Math.max(0, 1 - (last.idle - first.idle) / (last.total - first.total))
  );
}

function memoryInfo(raw: string | null) {
  if (!raw) return null;
  const bytes = new Map<string, number>();
  for (const match of raw.matchAll(/^(\w+):\s+(\d+) kB$/gm)) {
    if (match[1]) bytes.set(match[1], Number(match[2]) * 1024);
  }
  const total = bytes.get("MemTotal");
  const free = bytes.get("MemFree");
  const available = bytes.get("MemAvailable");
  const swapTotal = bytes.get("SwapTotal");
  const swapFree = bytes.get("SwapFree");
  if (
    total === undefined ||
    free === undefined ||
    available === undefined ||
    swapTotal === undefined ||
    swapFree === undefined ||
    total <= 0
  )
    return null;
  return {
    total,
    free,
    available,
    used: total - available,
    swapTotal,
    swapUsed: swapTotal - swapFree,
  };
}

function cpuInfo(raw: string | null) {
  const blocks = raw?.split(/\n\s*\n/) ?? [];
  const cores = new Set<string>();
  let model: string | null = null;
  let logicalCores = 0;
  let missingTopology = false;
  for (const block of blocks) {
    if (!/^processor\s*:\s*\d+/m.test(block)) continue;
    logicalCores += 1;
    model ??= /^model name\s*:\s*(.+)$/m.exec(block)?.[1]?.trim() ?? null;
    const socket = /^physical id\s*:\s*(\d+)/m.exec(block)?.[1];
    const core = /^core id\s*:\s*(\d+)/m.exec(block)?.[1];
    if (socket !== undefined && core !== undefined)
      cores.add(socket + ":" + core);
    else missingTopology = true;
  }
  return {
    model,
    logicalCores: logicalCores || null,
    physicalCores: missingTopology ? null : cores.size || null,
  };
}

function millidegrees(raw: string | null) {
  if (raw === null || !/^-?\d+$/.test(raw)) return null;
  const value = Number(raw) / 1000;
  return value >= -40 && value <= 150 ? value : null;
}

async function readZone(zone: string) {
  const dir = `/sys/class/thermal/${zone}`;
  const kind = await readOptional(`${dir}/type`);
  if (!kind || !/^(?:x86_pkg_temp|(?:cpu|soc)(?:[-_].*)?)$/i.test(kind))
    return null;
  return millidegrees(await readOptional(`${dir}/temp`));
}

async function readHwmon(name: string) {
  const dir = `/sys/class/hwmon/${name}`;
  const driver = await readOptional(`${dir}/name`);
  if (driver !== "coretemp" && driver !== "k10temp") return [];
  const files = (await listOptional(dir)).filter((file) =>
    /^temp\d+_label$/.test(file),
  );
  return Promise.all(
    files.map(async (file) => {
      const label = await readOptional(`${dir}/${file}`);
      if (!label || !/^(Package id \d+|Tdie|Core \d+)$/i.test(label))
        return null;
      const input = file.replace("_label", "_input");
      return millidegrees(await readOptional(`${dir}/${input}`));
    }),
  );
}

async function cpuTemperature() {
  const zones = (await listOptional("/sys/class/thermal")).filter((zone) =>
    /^thermal_zone\d+$/.test(zone),
  );
  const values = (await Promise.all(zones.map(readZone))).filter(
    (value) => value !== null,
  );
  if (values.length > 0) return Math.max(...values);
  const devices = (await listOptional("/sys/class/hwmon")).filter((name) =>
    /^hwmon\d+$/.test(name),
  );
  const sensors = (await Promise.all(devices.map(readHwmon)))
    .flat()
    .filter((value) => value !== null);
  return sensors.length ? Math.max(...sensors) : null;
}

async function dataVolume() {
  // /data is the persistent Umbrel data volume mounted into the app.
  try {
    const fs = await statfs("/data");
    if (fs.blocks <= 0 || fs.bsize <= 0) return null;
    const total = fs.bsize * fs.blocks;
    const used = fs.bsize * (fs.blocks - fs.bfree);
    return {
      total,
      used,
      available: fs.bsize * fs.bavail,
      usePercent: (100 * used) / total,
    };
  } catch {
    return null;
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

type Device = { device: string | null; osVersion: string | null };

async function discoverDevice(): Promise<Device> {
  try {
    // umbreld explicitly exposes this route to unauthenticated discovery clients.
    // Send no session, never follow redirects and retain no discovery identifier.
    const response = await fetch(
      "http://host.docker.internal/trpc/system.discoveryInfo",
      {
        redirect: "error",
        signal: AbortSignal.timeout(1500),
      },
    );
    if (response.ok) {
      const value: unknown = await response.json();
      if (record(value) && record(value.result) && record(value.result.data)) {
        const { device, version } = value.result.data;
        return {
          device: typeof device === "string" ? device : null,
          osVersion: typeof version === "string" ? version : null,
        };
      }
    }
  } catch {
    // Older systems or a disabled LAN HTTP interface may not offer discovery.
  }
  return { device: null, osVersion: null };
}

let discovery: Promise<Device> | undefined;
let discoveryExpires = 0;

export function getUmbrelDeviceInfo(): Promise<Device> {
  if (!discovery || performance.now() >= discoveryExpires) {
    discoveryExpires = performance.now() + 60_000;
    discovery = discoverDevice();
  }
  return discovery;
}

function lanInterface() {
  try {
    const value: unknown = JSON.parse(process.env.UMBREL_LAN_DETAILS ?? "null");
    if (
      !record(value) ||
      typeof value.address !== "string" ||
      !isIPv4(value.address)
    )
      return null;
    const prefix = value.prefix;
    let mask: string | null = null;
    if (
      typeof prefix === "number" &&
      Number.isInteger(prefix) &&
      prefix >= 0 &&
      prefix <= 32
    ) {
      // Render the host-provided CIDR prefix as the four subnet-mask octets.
      const octets = [0, 8, 16, 24].map((firstBit) => {
        const networkBits = Math.max(0, Math.min(8, prefix - firstBit));
        return 256 - 2 ** (8 - networkBits);
      });
      mask = octets.join(".");
    }
    return {
      address: value.address,
      name: typeof value.interface === "string" ? value.interface : null,
      type: typeof value.type === "string" ? value.type : null,
      mac:
        typeof value.mac === "string" &&
        /^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(value.mac)
          ? value.mac
          : null,
      subnet: mask,
    };
  } catch {
    return null;
  }
}

async function collectMetrics() {
  const [
    inventory,
    loadPercent,
    temperatureC,
    mem,
    up,
    storage,
    discoveryInfo,
    clock,
  ] = await Promise.all([
    readOptional("/proc/cpuinfo"),
    cpuLoad(),
    cpuTemperature(),
    readOptional("/proc/meminfo"),
    readOptional("/proc/uptime"),
    dataVolume(),
    getUmbrelDeviceInfo(),
    readOptional("/sys/devices/system/cpu/cpu0/cpufreq/base_frequency"),
  ]);
  const uptime = Number.parseFloat(up ?? "");
  const network = lanInterface();
  const lan = network?.address ?? process.env.UMBREL_LAN_IPV4;
  const baseKHz = Number(clock);
  return {
    ...discoveryInfo,
    hostname: process.env.UMBREL_HOSTNAME?.trim()
      ? process.env.UMBREL_HOSTNAME
      : null,
    lanIPv4: lan && isIPv4(lan) ? lan : null,
    network,
    cpu: {
      ...cpuInfo(inventory),
      loadPercent,
      temperatureC,
      baseGHz:
        Number.isFinite(baseKHz) && baseKHz > 0 ? baseKHz / 1_000_000 : null,
    },
    memory: memoryInfo(mem),
    storage,
    uptimeSeconds: Number.isFinite(uptime) ? Math.floor(uptime) : null,
  };
}

let snapshot: ReturnType<typeof collectMetrics> | undefined;
let snapshotExpires = 0;

export function getHostMetrics(): ReturnType<typeof collectMetrics> {
  if (!snapshot || performance.now() >= snapshotExpires) {
    snapshotExpires = performance.now() + 2_000;
    snapshot = collectMetrics();
  }
  return snapshot;
}
