import { Effect } from "effect";

// Umbrel provisions the app password and services before starting the container.
export const roninUiInitFileExists = Effect.succeed(true);
export const createRoninUiInitFile = Effect.void;
