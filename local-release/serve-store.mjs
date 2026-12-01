import http from "node:http";
import { spawn } from "node:child_process";

const repository = process.argv[2] || "/store";
const port = Number(process.env.PORT ?? "18080");
const host = process.env.HOST ?? "127.0.0.1";

// Umbreld uses isomorphic-git's shallow smart-HTTP clone. This server exposes
// upload-pack (read only) for a single fixed repository. It has no push route.
const server = http.createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  const advertise = request.method === "GET" && url.pathname === "/store.git/info/refs"
    && url.searchParams.get("service") === "git-upload-pack";
  const fetch = request.method === "POST" && url.pathname === "/store.git/git-upload-pack";
  if (!advertise && !fetch) {
    response.writeHead(404);
    response.end();
    return;
  }
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", advertise
    ? "application/x-git-upload-pack-advertisement"
    : "application/x-git-upload-pack-result");

  const git = spawn("git", [
    "upload-pack", "--stateless-rpc", ...(advertise ? ["--advertise-refs"] : []), repository,
  ], { stdio: ["pipe", "pipe", "inherit"] });
  if (advertise) response.write("001e# service=git-upload-pack\n0000");
  git.on("error", () => response.destroy());
  git.stdin.on("error", () => { /* Peer may have stopped negotiation early. */ });
  git.stdout.pipe(response, { end: false });
  git.on("close", code => code === 0 ? response.end() : response.destroy());
  response.on("close", () => git.kill());
  request.pipe(git.stdin);
});
server.listen(port, host);
