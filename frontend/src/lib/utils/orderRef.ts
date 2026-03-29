/** Local-only order reference for receipts / loyalty until server returns an id. */
export function createLocalOrderRef(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `ORD-${Date.now()}`;
}
