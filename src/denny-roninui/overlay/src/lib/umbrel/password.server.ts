// oxlint-disable-next-line effecttsgo/node-builtin-import -- Use Node’s scrypt and constant-time buffer comparison.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
// oxlint-disable-next-line effecttsgo/node-builtin-import -- Atomically replace one private credential file.
import { readFile, rename, rm, writeFile } from "node:fs/promises";
// oxlint-disable-next-line effecttsgo/node-builtin-import -- Resolve the configured local volume.
import path from "node:path";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
async function derive(password: string, salt: string) {
  const result: unknown = await scryptAsync(password, salt, 32);
  if (!Buffer.isBuffer(result))
    throw new Error("Cannot derive password digest");
  return result;
}
const passwordFile = () =>
  path.join(
    process.env.RONINUI_DATA_DIR?.length
      ? process.env.RONINUI_DATA_DIR
      : "/data",
    "password",
  );
const digest = (value: string) => createHash("sha256").update(value).digest();

async function record() {
  try {
    return await readFile(passwordFile(), "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return null;
    throw error;
  }
}

// Include the credential version in the signed session. Replacing the credential
// invalidates cookies issued with the previous password.
export async function sessionIdentity() {
  const credential = (await record()) ?? process.env.RONINUI_PASSWORD;
  if (!credential) throw new Error("Missing Umbrel app password");
  return digest(credential).toString("hex");
}

export async function matchesPassword(password: string) {
  if (!password || password.length > 256) return false;
  const stored = await record();
  if (stored === null) {
    const initial = process.env.RONINUI_PASSWORD;
    return !!initial && timingSafeEqual(digest(initial), digest(password));
  }
  if (!/^[0-9a-f]{32}:[0-9a-f]{64}$/.test(stored))
    throw new Error("Invalid password record");
  const salt = stored.slice(0, 32);
  const hash = stored.slice(33);
  return timingSafeEqual(
    Buffer.from(hash, "hex"),
    await derive(password, salt),
  );
}

let changing = false;
export async function changePassword(current: string, replacement: string) {
  if (changing || !replacement || replacement.length > 256) return false;
  changing = true;
  try {
    if (!(await matchesPassword(current))) return false;
    const salt = randomBytes(16).toString("hex");
    const hash = await derive(replacement, salt);
    const file = passwordFile();
    const temporary = file + "." + salt;
    await writeFile(temporary, salt + ":" + hash.toString("hex"), {
      mode: 0o600,
      flag: "wx",
    });
    try {
      await rename(temporary, file);
    } finally {
      await rm(temporary, { force: true });
    }
    return true;
  } finally {
    changing = false;
  }
}
