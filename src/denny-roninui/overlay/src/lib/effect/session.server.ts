import {
  deleteCookie,
  getCookie,
  getRequest,
  setCookie,
} from "@tanstack/react-start/server";
import { DateTime, Duration, Effect } from "effect";
import { ConfigService } from "@/lib/effect/config.server";
import { cookieName } from "@/lib/http-session.server";
import { JWTService } from "@/lib/effect/jwt.server";

export const getSessionCookie = Effect.sync(() => getCookie(cookieName));

export const createSession = Effect.fnUntraced(function* (
  username: string,
  rememberMe?: boolean,
) {
  const config = yield* ConfigService;
  const { sign } = yield* JWTService;

  const expiresAt = yield* DateTime.now.pipe(
    Effect.map(
      DateTime.addDuration(
        rememberMe ? Duration.days(1) : config.COOKIE_MAX_AGE,
      ),
    ),
  );
  const session = yield* sign(username, expiresAt);
  yield* Effect.sync(() =>
    setCookie(cookieName, session, {
      httpOnly: true,
      secure:
        new URL(getRequest().url).protocol === "https:" ||
        getRequest().headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ===
          "https",
      expires: DateTime.toDate(expiresAt),
      sameSite: "lax",
      path: "/",
    }),
  );
});

export const deleteSession = Effect.sync(() => deleteCookie(cookieName));
