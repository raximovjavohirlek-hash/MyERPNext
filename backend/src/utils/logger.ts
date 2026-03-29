/**
 * [NextPOS] Structured Logger
 * Produces consistent timestamped log lines for every critical backend event.
 * Format: [LEVEL] [YYYY-MM-DDTHH:mm:ssZ] [context] message { ...data }
 */

type LogData = Record<string, unknown>;

const timestamp = () => new Date().toISOString();

const fmt = (level: string, context: string, message: string, data?: LogData): string => {
    const base = `[${level}] [${timestamp()}] [${context}] ${message}`;
    return data && Object.keys(data).length > 0
        ? `${base} ${JSON.stringify(data)}`
        : base;
};

export const logger = {
    info: (context: string, message: string, data?: LogData) => {
        console.log(fmt('INFO ', context, message, data));
    },
    warn: (context: string, message: string, data?: LogData) => {
        console.warn(fmt('WARN ', context, message, data));
    },
    error: (context: string, message: string, data?: LogData) => {
        console.error(fmt('ERROR', context, message, data));
    },
};
