// Browser cookies are shared across ports. Keep the local test installation
// independent when the regular app also runs on this host.
const instanceId = process.env.APP_ID ?? "denny-roninui";
export const cookieName = /^[a-z0-9-]+$/.test(instanceId)
  ? instanceId.replaceAll("-", "_") + "_session"
  : "denny_roninui_session";

export function readSessionCookie(request: Request) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const part of cookieHeader.split(/;\s*/)) {
    const equals = part.indexOf("=");
    if (equals > 0 && part.slice(0, equals) === cookieName) {
      return part.slice(equals + 1);
    }
  }
  return undefined;
}
