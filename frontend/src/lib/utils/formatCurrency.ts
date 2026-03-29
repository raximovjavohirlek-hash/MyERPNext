export const formatCurrency = (n: number | string, language: string = 'uz'): string => {
    const num = typeof n === 'string' ? parseFloat(n) : n;
    if (isNaN(num)) return "0";

    // Using en-US and replacing commas with spaces ensures consistent hydration between server (Node) and browser apps for uz-UZ/ru-RU
    if (language === 'ru' || language === 'uz') {
        return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(num).replace(/,/g, ' ');
    }

    // Fallback just in case
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(num).replace(/,/g, ' ');
};
