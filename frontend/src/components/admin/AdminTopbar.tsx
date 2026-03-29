"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { User, Globe, Sun, Moon } from "lucide-react";
import { NotificationCenter } from "@/components/admin/NotificationCenter";
import { useTranslation } from "@/lib/i18n/store";
import { useTheme } from "next-themes";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

export function AdminTopbar() {
    const pathname = usePathname();
    const { theme, setTheme } = useTheme();
    const { language, setLanguage } = useTranslation();
    const { t } = useTranslation();
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        /* eslint-disable react-hooks/set-state-in-effect -- defer theme / Radix triggers until client mount */
        setMounted(true);
        /* eslint-enable react-hooks/set-state-in-effect */
    }, []);

    // Quick breadcrumb logic based on pathname
    const pageTitle = pathname === "/admin" ? t("adminOverview") :
        pathname.includes("products") ? t("adminProducts") :
            pathname.includes("inventory") ? t("adminInventory") :
                pathname.includes("orders") ? t("adminOrders") :
                    pathname.includes("staff") ? t("adminStaff") :
                        t("adminSettings");

    return (
        <header className="h-20 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shrink-0 flex items-center justify-between px-8 z-10 sticky top-0">
            <div className="flex items-center">
                <h2 className="text-2xl font-black text-gray-800 dark:text-white tracking-tight">{pageTitle}</h2>
            </div>

            <div className="flex items-center gap-5">
                {mounted && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="relative p-2 text-gray-500 dark:text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors rounded-xl">
                                {theme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40 rounded-xl p-2 shadow-lg z-50 bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700">
                            <DropdownMenuItem onClick={() => setTheme('light')} className={`rounded-lg cursor-pointer ${theme === 'light' ? 'bg-blue-50 text-blue-700 dark:bg-gray-700 font-bold' : ''}`}>
                                Light
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setTheme('dark')} className={`rounded-lg cursor-pointer mt-1 ${theme === 'dark' ? 'bg-blue-50 text-blue-700 dark:bg-gray-700 font-bold' : ''}`}>
                                Dark
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setTheme('system')} className={`rounded-lg cursor-pointer mt-1 ${theme === 'system' ? 'bg-blue-50 text-blue-700 dark:bg-gray-700 font-bold' : ''}`}>
                                System
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="relative p-2 text-gray-500 dark:text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors rounded-xl">
                            <Globe className="w-5 h-5" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40 rounded-xl p-2 shadow-lg z-50 bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700">
                        <DropdownMenuItem onClick={() => setLanguage('uz')} className={`rounded-lg cursor-pointer ${language === 'uz' ? 'bg-blue-50 text-blue-700 dark:bg-gray-700 font-bold' : ''}`}>
                            O&apos;zbekcha (UZ)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setLanguage('ru')} className={`rounded-lg cursor-pointer mt-1 ${language === 'ru' ? 'bg-blue-50 text-blue-700 dark:bg-gray-700 font-bold' : ''}`}>
                            Русский (RU)
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                <NotificationCenter />

                <div className="flex items-center gap-3 border-l-2 pl-5 border-gray-100 dark:border-gray-800">
                    <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                        <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="hidden sm:block">
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-200">{t("adminUser")}</p>
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{t("superAdmin")}</p>
                    </div>
                </div>
            </div>
        </header>
    );
}
