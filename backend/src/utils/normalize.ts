export function normalizeUsername(raw: unknown): string {
    return String(raw ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_');
}

export function normalizeSku(raw: unknown): string {
    return String(raw ?? '').trim().toUpperCase();
}

export function trimToNull(raw: unknown): string | null {
    const t = String(raw ?? '').trim();
    return t.length ? t : null;
}

