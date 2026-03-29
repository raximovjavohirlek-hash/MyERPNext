/**
 * Escape text for safe insertion into HTML (receipt templates, print views).
 * Prevents XSS when product names, addresses, or settings contain markup.
 */
export function escapeHtml(unsafe: string): string {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
