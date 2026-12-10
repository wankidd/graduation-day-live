import pino from "pino";

export const log = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: ["req.headers.authorization", "req.headers['x-cg-pro-api-key']", "apiKey", "COINGECKO_API_KEY"],
    censor: "[redacted]",
  },
});
