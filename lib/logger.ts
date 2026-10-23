// Lightweight structured logger for ZCafe operations
// Provides ISO timestamping, correlation IDs, and standardized log levels

export type LogLevel = "info" | "warn" | "error" | "debug";

export interface LogContext {
  userId?: string;
  tableId?: string;
  orderId?: string;
  sessionId?: string;
  requestId?: string;
  [key: string]: unknown;
}

function formatLog(level: LogLevel, message: string, context?: LogContext, error?: unknown) {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(context || {}),
    ...(error instanceof Error
      ? { error: { name: error.name, message: error.message, stack: error.stack } }
      : error
      ? { error }
      : {}),
  };

  const output = JSON.stringify(payload);
  switch (level) {
    case "error":
      console.error(output);
      break;
    case "warn":
      console.warn(output);
      break;
    case "debug":
      if (process.env.NODE_ENV !== "production") console.debug(output);
      break;
    default:
      console.log(output);
  }
}

export const logger = {
  info: (msg: string, ctx?: LogContext) => formatLog("info", msg, ctx),
  warn: (msg: string, ctx?: LogContext, err?: unknown) => formatLog("warn", msg, ctx, err),
  error: (msg: string, ctx?: LogContext, err?: unknown) => formatLog("error", msg, ctx, err),
  debug: (msg: string, ctx?: LogContext) => formatLog("debug", msg, ctx),
};
