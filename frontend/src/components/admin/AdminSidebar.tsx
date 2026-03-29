"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Package, ShoppingBag, Users, Settings, Tag, ArrowLeft, UserCheck, Truck, Wallet, Percent, BarChart3, ClipboardCheck, Plug, History, Receipt, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/store";

export function AdminSidebar() {
    const pathname = usePathname();
    const { t } = useTranslation();

    const navItems = [
        { name: t("adminOverview"), href: "/admin", icon: LayoutDashboard },
        { name: t("adminProducts"), href: "/admin/products", icon: Package },
        { name: t("adminInventory"), href: "/admin/inventory", icon: Tag },
        { name: t("adminStocktake") || "Inventarizatsiya", href: "/admin/stocktake", icon: ClipboardCheck },
        { name: t("adminOrders"), href: "/admin/orders", icon: ShoppingBag },
        { name: t("adminCustomers") || "Mijozlar", href: "/admin/customers", icon: UserCheck },
        { name: t("adminSuppliers") || "Ta'minotchilar", href: "/admin/suppliers", icon: Truck },
        { name: t("adminFinance") || "Moliya", href: "/admin/finance", icon: Wallet },
        { name: t("adminPromotions") || "Aksiyalar", href: "/admin/promotions", icon: Percent },
        { name: t("adminReports") || "Hisobotlar", href: "/admin/reports", icon: BarChart3 },
        { name: t("adminStaff"), href: "/admin/staff", icon: Users },
        { name: t("adminShifts") || "Smenalar", href: "/admin/shifts", icon: History },
        { name: t("adminReceipt") || "Chek dizayni", href: "/admin/receipt", icon: Receipt },
        { name: t("adminCurrency") || "Valyuta", href: "/admin/currency", icon: Coins },
        { name: t("adminIntegrations") || "Integratsiyalar", href: "/admin/integrations", icon: Plug },
        { name: t("adminSettings"), href: "/admin/settings", icon: Settings },
    ];

    return (
        <div className="w-64 bg-gray-900 border-r-0 flex flex-col h-full shrink-0 shadow-2xl z-20 transition-all text-white">
            {/* Brand logo */}
            <div className="h-20 flex items-center px-6 border-b border-gray-800">
                <h1 className="text-2xl font-black text-white tracking-tight">
                    Next<span className="text-blue-500">Admin</span>
                </h1>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
                {navItems.map((item) => {
                    const isActive = pathname === item.href || (pathname.startsWith(item.href) && item.href !== "/admin");
                    const Icon = item.icon;

                    return (
                        <Link key={item.href} href={item.href}>
                            <span className={`flex items-center gap-3 px-4 py-3.5 rounded-xl font-semibold transition-all group ${isActive
                                ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30"
                                : "text-gray-400 hover:bg-gray-800 hover:text-white"
                                }`}>
                                <Icon className={`w-5 h-5 ${isActive ? "text-white" : "text-gray-400 group-hover:text-white transition-colors"}`} />
                                {item.name}
                            </span>
                        </Link>
                    );
                })}
            </nav>

            {/* Bottom return to POS */}
            <div className="p-4 border-t border-gray-800">
                <Link href="/">
                    <Button variant="outline" className="w-full bg-transparent border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-white rounded-xl h-12 font-bold justify-start px-4">
                        <ArrowLeft className="w-5 h-5 mr-3" />
                        {t("goToPOS")}
                    </Button>
                </Link>
            </div>

        </div>
    );
}
