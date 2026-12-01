// umbrelOS 2.x handles privileged controls in the device owner's dashboard session.
// These URLs open its native views and never execute an action on navigation.
const paths = {
  dashboard: "/",
  settings: "/settings",
  restart: "/settings?dialog=restart",
  shutdown: "/settings?dialog=shutdown",
  "software-update": "/settings/software-update",
  "system-logs": "/settings?dialog=troubleshoot&troubleshoot-target=umbrelos",
  "app-store": "/app-store",
  terminal: "/settings?dialog=terminal&terminal-target=umbrelos",
  "change-password": "/settings/account/change-password",
} as const;

export type UmbrelSystemAction =
  | keyof typeof paths
  | { appLogs: string }
  | { appSettings: string }
  | { appStore: string };

const dashboardKey = "roninui.umbrel.dashboard-origin";

function appId(value: string) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(value))
    throw new Error("Invalid Umbrel app ID.");
  return value;
}

function systemPath(action: UmbrelSystemAction): string {
  if (typeof action === "string") return paths[action];
  if ("appSettings" in action)
    return `/?dialog=app-settings&app=${appId(action.appSettings)}`;
  if ("appLogs" in action)
    return `/settings?dialog=troubleshoot&app=${appId(action.appLogs)}`;
  return `/app-store/${appId(action.appStore)}`;
}

// Umbrel launches LAN apps on the same host as its dashboard, on the app's own
// port. Tor assigns each app a different onion address. A reverse proxy can
// give it an arbitrary hostname. Neither reveals the owner's dashboard origin.
function localAppHost(host: string) {
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".ts.net")
  )
    return true;
  if (/^[a-z0-9-]+$/.test(host)) return true;
  if (
    host === "[::1]" ||
    /^\[(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):/.test(host)
  )
    return true;
  const octets = host.split(".").map(Number);
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(host) || octets.length !== 4) return false;
  const [a = -1, b = -1] = octets;
  return (
    a === 10 ||
    a === 127 ||
    (a === 192 && b === 168) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254)
  );
}

function explicitDashboard(value: string, app: URL): string {
  const dashboard = new URL(value);
  if (
    !["http:", "https:"].includes(dashboard.protocol) ||
    dashboard.username ||
    dashboard.password ||
    dashboard.pathname !== "/" ||
    dashboard.search ||
    dashboard.hash ||
    dashboard.origin === app.origin
  ) {
    throw new Error(
      "Enter the address of the Umbrel home screen, including http:// or https://, without a path or login information.",
    );
  }
  if (
    app.hostname.endsWith(".onion") &&
    !dashboard.hostname.endsWith(".onion")
  ) {
    throw new Error(
      "Use your Umbrel dashboard’s .onion address while accessing RoninUI over Tor.",
    );
  }
  return dashboard.origin;
}

export function getUmbrelSystemUrl(
  action: UmbrelSystemAction,
  appHref: string,
  configuredOrigin?: string,
): string | null {
  const app = new URL(appHref);
  if (app.protocol !== "http:" && app.protocol !== "https:") return null;
  if (configuredOrigin)
    return new URL(
      systemPath(action),
      explicitDashboard(configuredOrigin.trim(), app),
    ).href;
  // The private test store uses its own app ID and LAN port.
  if (!["8470", "18471"].includes(app.port) || !localAppHost(app.hostname))
    return null;
  return new URL(systemPath(action), `${app.protocol}//${app.hostname}`).href;
}

// Local browser storage is optional (e.g. private browsing). Only the URL is
// retained. Do not treat query parameters, the HTTP Host, or a referring site
// as configuration for a destination where a user may sign in.
function storedOrigin(): string | undefined {
  try {
    return window.localStorage.getItem(dashboardKey) ?? undefined;
  } catch {
    return undefined;
  }
}

export function configureUmbrelDashboard(
  onSave?: (origin: string) => void,
): void {
  const app = new URL(window.location.href);
  const dialog = document.createElement("dialog");
  dialog.className =
    "m-auto w-[min(26rem,92vw)] rounded-3xl border bg-background p-6 text-foreground backdrop:bg-black/50";
  dialog.setAttribute("aria-label", "Umbrel dashboard address");

  const form = document.createElement("form");
  const label = document.createElement("label");
  label.className = "grid gap-3 font-semibold";
  label.textContent = "Umbrel dashboard address";
  const input = document.createElement("input");
  input.type = "url";
  input.required = true;
  input.placeholder = app.hostname.endsWith(".onion")
    ? "http://…onion"
    : "https://umbrel.local";
  input.autocomplete = "off";
  input.className =
    "w-full rounded-lg border bg-background p-2 text-sm font-normal";
  input.value =
    storedOrigin() ?? getUmbrelSystemUrl("dashboard", app.href) ?? "";
  input.addEventListener("input", () => input.setCustomValidity(""));
  label.append(input);
  const explanation = document.createElement("p");
  explanation.className = "my-3 text-sm text-muted-foreground";
  explanation.textContent =
    "Enter the address you use for your Umbrel home screen. This browser will remember it.";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel";
  cancel.className = "rounded-full border px-4 py-2";
  cancel.addEventListener("click", () => dialog.close());
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Save";
  submit.className =
    "ml-2 rounded-full bg-primary px-4 py-2 text-primary-foreground";
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    let origin: string;
    try {
      origin = explicitDashboard(input.value.trim(), app);
    } catch (error) {
      input.setCustomValidity(
        error instanceof Error
          ? error.message
          : "Enter a valid dashboard address.",
      );
      input.reportValidity();
      return;
    }
    try {
      window.localStorage.setItem(dashboardKey, origin);
    } catch {
      /* Continue without saving when browser storage is disabled. */
    }
    dialog.close();
    onSave?.(origin);
  });
  form.append(label, explanation, cancel, submit);
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.showModal();
  input.focus();
}

function goToDashboard(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_self";
  link.rel = "noreferrer";
  link.referrerPolicy = "no-referrer";
  link.click();
}

export function openUmbrelSystem(action: UmbrelSystemAction): void {
  let url: string | null = null;
  try {
    url = getUmbrelSystemUrl(action, window.location.href, storedOrigin());
  } catch {
    /* Stale saved addresses can be corrected below. */
  }
  if (url) {
    goToDashboard(url);
    return;
  }
  configureUmbrelDashboard((origin) =>
    goToDashboard(new URL(systemPath(action), origin).href),
  );
}
