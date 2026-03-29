"use client";

import { useBranchStore } from "@/lib/store/branchStore";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Globe, ChevronDown } from "lucide-react";
import { useTranslation } from "@/lib/i18n/store";

export function BranchSelector() {
    const { branches, currentBranchId, setCurrentBranch, getCurrentBranch } = useBranchStore();
    const { t } = useTranslation();
    const currentBranch = getCurrentBranch();

    if (!currentBranch) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" className="flex items-center gap-2 h-9">
                    <Globe className="w-4 h-4" />
                    <span className="text-sm font-medium max-w-xs truncate">{currentBranch.name}</span>
                    <ChevronDown className="w-4 h-4 opacity-50" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {t('selectBranch') || 'Select Branch'}
                </div>
                {branches.map((branch) => (
                    <DropdownMenuItem
                        key={branch.id}
                        onClick={() => setCurrentBranch(branch.id)}
                        className={`flex items-start justify-between cursor-pointer ${
                            currentBranchId === branch.id ? 'bg-blue-50 dark:bg-blue-900/30' : ''
                        }`}
                    >
                        <div className="flex-1">
                            <div className="font-medium text-sm">{branch.name}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">{branch.location}</div>
                        </div>
                        {currentBranchId === branch.id && (
                            <div className="w-2 h-2 rounded-full bg-blue-600 ml-2 mt-1" />
                        )}
                    </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5 text-xs text-gray-600 dark:text-gray-400">
                    {t('totalBranches') || 'Total Branches'}: {branches.length}
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
