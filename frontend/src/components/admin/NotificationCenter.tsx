"use client";

import { useState, useEffect, useCallback } from "react";
import { Bell, X, AlertTriangle, TrendingDown, ShoppingCart, UserPlus, Clock, CheckCircle2 } from "lucide-react";
import { useProductsStore } from "@/lib/store/productsStore";
import { useOrdersStore } from "@/lib/store/ordersStore";
import { useTranslation } from "@/lib/i18n/store";

interface Notification {
    id: string;
    type: 'warning' | 'info' | 'success';
    icon: React.ElementType;
    title: string;
    message: string;
    time: string;
    read: boolean;
}

export function NotificationCenter() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const { products } = useProductsStore();
    const { orders } = useOrdersStore();
    const [notifications, setNotifications] = useState<Notification[]>([]);

    const generateNotifications = useCallback(() => {
        const notes: Notification[] = [];
        const now = new Date();

        // Low stock alerts
        const lowStock = products.filter(p => p.stock <= 10);
        lowStock.forEach(p => {
            notes.push({
                id: `low-${p.id}`,
                type: 'warning',
                icon: AlertTriangle,
                title: t("lowStockAlert") || "Kam qoldiq",
                message: `${p.name}: ${p.stock} ${t("pcs") || "dona"} qoldi`,
                time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                read: false,
            });
        });

        // Today's order summary
        const todayStr = now.toISOString().split('T')[0];
        const todayOrders = orders.filter(o => o.date?.startsWith(todayStr) && o.status === 'Completed');
        if (todayOrders.length > 0) {
            const todayRevenue = todayOrders.reduce((s, o) => s + o.total, 0);
            notes.push({
                id: 'today-sales',
                type: 'success',
                icon: ShoppingCart,
                title: t("todaySales") || "Bugungi savdo",
                message: `${todayOrders.length} ta buyurtma, ${new Intl.NumberFormat().format(todayRevenue)} ${t("currency") || "so'm"}`,
                time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                read: false,
            });
        }

        // Trending down detection
        const recentProducts = products.filter(p => p.stock > 20 && p.stock <= 30);
        if (recentProducts.length > 0) {
            notes.push({
                id: 'trending-low',
                type: 'info',
                icon: TrendingDown,
                title: t("stockDecreasing") || "Qoldiq kamaymoqda",
                message: `${recentProducts.length} ta mahsulot tez orada tugaydi`,
                time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                read: false,
            });
        }

        // System notification
        notes.push({
            id: 'welcome',
            type: 'info',
            icon: UserPlus,
            title: t("systemUpdate") || "Tizim yangilandi",
            message: "NextPOS v2.0 — barcha funksiyalar faol",
            time: "10:00",
            read: true,
        });

        return notes;
    }, [products, orders, t]);

    useEffect(() => {
        setNotifications(generateNotifications());
    }, [generateNotifications]);

    const unreadCount = notifications.filter(n => !n.read).length;

    const markAllRead = () => {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    };

    const typeColors = {
        warning: 'bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800',
        info: 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800',
        success: 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800',
    };

    const iconColors = {
        warning: 'text-yellow-600 dark:text-yellow-400',
        info: 'text-blue-600 dark:text-blue-400',
        success: 'text-green-600 dark:text-green-400',
    };

    return (
        <div className="relative">
            <button onClick={() => setOpen(!open)} className="relative p-2 rounded-xl hover:bg-gray-100 dark:bg-slate-900 dark:hover:bg-gray-800 transition-colors">
                <Bell className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center animate-pulse">
                        {unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute right-0 top-12 w-96 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 z-50 overflow-hidden">
                        {/* Header */}
                        <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Bell className="w-4 h-4 text-blue-600" />
                                <h3 className="font-black text-gray-900 dark:text-gray-100">{t("notifications") || "Bildirishnomalar"}</h3>
                                {unreadCount > 0 && <span className="px-2 py-0.5 bg-red-100 text-red-600 text-xs font-bold rounded-full">{unreadCount}</span>}
                            </div>
                            <div className="flex items-center gap-1">
                                {unreadCount > 0 && (
                                    <button onClick={markAllRead} className="text-xs font-bold text-blue-600 hover:text-blue-700 px-2 py-1 rounded-lg hover:bg-blue-50">
                                        <CheckCircle2 className="w-3 h-3 inline mr-1" />{t("markAllRead") || "Barchasi o'qildi"}
                                    </button>
                                )}
                                <button onClick={() => setOpen(false)} className="p-1 rounded-lg hover:bg-gray-100 dark:bg-slate-900 dark:hover:bg-gray-800">
                                    <X className="w-4 h-4 text-gray-400" />
                                </button>
                            </div>
                        </div>

                        {/* Notifications List */}
                        <div className="max-h-96 overflow-y-auto">
                            {notifications.length === 0 ? (
                                <div className="p-8 text-center text-gray-400">
                                    <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                                    <p className="text-sm font-bold">Yangi bildirishnomalar yo&apos;q</p>
                                </div>
                            ) : (
                                notifications.map(n => (
                                    <div key={n.id} className={`p-3 mx-2 my-1.5 rounded-xl border transition-all ${!n.read ? typeColors[n.type] : 'bg-gray-50 dark:bg-slate-950/50 dark:bg-gray-800/30 border-transparent opacity-60'}`}>
                                        <div className="flex gap-3">
                                            <n.icon className={`w-5 h-5 mt-0.5 shrink-0 ${iconColors[n.type]}`} />
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between">
                                                    <p className="font-bold text-sm text-gray-900 dark:text-gray-100">{n.title}</p>
                                                    <span className="text-[10px] text-gray-400 flex items-center gap-1"><Clock className="w-3 h-3" />{n.time}</span>
                                                </div>
                                                <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{n.message}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
