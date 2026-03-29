/**
 * Next.js <Image /> requires a non-empty string src. Persisted / API data may be "", {}, or missing.
 */
export function getProductImageSrc(image: unknown, nameOrSku = 'Product'): string {
    if (typeof image === 'string' && image.trim().length > 0) {
        return image;
    }
    const label = encodeURIComponent(String(nameOrSku).slice(0, 24) || 'Product');
    return `https://placehold.co/200x200/2563eb/ffffff?text=${label}`;
}
