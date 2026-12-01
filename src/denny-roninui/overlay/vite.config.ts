import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

import { contentSecurityPolicy } from "./src/lib/content-security-policy.js";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  optimizeDeps: {
    // Server-only packages must not enter Vite's browser dependency optimizer.
    exclude: ["dockerode", "@effect/platform-node", "systeminformation"],
  },
  build: {
    rolldownOptions: {
      external: [
        "dockerode",
        "@dojo-tools/boltzmann",
        "@effect/platform-node",
        "jose",
        "systeminformation",
      ],
      onLog(level, log, defaultHandler) {
        // disable logging Rolldown's complaints about "use client" directive
        if (
          log.code === "MODULE_LEVEL_DIRECTIVE" &&
          log.message.includes('"use client"') &&
          log.message.includes("node_modules/")
        ) {
          return;
        }

        defaultHandler(level, log);
      },
    },
  },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    nitro({
      routeRules: {
        // Keep existing download links while serving the archive as a file, without HTTP gzip decoding.
        "/source.tar.gz": { redirect: "/source.tgz" },
        "/**": {
          headers: { "Content-Security-Policy": contentSecurityPolicy },
        },
      },
    }),
    viteReact(),
  ],
});
