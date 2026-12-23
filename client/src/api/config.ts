const LOCAL_SERVER_URL = "http://localhost:3001";
const PRODUCTION_SERVER_URL = "https://ngwufc.onrender.com";

export function resolveServerUrl(options: {
  configuredUrl?: string;
  isProduction: boolean;
}): string {
  return (
    options.configuredUrl ??
    (options.isProduction ? PRODUCTION_SERVER_URL : LOCAL_SERVER_URL)
  ).replace(/\/+$/, "");
}

const configuredServerUrl =
  import.meta.env.VITE_SERVER_URL || import.meta.env.VITE_API_BASE_URL;

export const SERVER_URL = resolveServerUrl({
  configuredUrl: configuredServerUrl,
  isProduction: import.meta.env.PROD,
});
