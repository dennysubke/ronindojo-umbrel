/** Copy during a user gesture, including from the plain HTTP Umbrel LAN UI. */
export async function copyText(text: string): Promise<void> {
  // The DOM typings declare this API even on insecure HTTP origins.
  if ("clipboard" in navigator) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // The browser may deny asynchronous clipboard permission.
    }
  }

  const previous = document.activeElement;
  const container =
    previous?.closest('[role="dialog"], dialog[open]') ?? document.body;
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.tabIndex = -1;
  field.style.cssText =
    "position:fixed;left:0;top:0;opacity:0;pointer-events:none";
  container.append(field);
  try {
    field.focus({ preventScroll: true });
    field.select();
    if (!document.execCommand("copy")) {
      throw new Error("The browser did not allow copying.");
    }
  } finally {
    field.remove();
    if (previous instanceof HTMLElement)
      previous.focus({ preventScroll: true });
  }
}
