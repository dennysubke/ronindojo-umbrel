import { createConnection } from "node:net";

const maxResponseBytes = 16_384;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readHeight(response: Buffer) {
  const reply: unknown = JSON.parse(response.toString("utf8"));
  if (
    isRecord(reply) &&
    reply.id === 1 &&
    !reply.error &&
    isRecord(reply.result)
  ) {
    const height = reply.result.height;
    if (
      typeof height === "number" &&
      Number.isSafeInteger(height) &&
      height >= 0
    )
      return height;
  }
  throw new Error("Invalid Electrum header response");
}

export function readIndexerHeight(): Promise<number> {
  const host = process.env.ELECTRUM_HOST;
  const port = Number(process.env.ELECTRUM_PORT);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    return Promise.reject(new Error("Missing Electrum service address"));
  }
  // oxlint-disable-next-line effecttsgo/new-promise -- Bridge a bounded TCP reply into a cancellable-by-timeout operation.
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port });
    const timer = setTimeout(
      () => socket.destroy(new Error("Electrum timed out")),
      3500,
    );
    const parts: Buffer[] = [];
    let bytes = 0;
    socket.once("connect", () => {
      socket.write(
        JSON.stringify({
          id: 1,
          method: "blockchain.headers.subscribe",
          params: [],
        }) + "\n",
      );
    });
    socket.on("data", (chunk: Buffer) => {
      const newline = chunk.indexOf(10);
      const part = newline < 0 ? chunk : chunk.subarray(0, newline);
      bytes += part.length;
      if (bytes > maxResponseBytes) {
        socket.destroy(new Error("Invalid Electrum response"));
        return;
      }
      parts.push(part);
      if (newline < 0) return;
      try {
        resolve(readHeight(Buffer.concat(parts, bytes)));
        socket.destroy();
      } catch {
        socket.destroy(new Error("Invalid Electrum header response"));
      }
    });
    socket.once("error", reject);
    socket.once("close", () => {
      clearTimeout(timer);
      reject(new Error("Electrum connection closed"));
    });
  });
}
