export function redactSensitiveData(input: unknown): unknown {
  if (input === null || input === undefined) {
    return input;
  }

  const sensitiveKeys = new Set([
    'password',
    'token',
    'secret',
    'authorization',
    'cookie',
    'apikey',
    'api_key',
    'service_role',
    'cccd',
    'national_id',
    'phone',
    'mobile',
    'email',
    'otp',
    'totp',
    'bearer',
  ]);

  const redactString = (str: string): string => {
    let out = str;
    // Redact JWT pattern eyJ...
    out = out.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[REDACTED_JWT]');
    // Redact Vietnamese phone number (10-11 digits starting with 0 or +84)
    out = out.replace(/(?:\+84|0)(?:\d{9,10})\b/g, '[REDACTED_PHONE]');
    // Redact CCCD (12 digits)
    out = out.replace(/\b\d{12}\b/g, '[REDACTED_CCCD]');
    return out;
  };

  if (typeof input === 'string') {
    return redactString(input);
  }

  if (typeof input === 'number' || typeof input === 'boolean') {
    return input;
  }

  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveData(item));
  }

  if (typeof input === 'object') {
    const cloned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      const lowerKey = key.toLowerCase();
      if (sensitiveKeys.has(lowerKey) || Array.from(sensitiveKeys).some((sk) => lowerKey.includes(sk))) {
        cloned[key] = '[REDACTED]';
      } else {
        cloned[key] = redactSensitiveData(value);
      }
    }
    return cloned;
  }

  return input;
}

export interface LogEntry {
  timestamp: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  scope: string;
  correlationId: string;
  message: string;
  meta?: unknown;
}

export function createLogger(scope: string) {
  const getCorrelationId = (): string => {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
      }
    } catch {
      // fallback
    }
    return 'corr-' + Math.random().toString(36).substring(2, 11);
  };

  const log = (level: LogEntry['level'], message: string, meta?: unknown, customCorrelationId?: string) => {
    const correlationId = customCorrelationId || getCorrelationId();
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      scope,
      correlationId,
      message: String(redactSensitiveData(message)),
      meta: meta !== undefined ? redactSensitiveData(meta) : undefined,
    };

    const formatted = `[${entry.timestamp}] [${entry.level.toUpperCase()}] [${entry.scope}] [corr:${entry.correlationId}] ${entry.message}`;
    if (entry.meta !== undefined) {
      if (level === 'error') {
        console.error(formatted, entry.meta);
      } else if (level === 'warn') {
        console.warn(formatted, entry.meta);
      } else if (level === 'debug') {
        console.debug(formatted, entry.meta);
      } else {
        console.log(formatted, entry.meta);
      }
    } else {
      if (level === 'error') {
        console.error(formatted);
      } else if (level === 'warn') {
        console.warn(formatted);
      } else if (level === 'debug') {
        console.debug(formatted);
      } else {
        console.log(formatted);
      }
    }
    return entry;
  };

  return {
    debug: (message: string, meta?: unknown, correlationId?: string) => log('debug', message, meta, correlationId),
    info: (message: string, meta?: unknown, correlationId?: string) => log('info', message, meta, correlationId),
    warn: (message: string, meta?: unknown, correlationId?: string) => log('warn', message, meta, correlationId),
    error: (message: string, meta?: unknown, correlationId?: string) => log('error', message, meta, correlationId),
  };
}
