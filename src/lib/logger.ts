export const LOG_PREFIX = {
  wallet: "[VoxSol:Wallet]",
  firewall: "[VoxSol:Firewall]",
  voice: "[VoxSol:Voice]",
} as const;

export type LogPrefix = (typeof LOG_PREFIX)[keyof typeof LOG_PREFIX];
export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEvent {
  timestamp: string;
  level: LogLevel;
  prefix: LogPrefix;
  event: string;
  data?: Record<string, unknown>;
}

function write(level: LogLevel, line: string): void {
  if (level === "error") {
    console.error(line);
    return;
  }
  if (level === "warn") {
    console.warn(line);
    return;
  }
  console.log(line);
}

export function logEvent(
  level: LogLevel,
  prefix: LogPrefix,
  event: string,
  data?: Record<string, unknown>,
): LogEvent {
  const entry: LogEvent = {
    timestamp: new Date().toISOString(),
    level,
    prefix,
    event,
    ...(data ? { data } : {}),
  };
  write(level, JSON.stringify(entry));
  return entry;
}

export const walletLog = {
  info(event: string, data?: Record<string, unknown>) {
    return logEvent("info", LOG_PREFIX.wallet, event, data);
  },
  warn(event: string, data?: Record<string, unknown>) {
    return logEvent("warn", LOG_PREFIX.wallet, event, data);
  },
  error(event: string, data?: Record<string, unknown>) {
    return logEvent("error", LOG_PREFIX.wallet, event, data);
  },
};

export const firewallLog = {
  info(event: string, data?: Record<string, unknown>) {
    return logEvent("info", LOG_PREFIX.firewall, event, data);
  },
  warn(event: string, data?: Record<string, unknown>) {
    return logEvent("warn", LOG_PREFIX.firewall, event, data);
  },
  error(event: string, data?: Record<string, unknown>) {
    return logEvent("error", LOG_PREFIX.firewall, event, data);
  },
};
