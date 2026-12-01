import { readdir, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const packages = new Map();

// Production dependencies include packages embedded into both browser and server
// chunks. Walking only the server trace would omit the bundled font licences.
async function collect(directory) {
  const resolved = await realpath(directory);
  const pkg = JSON.parse(await readFile(path.join(resolved, "package.json"), "utf8"));
  const label = `${pkg.name}@${pkg.version}`;
  if (packages.has(label) || pkg.os || pkg.cpu || pkg.libc) return;
  const documents = [];
  packages.set(label, documents);
  for (const entry of (await readdir(resolved, { withFileTypes: true })).sort((a,b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    if (entry.isFile() && /^(?:licen[sc]es?|notices?|copyright|copying|ofl)(?:[._-]|$)/i.test(entry.name)) {
      documents.push((await readFile(path.join(resolved, entry.name), "utf8")).trim());
    }
  }
  if (!documents.length && typeof pkg.license === "string") documents.push(`Declared license: ${pkg.license}`);
  const dependencies = { ...pkg.dependencies, ...pkg.peerDependencies, ...pkg.optionalDependencies };
  const siblingModules = resolved.slice(0, resolved.lastIndexOf("/node_modules/") + "/node_modules".length);
  for (const name of Object.keys(dependencies).sort()) {
    // All pnpm package snapshots use sibling links for the resolved versions.
    try {
      await collect(path.join(siblingModules, name));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

const manifest = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
for (const name of Object.keys(manifest.dependencies).sort()) await collect(path.join(root, "node_modules", name));
const text = ["RoninUI third-party notices", ...[...packages.keys()].sort().map((name) =>
  [name, ...packages.get(name)].join("\n\n")
)].join("\n\n----------------------------------------\n\n");
await writeFile(path.join(root, "public/third-party-notices.txt"), text + "\n");
