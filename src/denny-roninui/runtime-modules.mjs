import { createRequire } from "node:module";
import { glob, open, readdir, realpath, rm } from "node:fs/promises";
import path from "node:path";

const [project, output] = process.argv.slice(2).map((value) => path.resolve(value));
const nitro = await realpath(path.join(project, "node_modules/nitro/package.json"));
const { traceNodeModules } = await import(createRequire(nitro).resolve("nf3"));

// Include every lazy route and worker entry. Importing only the HTTP listener
// does not cover the Boltzmann worker or every server-side route.
const entries = [];
for await (const file of glob(".output/server/**/*.mjs", { cwd: project })) {
  entries.push(path.join(project, file));
}
if (!entries.length) throw new Error("Missing production server modules");

await traceNodeModules(entries.sort(), {
  rootDir: project,
  outDir: output,
  nft: { base: project },
  hooks: {
    async tracedPackages(packages) {
      for (const pkg of Object.values(packages)) {
        for (const version of Object.values(pkg.versions)) {
          for (const file of await readdir(version.path, { withFileTypes: true })) {
            if (file.isFile() && /^(?:licen[sc]e|notice|copyright)(?:[.-]|$)/i.test(file.name)) {
              version.files.push(path.join(version.path, file.name));
            }
          }
        }
      }
    },
  },
});

// The SSH client includes a Pageant helper for Windows. Umbrel runs Linux.
await rm(path.join(output, "node_modules/ssh2/util/pagent.exe"), { force: true });

// Optional native accelerators have JavaScript fallbacks. Catch new compiled
// dependencies before sharing one payload between ARM64 and AMD64.
const modules = path.join(output, "node_modules");
for (const item of await readdir(modules, { recursive: true, withFileTypes: true })) {
  const fullPath = path.join(item.parentPath, item.name);
  if (item.isSymbolicLink()) {
    if (!(await realpath(fullPath)).startsWith(modules + path.sep)) {
      throw new Error(`The runtime contains an external link: ${fullPath}`);
    }
    continue;
  }
  if (!item.isFile()) continue;
  const file = await open(fullPath, "r");
  try {
    const magic = Buffer.alloc(4);
    await file.read(magic, 0, magic.length, 0);
    const binary = ["7f454c46", "feedface", "feedfacf", "cefaedfe", "cffaedfe"].includes(magic.toString("hex"));
    if (binary || /\.(?:exe|node|dylib|dll|so)(?:\.\d+)*$/i.test(item.name)) {
      throw new Error(`The cross-platform runtime contains a native binary: ${fullPath}`);
    }
  } finally {
    await file.close();
  }
}
