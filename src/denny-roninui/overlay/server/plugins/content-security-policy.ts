import { definePlugin } from "nitro";
import { contentSecurityPolicy } from "../../src/lib/content-security-policy";

const httpPolicy = contentSecurityPolicy
  .split("; ")
  .filter((directive) => directive !== "upgrade-insecure-requests")
  .join("; ");

export default definePlugin((app) => {
  app.hooks.hook("response", (response, event) => {
    // Umbrel also serves the app over plain HTTP on LAN and onion addresses.
    const https =
      new URL(event.req.url).protocol === "https:" ||
      event.req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ===
        "https";
    response.headers.set(
      "Content-Security-Policy",
      https ? contentSecurityPolicy : httpPolicy,
    );
  });
});
