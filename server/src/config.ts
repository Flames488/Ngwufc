const LOCAL_CLIENT_ORIGIN = "http://localhost:5173";
const PRODUCTION_CLIENT_ORIGIN = "https://ngwufc.vercel.app";

export function getClientOrigins(options: {
  configuredOrigin?: string;
  nodeEnv?: string;
} = {}): string[] {
  const configuredOrigin = options.configuredOrigin ?? process.env.CLIENT_ORIGIN;
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV;
  const origins = new Set([
    configuredOrigin ??
      (nodeEnv === "production"
        ? PRODUCTION_CLIENT_ORIGIN
        : LOCAL_CLIENT_ORIGIN),
  ]);

  if (nodeEnv === "production") {
    origins.add(PRODUCTION_CLIENT_ORIGIN);
  }

  return [...origins];
}
