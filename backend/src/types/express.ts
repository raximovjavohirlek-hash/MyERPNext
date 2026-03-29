declare global {
    namespace Express {
        interface Request {
            /** Correlation id for logs and responses */
            id?: string;
            /** Request start timestamp (ms) */
            startAt?: number;
        }
    }
}

export { };

