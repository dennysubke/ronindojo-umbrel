import { createServerFn } from "@tanstack/react-start";
import { protectedAction } from "@/lib/actions/protected-action";

// Only reveal on an explicit authenticated request. The application marks
// server-function responses private/no-store and applies CSRF protection.
export const revealDojoAdminKey = createServerFn({ method: "POST" })
  .middleware([protectedAction])
  .handler(() => process.env.DOJO_ADMIN_KEY ?? null);
