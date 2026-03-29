"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Filter, Eye, Printer, ArrowDownToLine, RotateCcw, X, CalendarDays, CreditCard } from "lucide-react";
import { useOrdersStore } from "@/lib/store/ordersStore";
import { format } from "date-fns";
import { useTranslation } from "@/lib/i18n/store";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

export default function AdminOrdersPage() {
    const [search, setSearch] = useState("");
    const { orders, refundOrder } = useOrdersStore();
    const { t, language } = useTranslation();

    // Advanced filters
    const [showFilters, setShowFilters] = useState(false);
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [methodFilter, setMethodFilter] = useState<string>("all");
    const [minAmount, setMinAmount] = useState("");
    const [maxAmount, setMaxAmount] = useState("");

    // Receipt reprint modal
    const [receiptOrder, setReceiptOrder] = useState<typeof orders[0] | null>(null);
    // Order detail modal
    const [detailOrder, setDetailOrder] = useState<typeof orders[0] | null>(null);

    const filteredOrders = orders.filter(o => {
        const matchSearch = !search ||
            o.id.toLowerCase().includes(search.toLowerCase()) ||
            o.customer.toLowerCase().includes(search.toLowerCase());
        const matchDateFrom = !dateFrom || o.date >= dateFrom;
        const matchDateTo = !dateTo || o.date <= dateTo + "T23:59:59";
        const matchStatus = statusFilter === "all" || o.status === statusFilter;
        const matchMethod = methodFilter === "all" || o.method === methodFilter;
        const matchMin = !minAmount || o.total >= parseFloat(minAmount);
        const matchMax = !maxAmount || o.total <= parseFloat(maxAmount);
        return matchSearch && matchDateFrom && matchDateTo && matchStatus && matchMethod && matchMin && matchMax;
    });

    const handleExport = () => {
        const exportData = filteredOrders.map(order => ({
            "Order ID": order.id,
            "Date": format(new Date(order.date), "dd MMM yyyy, HH:mm"),
            "Customer": order.customer,
            "Items Count": order.items.length || 0,
            "Payment Method": order.method,
            "Status": order.status,
            "Total Amount": order.total
        }));
        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Orders");
        const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
        const data = new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8" });
        saveAs(data, `Orders_Export_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    };

    const printReceipt = (order: typeof orders[0]) => {
        const receiptSettings = JSON.parse(localStorage.getItem('nextpos-receipt-settings') || '{}');
        const storeName = receiptSettings.storeName || "NextPOS";
        const storeAddress = receiptSettings.storeAddress || "";
        const storePhone = receiptSettings.storePhone || "";
        const footerText = receiptSettings.footerText || "Xaridingiz uchun rahmat!";

        const printWindow = window.open('', '_blank', 'width=320,height=600');
        if (!printWindow) return;
        const html = `<html><head><style>
            body { font-family: 'Courier New', monospace; padding: 10px; font-size: 12px; width: 280px; margin: 0 auto; }
            .center { text-align: center; } .bold { font-weight: bold; }
            .line { border-top: 1px dashed #999; margin: 8px 0; }
            .row { display: flex; justify-content: space-between; }
            .total { font-size: 14px; font-weight: 900; }
            @media print { body { width: 100%; } }
        </style></head><body>
            <div class="center bold" style="font-size:16px">${storeName}</div>
            ${storeAddress ? `<div class="center">${storeAddress}</div>` : ''}
            ${storePhone ? `<div class="center">${storePhone}</div>` : ''}
            <div class="line"></div>
            <div class="row"><span>Chek №:</span><span class="bold">${order.id}</span></div>
            <div class="row"><span>Sana:</span><span>${format(new Date(order.date), "dd.MM.yyyy HH:mm")}</span></div>
            <div class="row"><span>Kassir:</span><span>${order.cashierName || 'Admin'}</span></div>
            <div class="row"><span>Mijoz:</span><span>${order.customer}</span></div>
            <div class="line"></div>
            ${order.items.map(item => `<div class="row"><span>${item.name} x${item.quantity}</span><span>${new Intl.NumberFormat().format(item.price * item.quantity)}</span></div>`).join('')}
            <div class="line"></div>
            <div class="row total"><span>Jami:</span><span>${new Intl.NumberFormat().format(order.total)} UZS</span></div>
            <div class="row"><span>To'lov:</span><span>${order.method}</span></div>
            <div class="line"></div>
            <div class="center bold">${footerText}</div>
            <div class="center" style="font-size:10px;color:#999;margin-top:5px">NextPOS v2.0</div>
            <script>setTimeout(()=>{window.print();window.close()},500)<\/script>
        </body></html>`;
        printWindow.document.write(html);
        printWindow.document.close();
    };

    const clearFilters = () => {
        setDateFrom(""); setDateTo(""); setStatusFilter("all"); setMethodFilter("all"); setMinAmount(""); setMaxAmount("");
    };

    const activeFiltersCount = [dateFrom, dateTo, statusFilter !== "all" ? statusFilter : "", methodFilter !== "all" ? methodFilter : "", minAmount, maxAmount].filter(Boolean).length;

    return (
        <div className="p-8 space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("salesAndOrders")}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("viewTransactionHistory")}</p>
                </div>
                <Button onClick={handleExport} variant="outline" className="h-11 rounded-xl bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 font-bold px-6 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800">
                    <ArrowDownToLine className="w-5 h-5 mr-2" />
                    {t("exportReports")}
                </Button>
            </div>

            <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                {/* Toolbar */}
                <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex gap-4 items-center bg-gray-50 dark:bg-gray-800/50">
                    <div className="relative w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <Input placeholder={t("searchOrders")} className="pl-9 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 dark:text-gray-100 rounded-xl h-10 font-medium" value={search} onChange={(e) => setSearch(e.target.value)} />
                    </div>
                    <Button onClick={() => setShowFilters(!showFilters)} variant="outline" className={`h-10 rounded-xl font-bold border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 ${showFilters ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-900/30 dark:border-blue-700/50 dark:text-blue-400' : 'text-gray-600 dark:text-gray-300'}`}>
                        <Filter className="w-4 h-4 mr-2" />
                        {t("filterStatus")}
                        {activeFiltersCount > 0 && <span className="ml-2 w-5 h-5 bg-blue-600 text-white rounded-full text-xs flex items-center justify-center">{activeFiltersCount}</span>}
                    </Button>
                    {activeFiltersCount > 0 && (
                        <button onClick={clearFilters} className="text-xs text-red-500 font-bold hover:text-red-600 flex items-center gap-1">
                            <X className="w-3 h-3" />{t("clearFilters") || "Tozalash"}
                        </button>
                    )}
                    <span className="text-sm text-gray-400 font-bold ml-auto">{filteredOrders.length} {t("ordersFound") || "ta buyurtma"}</span>
                </div>

                {/* Advanced filters panel */}
                {showFilters && (
                    <div className="p-4 bg-blue-50/50 dark:bg-blue-900/10 border-b border-gray-100 dark:border-gray-800 grid grid-cols-2 md:grid-cols-5 gap-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block"><CalendarDays className="w-3 h-3 inline mr-1" />{t("dateFrom") || "Boshlanish"}</label>
                            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 rounded-lg text-sm bg-white dark:bg-gray-800" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block"><CalendarDays className="w-3 h-3 inline mr-1" />{t("dateTo") || "Tugash"}</label>
                            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 rounded-lg text-sm bg-white dark:bg-gray-800" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">{t("status")}</label>
                            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-full h-9 rounded-lg border text-sm px-2 bg-white dark:bg-gray-800 dark:border-gray-700 font-medium">
                                <option value="All">{t('all') || 'All Statuses'}</option>
                                <option value="Completed">✅ {t('completed') || 'Completed'}</option>
                                <option value="Refunded">↩️ {t('refunded') || 'Refunded'}</option>
                                <option value="Cancelled">❌ {t('cancelled') || 'Cancelled'}</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block"><CreditCard className="w-3 h-3 inline mr-1" />{t("payment")}</label>
                            <select value={methodFilter} onChange={e => setMethodFilter(e.target.value)} className="w-full h-9 rounded-lg border text-sm px-2 bg-white dark:bg-gray-800 dark:border-gray-700 font-medium">
                                <option value="all">{t("all") || "Barchasi"}</option>
                                <option value="Cash">💵 {t("cash")}</option>
                                <option value="Card">💳 {t("card")}</option>
                                <option value="Split">🔀 Split</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">{t("priceRange") || "Summa (min-max)"}</label>
                            <div className="flex gap-1">
                                <Input type="number" placeholder="Min" value={minAmount} onChange={e => setMinAmount(e.target.value)} className="h-9 rounded-lg text-sm bg-white dark:bg-gray-800" />
                                <Input type="number" placeholder="Max" value={maxAmount} onChange={e => setMaxAmount(e.target.value)} className="h-9 rounded-lg text-sm bg-white dark:bg-gray-800" />
                            </div>
                        </div>
                    </div>
                )}

                {/* Data Table */}
                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-800/80 border-b dark:border-gray-800">
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("orderId")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("dateTime")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("customer")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-center">{t("t_items")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("payment")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("status")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right">{t("totalAmount")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right w-[140px]"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredOrders.map((order) => (
                            <TableRow key={order.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/20 transition-colors group border-b dark:border-gray-800">
                                <TableCell className="font-bold text-gray-900 dark:text-gray-100">{order.id}</TableCell>
                                <TableCell className="text-gray-500 dark:text-gray-400 font-medium text-sm">{format(new Date(order.date), "dd MMM, HH:mm")}</TableCell>
                                <TableCell className="font-bold text-gray-700 dark:text-gray-300">{t(order.customer.toLowerCase()) || order.customer}</TableCell>
                                <TableCell className="text-center font-bold text-gray-600 dark:text-gray-400">{order.items.length || 0}</TableCell>
                                <TableCell>
                                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${order.method === 'Cash' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                                        order.method === 'Card' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                                            'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                                        }`}>
                                        {t(order.method.toLowerCase()) || order.method}
                                    </span>
                                </TableCell>
                                <TableCell>
                                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${order.status === 'Completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                                        {t(order.status.toLowerCase()) || order.status}
                                    </span>
                                </TableCell>
                                <TableCell className="text-right font-black text-gray-900 dark:text-gray-100">
                                    {new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(order.total).replace(/,/g, ' ')} {t("currency")}
                                </TableCell>
                                <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button variant="ghost" size="icon" onClick={() => setDetailOrder(order)} className="h-8 w-8 text-blue-600 hover:bg-blue-100 dark:text-blue-400 dark:hover:bg-blue-900/30 rounded-lg" title="View">
                                            <Eye className="w-4 h-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => printReceipt(order)} className="h-8 w-8 text-gray-500 dark:text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800 rounded-lg" title="Print">
                                            <Printer className="w-4 h-4" />
                                        </Button>
                                        {order.status === 'Completed' && (
                                            <Button variant="ghost" size="icon" onClick={() => refundOrder(order.id)} className="h-8 w-8 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg" title="Refund">
                                                <RotateCcw className="w-4 h-4" />
                                            </Button>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                        {filteredOrders.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={8} className="h-40 text-center text-gray-400 font-medium border-b-0">
                                    {t("noOrdersFound")} &quot;{search}&quot;
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Order Detail Modal */}
            {detailOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setDetailOrder(null)}>
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-[480px] max-h-[80vh] overflow-auto" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                            <h3 className="font-black text-gray-900 dark:text-gray-100">{t("orderDetails") || "Buyurtma tafsilotlari"}</h3>
                            <button onClick={() => setDetailOrder(null)} className="p-1 rounded-lg hover:bg-gray-100 dark:bg-slate-900 dark:hover:bg-gray-800"><X className="w-5 h-5 text-gray-400" /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <div><p className="text-xs font-bold text-gray-500 dark:text-gray-500">ID</p><p className="font-black text-gray-900 dark:text-gray-100">{detailOrder.id}</p></div>
                                <div><p className="text-xs font-bold text-gray-500 dark:text-gray-500">{t("dateTime")}</p><p className="font-bold text-gray-700 dark:text-gray-300">{format(new Date(detailOrder.date), "dd MMM yyyy, HH:mm")}</p></div>
                                <div><p className="text-xs font-bold text-gray-500 dark:text-gray-500">{t("customer")}</p><p className="font-bold text-gray-700 dark:text-gray-300">{detailOrder.customer}</p></div>
                                <div><p className="text-xs font-bold text-gray-500 dark:text-gray-500">{t("payment")}</p><p className="font-bold text-gray-700 dark:text-gray-300">{detailOrder.method}</p></div>
                            </div>
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4">
                                <p className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-2">{t("t_items")} ({detailOrder.items.length})</p>
                                {detailOrder.items.map((item, i) => (
                                    <div key={i} className="flex justify-between py-1.5 border-b border-gray-200 dark:border-gray-700 last:border-0">
                                        <span className="font-medium text-sm text-gray-700 dark:text-gray-300">{item.name} × {item.quantity}</span>
                                        <span className="font-bold text-sm text-gray-900 dark:text-gray-100">{new Intl.NumberFormat().format(item.price * item.quantity)}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-between items-center pt-2 border-t border-gray-200 dark:border-gray-700">
                                <span className="font-black text-lg text-gray-900 dark:text-gray-100">{t("totalAmount")}</span>
                                <span className="font-black text-xl text-blue-600 dark:text-blue-400">{new Intl.NumberFormat().format(detailOrder.total)} {t("currency")}</span>
                            </div>
                        </div>
                        <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex gap-2">
                            <Button onClick={() => { printReceipt(detailOrder); }} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl">
                                <Printer className="w-4 h-4 mr-2" />{t("printReceipt") || "Chekni chop etish"}
                            </Button>
                            <Button onClick={() => setDetailOrder(null)} variant="outline" className="rounded-xl font-bold">{t("close") || "Yopish"}</Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Receipt Preview Modal - kept for specific reprint scenarios */}
            {receiptOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setReceiptOrder(null)}>
                    <div className="bg-white dark:bg-slate-950 rounded-2xl shadow-2xl w-[340px] p-6" onClick={e => e.stopPropagation()}>
                        <div className="font-mono text-xs text-gray-800 dark:text-gray-200 text-center">
                            <p className="font-black text-base">NextPOS</p>
                            <div className="border-t border-dashed border-gray-300 dark:border-slate-700 my-2" />
                            <p>Chek №: {receiptOrder.id}</p>
                            <p>{format(new Date(receiptOrder.date), "dd.MM.yyyy HH:mm")}</p>
                            <div className="border-t border-dashed border-gray-300 dark:border-slate-700 my-2" />
                            {receiptOrder.items.map((item, i) => (
                                <div key={i} className="flex justify-between"><span>{item.name} x{item.quantity}</span><span>{new Intl.NumberFormat().format(item.price * item.quantity)}</span></div>
                            ))}
                            <div className="border-t border-dashed border-gray-300 dark:border-slate-700 my-2" />
                            <p className="font-black text-sm">Jami: {new Intl.NumberFormat().format(receiptOrder.total)} UZS</p>
                        </div>
                        <div className="flex gap-2 mt-4">
                            <Button onClick={() => printReceipt(receiptOrder)} className="flex-1 bg-blue-600 text-white font-bold rounded-xl"><Printer className="w-4 h-4 mr-2" />Chop etish</Button>
                            <Button onClick={() => setReceiptOrder(null)} variant="outline" className="rounded-xl font-bold">Yopish</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
