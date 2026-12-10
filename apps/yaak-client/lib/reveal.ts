import { zh } from "../locales/zh-cn";
import { platform } from "@yaakapp-internal/platform";

const os = platform.osType();
export const revealInFinderText =
  os === "macos"
    ? "Reveal in Finder"
    : os === "windows"
      ? zh("Show in Explorer")
      : "Show in File Manager";
