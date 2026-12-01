import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

const serverFunctionCache = createMiddleware().server(
  ({ next, handlerType }) => {
    if (handlerType === "serverFn") {
      setResponseHeader("Cache-Control", "private, no-store");
    }
    return next();
  },
);

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({
      filter: (context) => context.handlerType === "serverFn",
    }),
    serverFunctionCache,
  ],
}));
