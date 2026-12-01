import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { contentSecurityPolicy } from "@/lib/content-security-policy";

const securityHeaders = createMiddleware().server(
  async ({ next, handlerType, request }) => {
    if (handlerType === "serverFn") {
      setResponseHeader("Cache-Control", "private, no-store");
    }
    if (process.env.NODE_ENV !== "development") {
      // LAN installations and Tor onion services can be served over HTTP.
      // Keep relative assets on their current origin and retain upgrades for HTTPS.
      const https =
        new URL(request.url).protocol === "https:" ||
        request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ===
          "https";
      const policy = https
        ? contentSecurityPolicy
        : contentSecurityPolicy.replace(/; upgrade-insecure-requests$/, "");
      setResponseHeader("Content-Security-Policy", policy);
    }
    return next();
  },
);

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({
      filter: (context) => context.handlerType === "serverFn",
    }),
    securityHeaders,
  ],
}));
