import { requireAuthenticatedRequest } from "@/server/protected-entry.server";

export async function GET(request: Request) {
  const unauthorized = await requireAuthenticatedRequest(request);
  return (
    unauthorized ??
    new Response(
      "Live logs are provided by umbrelOS. Open the Logs page to select an app.",
      {
        status: 410,
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "text/plain; charset=utf-8",
        },
      },
    )
  );
}
