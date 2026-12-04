/**
 * Konfigurasi Remotion CLI. Lihat https://remotion.dev/docs/config
 */
import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);

// Di mesin tanpa akses unduh Chrome (mis. container cloud), set REMOTION_BROWSER ke path Chromium yang sudah ada.
if (process.env.REMOTION_BROWSER) {
  Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
}
