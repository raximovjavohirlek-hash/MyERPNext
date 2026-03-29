"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetDescription } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Search, ShoppingCart, User, Bell, Plus, Minus, Trash2, CreditCard, Banknote, PauseCircle, PlayCircle, FolderClock, Globe, SplitSquareHorizontal, FileText, Star, X, ChevronDown, RotateCcw } from "lucide-react";
import { useCartStore } from "@/lib/store/cartStore";
import { useProductsStore } from "@/lib/store/productsStore";
import { useCategoriesStore } from "@/lib/store/categoriesStore";
import { useOrdersStore } from "@/lib/store/ordersStore";
import { useTranslation } from "@/lib/i18n/store";
import { SplitPaymentModal } from "@/components/pos/SplitPaymentModal";
import { DiscountModal } from "@/components/pos/DiscountModal";
import { ReportsModal } from "@/components/pos/ReportsModal";
import { OpenShiftModal } from "@/components/pos/OpenShiftModal";
import { CashierLoginModal } from "@/components/pos/CashierLoginModal";
import { SessionPauseResumeModal } from "@/components/pos/SessionPauseResumeModal";
import { BranchSelector } from "@/components/pos/BranchSelector";
import { ReturnExchangeModal } from "@/components/pos/ReturnExchangeModal";
import { useShiftStore } from "@/lib/store/shiftStore";
import { useCustomersStore, Customer } from "@/lib/store/customersStore";
import { useLoyaltyStore } from "@/lib/store/loyaltyStore";
import { useCashierStore } from "@/lib/store/cashierStore";
import { useSettingsStore } from "@/lib/store/settingsStore";
import { useBranchStore } from "@/lib/store/branchStore";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { toast } from "sonner";
import { escapeHtml } from "@/lib/security/escapeHtml";
import { formatCurrency } from "@/lib/utils/formatCurrency";
import type { Product } from "@/lib/store/productsStore";
import { createLocalOrderRef } from "@/lib/utils/orderRef";
import { getProductImageSrc } from "@/lib/productImage";

/** Effective stock for the active branch (cart limits should use this). */
function productForCurrentBranch(product: Product, branchId: string | null): Product {
    const branchQty = branchId ? product.branchStock?.[branchId] : undefined;
    const effective = branchQty !== undefined ? branchQty : product.stock;
    return { ...product, stock: effective };
}

export default function POSClient() {
    const {
        items, addItem, removeItem, updateQuantity, clearCart,
        subtotal, tax, discountAmount, total,
        heldCarts
    } = useCartStore();

    const { t, language, setLanguage } = useTranslation();
    const fmt = (n: number) => formatCurrency(n, language);

    // Cashier session & branch management
    const { isLoggedIn, isSessionPaused, logout } = useCashierStore();
    const { currentBranchId } = useBranchStore();

    // State management
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("allCategories");
    const [isHeldSalesOpen, setIsHeldSalesOpen] = useState(false);
    const [isSplitMenuOpen, setIsSplitMenuOpen] = useState(false);
    const [isDiscountMenuOpen, setIsDiscountMenuOpen] = useState(false);
    const [isReturnExchangeOpen, setIsReturnExchangeOpen] = useState(false);
    const [isPauseResumeModalOpen, setIsPauseResumeModalOpen] = useState(false);
    const [reportsMode, setReportsMode] = useState<"options" | "x" | "z" | null>(null);
    const [isMounted, setIsMounted] = useState(false);
    // Hold sale dialog state
    const [isHoldNameDialogOpen, setIsHoldNameDialogOpen] = useState(false);
    const [holdNameInput, setHoldNameInput] = useState("");
    const holdNameRef = useRef<HTMLInputElement>(null);

    // Customer CRM
    const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
    const [customerSearchQuery, setCustomerSearchQuery] = useState("");
    const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
    const { customers, addPurchase } = useCustomersStore();
    const { calculatePointsEarned, settings: loyaltySettings } = useLoyaltyStore();
    const selectedCustomer: Customer | undefined = selectedCustomerId ? customers.find(c => c.id === selectedCustomerId) : undefined;
    const currentCustomer = selectedCustomer?.name || t('walkInCustomer') || "Odatiy Mijoz";

    const filteredCustomerOptions = customers.filter(c =>
        c.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
        c.phone.includes(customerSearchQuery)
    ).slice(0, 5);

    const { currentShift } = useShiftStore();

    // Using cashier name from the open shift, fallback to translation
    const cashierName = currentShift?.cashierName || t('defaultCashierName');

    // Real-time clock
    const [clock, setClock] = useState("");

    useEffect(() => {
        /* eslint-disable react-hooks/set-state-in-effect -- client-only mount gate + live clock */
        setIsMounted(true);
        const timer = setInterval(() => {
            setClock(format(new Date(), 'HH:mm:ss'));
        }, 1000);
        setClock(format(new Date(), 'HH:mm:ss'));
        /* eslint-enable react-hooks/set-state-in-effect */
        return () => clearInterval(timer);
    }, []);

    // Listen for forced logout triggered by 401 response interceptor
    useEffect(() => {
        const handleAuthLogout = () => {
            logout();
        };
        window.addEventListener('auth:logout', handleAuthLogout);
        return () => window.removeEventListener('auth:logout', handleAuthLogout);
    }, [logout]);

    const { products, fetchProducts, deductStockForSale } = useProductsStore();
    const categoriesStore = useCategoriesStore(state => state.categories);
    const { addOrder, orders, getOrdersByBranch } = useOrdersStore();

    useEffect(() => {
        if (isMounted && currentBranchId && isLoggedIn) {
            console.log('[NextPOS] Fetching orders for branch:', currentBranchId);
            getOrdersByBranch(currentBranchId);
        }
    }, [isMounted, currentBranchId, isLoggedIn, getOrdersByBranch]);

    useEffect(() => {
        if (isMounted && currentBranchId && isLoggedIn) {
            console.log('[NextPOS] Syncing products catalog:', currentBranchId);
            fetchProducts(currentBranchId);
        }
    }, [isMounted, currentBranchId, isLoggedIn, fetchProducts]);

    // Current Shift revenue (instead of whole day) - filtered by branch
    const shiftStartTime = currentShift?.startTime;
    const branchOrders = orders.filter(o => o.branchId === (currentBranchId || ''));
    const currentShiftOrders = shiftStartTime
        ? branchOrders.filter(o => o.date >= shiftStartTime && o.status === 'Completed')
        : [];
    const todayRevenue = currentShiftOrders.reduce((s, o) => s + o.total, 0);
    const todayOrderCount = currentShiftOrders.length;

    const categories = [
        { key: "allCategories", name: "allCategories" },
        ...categoriesStore
    ];

    const filteredProducts = products.filter((product) => {
        const selectedCatData = categories.find(c => c.key === selectedCategory);
        const matchesCategory = selectedCategory === "allCategories" || product.category === selectedCatData?.name;
        const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            product.sku.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    // Barcode Scanner Integration
    useBarcodeScanner({
        onScan: (scannedSku) => {
            const normalized = scannedSku.trim().toLowerCase();
            const product = products.find(
                (p) =>
                    p.sku === scannedSku ||
                    p.sku.toLowerCase() === normalized ||
                    (p.barcode && (p.barcode === scannedSku || p.barcode.toLowerCase() === normalized))
            );
            if (product) {
                const line = productForCurrentBranch(product, currentBranchId);
                const existingCartItem = items.find(i => i.id === product.id);
                if (existingCartItem && existingCartItem.quantity >= line.stock) {
                    toast.error(`${t('stockLimitReached')} (${line.stock} ${t('inStock')})`);
                    return;
                }
                if (line.stock <= 0) {
                    toast.error(t('outOfStock'));
                    return;
                }
                addItem(line);
                toast.success(`${product.name} ${t('productAddedToCart')}`);
            } else {
                toast.error(`${t('barcodeNotFound')} ${scannedSku}`);
            }
        }
    });

    // Auto-print receipt
    const printReceiptPopup = (orderId: string, method: string, orderItems: typeof items, orderSubtotal: number, orderTax: number, orderDiscount: number, orderTotal: number, customerName: string) => {
        try {
            const receiptSettings = useSettingsStore.getState();
            const storeName = receiptSettings.storeName || 'NextPOS';
            const storeAddress = receiptSettings.physicalAddress || '';
            const storePhone = receiptSettings.phoneNumber || '';
            const receiptHeader = receiptSettings.receiptHeader || '';
            const footerText = receiptSettings.receiptFooter || "Xaridingiz uchun rahmat!";
            const paperWidth = receiptSettings.paperWidth || '80';
            const showQR = receiptSettings.showQr !== false;
            const showLogo = receiptSettings.showLogo !== false;
            const logoUrl = receiptSettings.logoUrl;
            const width = paperWidth === '58' ? '220px' : '300px';
            const now = format(new Date(), 'dd.MM.yyyy HH:mm:ss');

            const safe = (s: string) => escapeHtml(s);
            const itemsHTML = orderItems.map(item => `
                <tr>
                    <td style="text-align:left;padding:2px 0;font-size:12px;">${safe(item.name)}</td>
                    <td style="text-align:center;padding:2px 4px;font-size:12px;">${item.quantity}</td>
                    <td style="text-align:right;padding:2px 0;font-size:12px;">${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(item.price * item.quantity)}</td>
                </tr>
            `).join('');

            const receiptHTML = `
                <html><head><title>Chek - ${safe(orderId)}</title>
                <style>
                    body { font-family: 'Courier New', monospace; width: ${width}; margin: 0 auto; padding: 10px; color: #000; }
                    .center { text-align: center; }
                    .bold { font-weight: bold; }
                    .divider { border-top: 1px dashed #000; margin: 6px 0; }
                    table { width: 100%; border-collapse: collapse; }
                    .total-row { font-size: 16px; font-weight: bold; }
                    .footer { margin-top: 10px; font-size: 11px; text-align: center; color: #555; font-weight: bold; white-space: pre-wrap; }
                    @media print { body { margin: 0; padding: 5px; } }
                </style></head><body>
                ${showLogo && logoUrl ? `<div class="center" style="margin-bottom:4px;"><img src="${safe(logoUrl)}" style="max-height:60px;max-width:120px;object-fit:contain;" /></div>` : showLogo ? `<div class="center" style="font-size:24px;margin-bottom:4px;">🏪</div>` : ''}
                ${receiptHeader ? `<div class="center bold" style="font-size:10px;margin-bottom:2px;">${safe(receiptHeader)}</div>` : ''}
                <div class="center bold" style="font-size:16px;margin-bottom:4px;text-transform:uppercase;">${safe(storeName)}</div>
                ${storeAddress ? `<div class="center" style="font-size:11px;">${safe(storeAddress)}</div>` : ''}
                ${storePhone ? `<div class="center" style="font-size:11px;">${safe(storePhone)}</div>` : ''}
                <div class="divider"></div>
                <div style="font-size:11px;display:flex;justify-content:space-between;">
                    <span>${safe(orderId)}</span><span>${safe(now)}</span>
                </div>
                <div style="font-size:11px;">${safe(t("cashierNameLabel") || "Kassir:")} ${safe(cashierName)}</div>
                <div style="font-size:11px;">${safe(t("customerNameLabel") || "Mijoz:")} ${safe(customerName)}</div>
                <div style="font-size:11px;">${safe(t("paymentMethodLabel") || "To'lov:")} ${safe(method === 'Card' ? t('card') : method === 'Cash' ? t('cash') : t('mixedPayment'))}</div>
                <div class="divider"></div>
                <table>
                    <tr style="font-size:11px;font-weight:bold;border-bottom:1px solid #000;">
                        <td style="text-align:left;padding:2px 0;">${safe(t("product") || "Mahsulot")}</td>
                        <td style="text-align:center;padding:2px 4px;">${safe(t("stock") || "Soni")}</td>
                        <td style="text-align:right;padding:2px 0;">${safe(t("amount") || "Summa")}</td>
                    </tr>
                    ${itemsHTML}
                </table>
                <div class="divider"></div>
                <div style="display:flex;justify-content:space-between;font-size:12px;"><span>${safe(t("addedAmountLabel") || "Qo'shilgan summa:")}</span><span>${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(orderSubtotal)} UZS</span></div>
                ${orderDiscount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:12px;"><span>${safe(t("discountLabel") || "Chegirma:")}</span><span>-${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(orderDiscount)} UZS</span></div>` : ''}
                <div class="divider"></div>
                <div class="total-row" style="display:flex;justify-content:space-between;">
                    <span>${safe(t("totalPaymentLabel") || "JAMI TO'LOV:")}</span><span>${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(orderTotal)} UZS</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:10px;color:#555;margin-top:2px;"><span>${safe(t("taxIncludedLabel") || "Ichida QQS (5%):")}</span><span>${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(orderTax)} UZS</span></div>
                <div class="divider"></div>
                ${showQR ? `<div class="center" style="margin:8px 0;"><div style="width:80px;height:80px;border:2px solid #000;margin:0 auto;display:flex;align-items:center;justify-content:center;font-size:9px;">QR Fiskal</div></div>` : ''}
                <div class="footer">${safe(footerText)}</div>
                <div class="center" style="font-size:10px;margin-top:6px;color:#888;">Powered by NextPOS</div>
                </body></html>
            `;

            const printWin = window.open('', '_blank', `width=400,height=600`);
            if (printWin) {
                printWin.document.write(receiptHTML);
                printWin.document.close();
                printWin.onload = () => {
                    printWin.print();
                };
            }
        } catch (err) {
            console.error("Receipt print error:", err);
        }
    };

    const handleCheckout = async (method: "card" | "cash" | "split") => {
        if (items.length === 0) {
            toast.error(t('cartEmptyAlert') || 'Xarid savatchasi boʻsh');
            return;
        }
        if (method === "split") {
            setIsSplitMenuOpen(true);
            return;
        }

        const orderId = createLocalOrderRef();
        const paymentMethod = method === "card" ? "Card" : "Cash";

        console.log('[NextPOS] Checkout started:', { method: paymentMethod, total, items: items.length, customer: currentCustomer });

        // Save items before clearing cart for receipt
        const receiptItems = [...items];
        const receiptSubtotal = subtotal;
        const receiptTax = tax;
        const receiptDiscount = discountAmount;
        const receiptTotal = total;
        const receiptCustomer = currentCustomer;

        const response = await addOrder({
            customer: currentCustomer,
            items: items,
            subtotal: subtotal,
            tax: tax,
            discount: discountAmount,
            total: total,
            method: paymentMethod,
            status: "Completed",
            cashierName: cashierName
        }, currentBranchId || '');

        if (response && response.success) {
            console.log('[NextPOS] Checkout success:', { method: paymentMethod, orderId: response.data?.order_number || orderId, total });
            const idBySku = new Map(
                useProductsStore.getState().products.map((p) => [String(p.sku || '').toUpperCase(), p.id] as const)
            );
            const soldLines = receiptItems.map((i) => ({
                id: idBySku.get(String(i.sku || '').toUpperCase()) ?? i.id,
                quantity: i.quantity,
            }));
            deductStockForSale(soldLines, currentBranchId);

            // Track purchase and earn loyalty points for CRM customer
            if (selectedCustomerId && loyaltySettings.isEnabled) {
                const pointsEarned = calculatePointsEarned(total, selectedCustomer?.tier || 'Bronze');
                addPurchase(selectedCustomerId, response.data?.id || orderId, total, pointsEarned);
                if (pointsEarned > 0) {
                    toast.success(`${t('pointsEarned')}: +${pointsEarned} ⭐`);
                }
            }

            toast.success(t('paySuccess') || 'Toʻlov muvaffaqiyatli amalga oshirildi');
            clearCart();
            setSelectedCustomerId(null);
            console.log('[NextPOS] Cart cleared after successful checkout');

            // Auto-print receipt
            printReceiptPopup(response.data?.order_number || orderId, paymentMethod, receiptItems, receiptSubtotal, receiptTax, receiptDiscount, receiptTotal, receiptCustomer);
        } else {
            const msg = response?.message || t('orderCreationError') || "Buyurtmani shakllantirishda xatolik yuz berdi";
            toast.error(msg);
            const catalogMismatch =
                msg.startsWith('Katalog mos emas') ||
                msg.startsWith('Katalog yangilanmagan');
            if (catalogMismatch) {
                // Most likely demo/mock product ids are in cart. Refresh catalog and clear cart to prevent repeat failures.
                fetchProducts(currentBranchId || undefined);
                clearCart();
            }
            console.warn('[NextPOS] Checkout failed — order not created');
        }
    };

    const handleHoldSale = () => {
        if (items.length === 0) {
            toast.error(t('holdEmptyAlert'));
            return;
        }
        setHoldNameInput(`${t('customerRef') || 'Cart'} ${heldCarts.length + 1}`);
        setIsHoldNameDialogOpen(true);
        // Focus the input after the dialog renders
        setTimeout(() => holdNameRef.current?.focus(), 50);
    };

    const confirmHoldSale = () => {
        const name = holdNameInput.trim() || `${t('customerRef')} ${heldCarts.length + 1}`;
        useCartStore.getState().holdCart(name);
        console.log('[NextPOS] Cart held as:', name);
        toast.info(t('cartParkedAlert'));
        setIsHoldNameDialogOpen(false);
        setHoldNameInput("");
    };

    const handleResumeSale = (id: string) => {
        if (items.length > 0) {
            const confirmPark = confirm(t('parkConfirmAlert'));
            if (confirmPark) {
                useCartStore.getState().holdCart(`Auto-parked ${format(new Date(), 'HH:mm')}`);
            }
        }
        useCartStore.getState().resumeCart(id);
        setIsHeldSalesOpen(false);
        console.log('[NextPOS] Cart resumed:', id);
        toast.success(t('cartResumedAlert'));
    };

    if (!isMounted) {
        return null;
    }

    // Show login modal if not logged in
    if (!isLoggedIn) {
        return <CashierLoginModal />;
    }

    // Show paused session modal if session is paused
    if (isSessionPaused) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-8 max-w-md text-center space-y-6">
                    <div className="text-amber-600 dark:text-amber-400 text-5xl">⏸️</div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('sessionPaused') || 'Session Paused'}</h1>
                    <p className="text-gray-600 dark:text-gray-400">
                        {t('sessionPausedMessage') || 'Your cashier session is currently paused. Enter your password to resume work.'}
                    </p>
                    <Button
                        onClick={() => setIsPauseResumeModalOpen(true)}
                        className="w-full bg-blue-600 hover:bg-blue-700 h-12 text-white font-semibold"
                    >
                        {t('resumeSession') || 'Resume Session'}
                    </Button>
                </div>
                <SessionPauseResumeModal
                    isOpen={isPauseResumeModalOpen}
                    isPaused={isSessionPaused}
                    onClose={() => setIsPauseResumeModalOpen(false)}
                />
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-gray-50 dark:bg-slate-950 flex-col font-sans">
            {/* Top Header */}
            <header className="flex items-center justify-between px-6 py-4 bg-white dark:bg-slate-950 border-b border-gray-200 dark:border-slate-800 shrink-0 shadow-sm z-10">
                <div className="flex items-center gap-4">
                    <div className="bg-blue-600 p-2.5 rounded-xl shadow-blue-200 shadow-lg">
                        <ShoppingCart className="w-6 h-6 text-white" />
                    </div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-200 tracking-tight">Next<span className="text-blue-600">POS</span></h1>
                </div>

                <div className="flex items-center gap-6">
                    <div className="relative w-[450px]">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                        <Input
                            type="text"
                            placeholder={t('searchPlaceholder')}
                            className="pl-12 py-6 bg-gray-100 dark:bg-slate-900/80 border-transparent focus:bg-white dark:bg-slate-950 focus:border-blue-500 rounded-2xl w-full text-base transition-all"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex items-center gap-5">
                    {/* Branch Selector */}
                    <BranchSelector />

                    {/* Return/Exchange Button */}
                    <Button
                        onClick={() => setIsReturnExchangeOpen(true)}
                        variant="outline"
                        className="border-blue-200 text-blue-600 dark:border-blue-800 dark:text-blue-400 rounded-xl h-12 px-4 hover:bg-blue-50 dark:hover:bg-blue-900/20 font-semibold"
                    >
                        <RotateCcw className="w-5 h-5 mr-2" />
                        {t('returnExchange') || 'Return/Exchange'}
                    </Button>

                    {/* Language Switcher */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-12 border border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950 rounded-xl px-4 font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-slate-900">
                                <Globe className="w-5 h-5 mr-2 text-gray-500 dark:text-gray-500" />
                                {language === 'uz' ? "O'zbekcha" : "Русский"}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40 rounded-xl p-2 shadow-lg z-50 bg-white dark:bg-slate-950">
                            <DropdownMenuItem onClick={() => setLanguage('uz')} className={`rounded-lg cursor-pointer ${language === 'uz' ? 'bg-blue-50 text-blue-700 font-bold' : ''}`}>
                                O&apos;zbekcha (UZ)
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setLanguage('ru')} className={`rounded-lg cursor-pointer mt-1 ${language === 'ru' ? 'bg-blue-50 text-blue-700 font-bold' : ''}`}>
                                Русский (RU)
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    {/* Held Carts Sheet */}
                    <Sheet open={isHeldSalesOpen} onOpenChange={setIsHeldSalesOpen}>
                        <SheetTrigger asChild>
                            <Button variant="outline" className="relative border-gray-200 dark:border-slate-800 text-gray-600 dark:text-gray-400 rounded-xl h-12 px-4 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 transition-colors">
                                <FolderClock className="w-5 h-5 mr-2" />
                                <span className="font-semibold">{t('heldSales')}</span>
                                {heldCarts.length > 0 && (
                                    <span className="absolute -top-2 -right-2 w-6 h-6 bg-orange-500 text-white text-xs font-bold rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                                        {heldCarts.length}
                                    </span>
                                )}
                            </Button>
                        </SheetTrigger>
                        <SheetContent className="w-[400px] sm:w-[500px]">
                            <SheetHeader>
                                <SheetTitle>{t('heldSales')}</SheetTitle>
                                <SheetDescription>
                                    {t('viewParkedCarts')}
                                </SheetDescription>
                            </SheetHeader>
                            <ScrollArea className="h-[calc(100vh-120px)] mt-4 pr-4">
                                {heldCarts.length === 0 ? (
                                    <div className="text-center py-10 text-gray-400 flex flex-col items-center">
                                        <FolderClock className="w-12 h-12 mb-3 opacity-20" />
                                        <p>{t('noParkedSales')}</p>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-3">
                                        {heldCarts.map(cart => (
                                            <div key={cart.id} className="bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl p-4 shadow-sm hover:border-orange-300 transition-colors">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div>
                                                        <h4 className="font-bold text-gray-800 dark:text-gray-200 text-lg">{cart.name}</h4>
                                                        <p className="text-xs text-gray-500 dark:text-gray-500 font-medium">{format(new Date(cart.createdAt), 'MMM dd, HH:mm')}</p>
                                                    </div>
                                                    <span className="font-bold text-blue-600 text-lg bg-blue-50 px-3 py-1 rounded-lg">{fmt(cart.total)} UZS</span>
                                                </div>
                                                <div className="text-sm text-gray-600 dark:text-gray-400 mb-4 bg-gray-50 dark:bg-slate-950 p-2 rounded-lg">
                                                    {cart.items.length} {t('items')} ({cart.items.slice(0, 2).map(i => i.name).join(', ')}{cart.items.length > 2 ? '...' : ''})
                                                </div>
                                                <div className="flex gap-2">
                                                    <Button className="flex-1 bg-green-600 hover:bg-green-700 h-10 rounded-lg text-md" size="sm" onClick={() => handleResumeSale(cart.id)}>
                                                        <PlayCircle className="w-5 h-5 mr-2" /> {t('resume')}
                                                    </Button>
                                                    <Button variant="destructive" size="icon" className="h-10 w-10 rounded-lg" onClick={() => {
                                                        useCartStore.getState().deleteHeldCart(cart.id);
                                                        toast.success(t('heldCartDeleted'));
                                                    }}>
                                                        <Trash2 className="w-5 h-5" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </ScrollArea>
                        </SheetContent>
                    </Sheet>

                    {/* Clock + Revenue */}
                    <div className="flex items-center gap-3">
                        <div className="bg-gray-50 dark:bg-slate-950 border border-gray-100 dark:border-slate-800 rounded-xl px-3 py-1.5 text-center">
                            <p className="text-lg font-black text-gray-800 dark:text-gray-200 tracking-wider tabular-nums">{clock}</p>
                            <p className="text-[9px] font-bold text-gray-400 uppercase">{format(new Date(), 'dd MMM yyyy')}</p>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-1.5 text-center">
                            <p className="text-sm font-black text-emerald-700 tabular-nums">{fmt(todayRevenue)}</p>
                            <p className="text-[9px] font-bold text-emerald-500">{todayOrderCount} {t('ordersFound') || 'savdo'}</p>
                        </div>
                    </div>

                    <Button variant="ghost" size="icon" className="relative h-12 w-12 rounded-xl hover:bg-gray-100 dark:bg-slate-900">
                        <Bell className="w-6 h-6 text-gray-600 dark:text-gray-400" />
                        <span className="absolute top-3 right-3 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
                    </Button>

                    <Separator orientation="vertical" className="h-10 bg-gray-200 dark:bg-slate-800" />

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <div className="flex items-center gap-3 pl-2 cursor-pointer hover:bg-gray-50 dark:bg-slate-950 p-2 rounded-xl transition-colors">
                                <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center">
                                    <User className="w-6 h-6 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-gray-800 dark:text-gray-200">{cashierName}</p>
                                    <p className="text-xs font-medium text-gray-500 dark:text-gray-500">{t('registerName')}</p>
                                </div>
                            </div>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-[200px] rounded-xl p-2 shadow-lg z-50 bg-white dark:bg-slate-950">
                            <DropdownMenuItem onClick={() => setReportsMode("options")} className="rounded-lg cursor-pointer font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-slate-900 hover:text-blue-600 py-3">
                                <FileText className="w-5 h-5 mr-2" />
                                {t('reports')} (X/Z)
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setIsPauseResumeModalOpen(true)} className="rounded-lg cursor-pointer font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 py-3">
                                <PauseCircle className="w-5 h-5 mr-2" />
                                {t('pauseSession') || 'Pause Session'}
                            </DropdownMenuItem>
                            <Separator className="my-1" />
                            <DropdownMenuItem onClick={() => {
                                logout();
                                toast.success(t('loggedOut') || 'Logged out successfully');
                            }} className="rounded-lg cursor-pointer text-red-600 font-bold hover:bg-red-50 dark:hover:bg-red-900/20 py-3">
                                {t('logout') || 'Logout'}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setReportsMode("z")} className="rounded-lg cursor-pointer text-red-600 font-bold hover:bg-red-50 dark:hover:bg-red-900/20 py-3">
                                {t('closeShift')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>

            {/* Main Content */}
            <div className="flex flex-1 overflow-hidden">

                {/* Left Side: Product Catalog */}
                <div className="flex-1 flex flex-col p-6 overflow-hidden">
                    {/* Categories */}
                    <div className="flex gap-3 mb-6 overflow-x-auto pb-2 shrink-0 hide-scrollbar">
                        {categories.map((cat) => (
                            <Button
                                key={cat.key}
                                variant={selectedCategory === cat.key ? "default" : "outline"}
                                className={`rounded-xl px-6 h-12 text-sm font-semibold transition-all ${selectedCategory === cat.key ? 'bg-gray-800 hover:bg-gray-900 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200 shadow-md text-white' : 'text-gray-600 dark:text-gray-400 border-gray-200 dark:border-slate-800 hover:border-gray-300 dark:border-slate-700 hover:bg-gray-100 dark:bg-slate-900'}`}
                                onClick={() => setSelectedCategory(cat.key)}
                            >
                                {cat.key === 'allCategories' ? t('allCategories') : (t(cat.key || cat.name.toLowerCase()) || cat.name)}
                            </Button>
                        ))}
                    </div>

                    {/* Products Grid */}
                    <ScrollArea className="flex-1">
                        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5 pb-6 px-1">
                            {filteredProducts.map((item) => {
                                const imageSrc = getProductImageSrc(item.image, item.name || item.sku);
                                return (
                                <div
                                    key={item.id}
                                    onClick={() => {
                                        const line = productForCurrentBranch(item, currentBranchId);
                                        const existingCartItem = items.find(i => i.id === item.id);
                                        if (existingCartItem && existingCartItem.quantity >= line.stock) {
                                            toast.error(`${t('stockLimitReached')} (${line.stock} ${t('inStock')})`);
                                            return;
                                        }
                                        if (line.stock <= 0) {
                                            toast.error(t('outOfStock'));
                                            return;
                                        }
                                        addItem(line);
                                    }}
                                    className="bg-white dark:bg-slate-950 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 hover:border-blue-400 hover:shadow-xl hover:shadow-blue-100 transition-all cursor-pointer group flex flex-col"
                                >
                                    <div className="aspect-square bg-gray-50 dark:bg-slate-950 rounded-xl mb-4 flex items-center justify-center overflow-hidden relative">
                                        <Image src={imageSrc} alt={item.name} fill sizes="(max-width: 768px) 100vw, 150px" unoptimized className="object-cover group-hover:scale-110 transition-transform duration-300" />
                                        {(item.branchStock?.[currentBranchId || ''] ?? item.stock) <= 20 && (
                                            <span className="absolute top-2 right-2 bg-red-500 text-white text-[10px] tracking-wider uppercase font-bold px-2 py-1 rounded-md shadow-sm">
                                                {t('lowStock')}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex-1 flex flex-col">
                                        <h3 className="font-bold text-gray-800 dark:text-gray-200 line-clamp-2 leading-snug mb-2 text-[15px]">{t(item.name.toLowerCase().replace(/\s+/g, '')) || item.name}</h3>
                                        <div className="mt-auto flex items-center justify-between">
                                            <p className="font-black text-blue-600 text-[17px]">{fmt(item.price)} UZS</p>
                                            <p className="text-[11px] font-bold text-gray-400 bg-gray-100 dark:bg-slate-900 px-2 py-1 rounded-md">{item.branchStock?.[currentBranchId || ''] ?? item.stock} {t('inStock')}</p>
                                        </div>
                                    </div>
                                </div>
                            );
                            })}
                            {filteredProducts.length === 0 && (
                                <div className="col-span-full flex flex-col items-center justify-center py-20 text-gray-400">
                                    <Search className="w-16 h-16 mb-4 opacity-20" />
                                    <p className="text-lg font-medium">{t('noProducts')}</p>
                                </div>
                            )}
                        </div>
                    </ScrollArea>
                </div>

                {/* Right Side: Cart / Checkout */}
                <div className="w-[420px] bg-white dark:bg-slate-950 border-l border-gray-200 dark:border-slate-800 flex flex-col shrink-0 shadow-[-4px_0_24px_-16px_rgba(0,0,0,0.1)] z-10">

                    <div className="p-4 border-b border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/50 space-y-2">
                        <div className="flex items-center justify-between">
                            {/* Customer CRM Selector */}
                            <div className="relative flex-1 mr-2">
                                <div
                                    className={`flex items-center gap-2.5 bg-white dark:bg-slate-950 px-3 py-2 rounded-xl border cursor-pointer transition-colors shadow-sm ${selectedCustomer ? 'border-blue-300 bg-blue-50/30' : 'border-gray-200 dark:border-slate-800 hover:border-blue-300'}`}
                                    onClick={() => setIsCustomerDropdownOpen(!isCustomerDropdownOpen)}
                                >
                                    <div className={`p-1.5 rounded-lg ${selectedCustomer ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 dark:bg-slate-900 text-gray-500 dark:text-gray-500'}`}>
                                        <User className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] text-gray-500 dark:text-gray-500 font-bold uppercase tracking-wider">{t('customer')}</p>
                                        <p className="text-sm text-gray-800 dark:text-gray-200 font-bold leading-tight truncate">{currentCustomer}</p>
                                    </div>
                                    {selectedCustomer ? (
                                        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={(e) => { e.stopPropagation(); setSelectedCustomerId(null); setIsCustomerDropdownOpen(false); }}>
                                            <X className="w-3.5 h-3.5 text-gray-400" />
                                        </Button>
                                    ) : (
                                        <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                                    )}
                                </div>

                                {/* Customer Dropdown */}
                                {isCustomerDropdownOpen && (
                                    <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-950 rounded-xl border border-gray-200 dark:border-slate-800 shadow-xl z-50 overflow-hidden">
                                        <div className="p-2">
                                            <Input
                                                placeholder={t('searchCustomers') || "Mijoz qidirish..."}
                                                className="h-9 rounded-lg text-sm border-gray-200 dark:border-slate-800"
                                                value={customerSearchQuery}
                                                onChange={e => setCustomerSearchQuery(e.target.value)}
                                                autoFocus
                                            />
                                        </div>
                                        <div className="max-h-48 overflow-y-auto">
                                            {filteredCustomerOptions.map(c => (
                                                <div
                                                    key={c.id}
                                                    className="px-3 py-2.5 hover:bg-blue-50 cursor-pointer flex items-center justify-between transition-colors"
                                                    onClick={() => { setSelectedCustomerId(c.id); setIsCustomerDropdownOpen(false); setCustomerSearchQuery(''); }}
                                                >
                                                    <div>
                                                        <p className="text-sm font-bold text-gray-800 dark:text-gray-200">{c.name}</p>
                                                        <p className="text-xs text-gray-400">{c.phone}</p>
                                                    </div>
                                                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${c.tier === 'Gold' || c.tier === 'Platinum' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 dark:bg-slate-900 text-gray-500 dark:text-gray-500'}`}>{c.tier}</span>
                                                </div>
                                            ))}
                                            {filteredCustomerOptions.length === 0 && <p className="text-center text-gray-400 text-sm py-4">{t('noCustomersFound')}</p>}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-1.5 shrink-0">
                                <Button variant="outline" size="icon" className="text-orange-600 border-orange-200 hover:bg-orange-50 w-10 h-10 rounded-xl" onClick={handleHoldSale} title={t('holdSale')}>
                                    <PauseCircle className="w-5 h-5" />
                                </Button>
                                <Button variant="outline" size="icon" className="text-red-500 border-red-200 hover:bg-red-50 w-10 h-10 rounded-xl" onClick={() => { clearCart(); console.log('[NextPOS] Cart cleared manually'); }} title={t('clearCart')}>
                                    <Trash2 className="w-5 h-5" />
                                </Button>
                            </div>
                        </div>

                        {/* Loyalty Points Display */}
                        {selectedCustomer && loyaltySettings.isEnabled && (
                            <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                                <div className="flex items-center gap-2">
                                    <Star className="w-4 h-4 text-amber-500" />
                                    <span className="text-xs font-bold text-amber-700">{selectedCustomer.tier}</span>
                                    <span className="text-xs text-amber-600">•</span>
                                    <span className="text-xs font-bold text-amber-600">{new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(selectedCustomer.loyaltyPoints)} {t('loyaltyPoints') || 'ball'}</span>
                                </div>
                                {items.length > 0 && (
                                    <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">+{calculatePointsEarned(total, selectedCustomer.tier)} ⭐</span>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Cart Items */}
                    <ScrollArea className="flex-1 p-5">
                        <div className="flex flex-col gap-5">
                            {items.length === 0 ? (
                                <div className="text-center py-20 text-gray-400 flex flex-col items-center gap-4">
                                    <div className="bg-gray-50 dark:bg-slate-950 p-6 rounded-full">
                                        <ShoppingCart className="w-16 h-16 text-gray-300" />
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-500 dark:text-gray-500 text-lg">{t('cartEmpty')}</p>
                                        <p className="text-sm mt-1">{t('scanBarcode')}</p>
                                    </div>
                                </div>
                            ) : (
                                items.map((item) => (
                                    <div key={item.id} className="flex flex-col gap-3 group">
                                        <div className="flex justify-between items-start">
                                            <div className="pr-4">
                                                <h4 className="font-bold text-gray-800 dark:text-gray-200 line-clamp-2 leading-tight text-[15px]">{t(item.name.toLowerCase().replace(/\s+/g, '')) || item.name}</h4>
                                                <p className="text-sm text-blue-600 font-medium mt-1">{fmt(item.price)} UZS</p>
                                            </div>
                                            <p className="font-black text-gray-900 dark:text-gray-50 shrink-0 text-right text-[15px]">
                                                {fmt(item.price * item.quantity)}
                                            </p>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-1 bg-gray-100 dark:bg-slate-900 rounded-lg p-1 border border-gray-200 dark:border-slate-800">
                                                <button
                                                    onClick={() => updateQuantity(item.id, -1)}
                                                    className="w-8 h-8 bg-white dark:bg-slate-950 rounded-md flex items-center justify-center shadow-sm hover:bg-gray-50 dark:bg-slate-950 text-gray-600 dark:text-gray-400 hover:text-blue-600 transition-colors"
                                                >
                                                    <Minus className="w-4 h-4" />
                                                </button>
                                                <span className="font-bold text-sm w-8 text-center">{item.quantity}</span>
                                                <button
                                                    onClick={() => {
                                                        const currentStock = item.branchStock?.[currentBranchId || ''] ?? item.stock;
                                                        if (item.quantity >= currentStock) {
                                                            toast.error(`${t('stockLimitReached')} (${currentStock} ${t('inStock')})`);
                                                            return;
                                                        }
                                                        updateQuantity(item.id, 1);
                                                    }}
                                                    className="w-8 h-8 bg-white dark:bg-slate-950 rounded-md flex items-center justify-center shadow-sm hover:bg-gray-50 dark:bg-slate-950 text-gray-600 dark:text-gray-400 hover:text-blue-600 transition-colors"
                                                >
                                                    <Plus className="w-4 h-4" />
                                                </button>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="text-gray-400 hover:text-red-500 hover:bg-red-50 h-9 w-9 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                                                onClick={() => removeItem(item.id)}
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                        <Separator className="mt-2 bg-gray-100 dark:bg-slate-900" />
                                    </div>
                                ))
                            )}
                        </div>
                    </ScrollArea>

                    {/* Checkout Totals */}
                    <div className="p-6 bg-gray-50 dark:bg-slate-950 border-t border-gray-200 dark:border-slate-800 flex flex-col gap-4 shrink-0">
                        <div className="space-y-2.5">
                            <div className="flex justify-between text-gray-600 dark:text-gray-400 text-[15px] font-medium">
                                <span>{t('subtotal')}</span>
                                <span className="text-gray-800 dark:text-gray-200 font-bold">{fmt(subtotal)}</span>
                            </div>
                            <div
                                className="flex justify-between items-center text-green-600 text-[15px] font-medium cursor-pointer hover:bg-green-50 p-2 -mx-2 rounded-lg transition-colors border border-transparent hover:border-green-200"
                                onClick={() => setIsDiscountMenuOpen(true)}
                            >
                                <span className="flex items-center gap-2">
                                    <div className="bg-green-100 p-1 rounded">
                                        <Plus className="w-3 h-3 text-green-700" />
                                    </div>
                                    {t('discount')}
                                </span>
                                <span className="font-bold">-{fmt(discountAmount)}</span>
                            </div>
                        </div>

                        <Separator className="bg-gray-200 dark:bg-slate-800" />

                        <div className="flex justify-between items-center py-1 text-gray-900 dark:text-gray-50 mb-1">
                            <div>
                                <span className="text-lg font-bold">{t('totalPayment')}</span>
                                <p className="text-[11px] text-gray-500 font-medium leading-tight">Mablag&apos; ichida QQS (5%): {fmt(tax)} UZS</p>
                                {items.length > 0 && <p className="text-xs text-gray-400 font-bold mt-1">{items.reduce((s, i) => s + i.quantity, 0)} {t('itemsInCart')}</p>}
                            </div>
                            <span className="text-3xl font-black text-blue-600 tracking-tight">{fmt(total)} <span className="text-lg font-bold text-gray-500 dark:text-gray-500">UZS</span></span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 mt-2">
                            <Button
                                variant="outline"
                                className="h-16 bg-white dark:bg-slate-950 hover:bg-emerald-50 text-emerald-600 border-2 border-emerald-200 hover:border-emerald-400 rounded-xl text-lg font-bold shadow-sm transition-all"
                                onClick={() => handleCheckout("cash")}
                            >
                                <Banknote className="w-6 h-6 mr-2" />
                                {t('cash')}
                            </Button>
                            <Button
                                className="h-16 bg-blue-600 hover:bg-blue-700 rounded-xl text-lg font-bold shadow-md shadow-blue-200 transition-all border-2 border-transparent hover:border-blue-400"
                                onClick={() => handleCheckout("card")}
                            >
                                <CreditCard className="w-6 h-6 mr-2" />
                                {t('card')}
                            </Button>
                        </div>

                        <Button
                            variant="outline"
                            className="w-full h-12 mt-1 border-dashed border-2 border-gray-300 dark:border-slate-700 text-gray-600 dark:text-gray-400 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl font-bold transition-all"
                            onClick={() => handleCheckout("split")}
                        >
                            <SplitSquareHorizontal className="w-5 h-5 mr-2" />
                            {t('mixedPayment')}
                        </Button>
                    </div>

                </div>

            </div>

            <SplitPaymentModal
                isOpen={isSplitMenuOpen}
                onClose={() => setIsSplitMenuOpen(false)}
                totalAmount={total}
                onSuccess={async () => {
                    const soldSnapshot = items.map((i) => ({ id: i.id, quantity: i.quantity }));
                    const receiptItemsSnap = [...items];
                    const receiptSubtotalSnap = subtotal;
                    const receiptTaxSnap = tax;
                    const receiptDiscountSnap = discountAmount;
                    const receiptTotalSnap = total;
                    const receiptCustomerSnap = currentCustomer;

                    console.log('[NextPOS] Split checkout started:', { total, customer: currentCustomer });
                    const response = await addOrder({
                        customer: currentCustomer,
                        items: items,
                        subtotal: subtotal,
                        tax: tax,
                        discount: discountAmount,
                        total: total,
                        method: "Split",
                        status: "Completed",
                        cashierName: cashierName
                    }, currentBranchId || '');

                    if (response && response.success) {
                        const idBySku = new Map(
                            useProductsStore.getState().products.map((p) => [String(p.sku || '').toUpperCase(), p.id] as const)
                        );
                        const soldLines = soldSnapshot.map((l) => {
                            const sku = receiptItemsSnap.find((i) => i.id === l.id)?.sku;
                            const mappedId = sku ? idBySku.get(String(sku || '').toUpperCase()) : undefined;
                            return { id: mappedId ?? l.id, quantity: l.quantity };
                        });
                        deductStockForSale(soldLines, currentBranchId);
                        console.log('[NextPOS] Split checkout success:', response.data?.order_number);

                        if (selectedCustomerId && loyaltySettings.isEnabled) {
                            const pts = calculatePointsEarned(total, selectedCustomer?.tier || 'Bronze');
                            addPurchase(selectedCustomerId, response.data?.id || `ORD-SPLIT-${Date.now()}`, total, pts);
                            if (pts > 0) toast.success(`${t('pointsEarned')}: +${pts} ⭐`);
                        }

                        toast.success(t('paySuccess') || 'Toʻlov muvaffaqiyatli amalga oshirildi');
                        clearCart();
                        setSelectedCustomerId(null);

                        // Print receipt for split payment
                        printReceiptPopup(
                            response.data?.order_number || `SPLIT-${Date.now()}`,
                            'Split',
                            receiptItemsSnap,
                            receiptSubtotalSnap,
                            receiptTaxSnap,
                            receiptDiscountSnap,
                            receiptTotalSnap,
                            receiptCustomerSnap
                        );
                    } else {
                        const msg = response?.message || t('splitPaymentError') || "Aralash to'lovda xatolik yuz berdi";
                        toast.error(msg);
                        const catalogMismatch =
                            msg.startsWith('Katalog mos emas') ||
                            msg.startsWith('Katalog yangilanmagan');
                        if (catalogMismatch) {
                            fetchProducts(currentBranchId || undefined);
                            clearCart();
                        }
                        console.warn('[NextPOS] Split checkout failed');
                    }
                }}
            />

            <DiscountModal
                isOpen={isDiscountMenuOpen}
                onClose={() => setIsDiscountMenuOpen(false)}
            />

            <ReportsModal
                isOpen={reportsMode !== null}
                onClose={() => setReportsMode(null)}
                cashierName={cashierName}
                initialMode={reportsMode}
            />

            <SessionPauseResumeModal
                isOpen={isPauseResumeModalOpen}
                isPaused={isSessionPaused}
                onClose={() => setIsPauseResumeModalOpen(false)}
            />

            <ReturnExchangeModal
                isOpen={isReturnExchangeOpen}
                onClose={() => setIsReturnExchangeOpen(false)}
            />

            <OpenShiftModal />

            {/* Hold Sale Name Dialog */}
            {isHoldNameDialogOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 space-y-4">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('holdSale') || 'Hold Sale'}</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{t('holdPrompt') || 'Enter a name or reference for this held cart:'}</p>
                        <input
                            ref={holdNameRef}
                            type="text"
                            value={holdNameInput}
                            onChange={e => setHoldNameInput(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') confirmHoldSale(); if (e.key === 'Escape') setIsHoldNameDialogOpen(false); }}
                            className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 px-4 py-3 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                            placeholder={t('customerRef') || 'Customer / Reference'}
                        />
                        <div className="flex gap-2 pt-1">
                            <button
                                onClick={() => setIsHoldNameDialogOpen(false)}
                                className="flex-1 h-11 rounded-xl border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 font-semibold hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
                            >
                                {t('cancel') || 'Cancel'}
                            </button>
                            <button
                                onClick={confirmHoldSale}
                                className="flex-1 h-11 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition-colors"
                            >
                                {t('holdSale') || 'Hold'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
