import { isUserAuthenticated } from "@/server/protected-entry.server";
import { getHostMetrics } from "@/server/umbrel-host-metrics.server";

export async function loadPageData() {
  await isUserAuthenticated("/system");
  return getHostMetrics();
}
