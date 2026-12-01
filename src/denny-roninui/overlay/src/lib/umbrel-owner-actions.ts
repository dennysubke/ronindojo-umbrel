import {
  configureUmbrelDashboard,
  openUmbrelSystem,
} from "./umbrel-system-links";

export const confirmRestartInUmbrel = () => openUmbrelSystem("restart");
export const confirmShutdownInUmbrel = () => openUmbrelSystem("shutdown");
export const checkUpdatesInUmbrel = () => openUmbrelSystem("software-update");
export const setUmbrelAddress = () => configureUmbrelDashboard();
