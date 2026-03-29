"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Trash2, Edit, MapPin, Phone, User } from "lucide-react";
import { useBranchStore, Branch } from "@/lib/store/branchStore";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";

export default function BranchesAdminPage() {
    const { branches, addBranch, editBranch, deleteBranch } = useBranchStore();
    const { t } = useTranslation();
    const [search, setSearch] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        name: "",
        code: "",
        location: "",
        address: "",
        phone: "",
        manager: "",
        status: "Active" as "Active" | "Inactive",
    });

    const filteredBranches = branches.filter((b) =>
        b.name.toLowerCase().includes(search.toLowerCase()) ||
        b.code.toLowerCase().includes(search.toLowerCase()) ||
        b.location.toLowerCase().includes(search.toLowerCase())
    );

    const handleOpenDialog = (branch?: Branch) => {
        if (branch) {
            setEditingId(branch.id);
            setFormData({
                name: branch.name,
                code: branch.code,
                location: branch.location,
                address: branch.address,
                phone: branch.phone,
                manager: branch.manager,
                status: branch.status,
            });
        } else {
            setEditingId(null);
            setFormData({
                name: "",
                code: "",
                location: "",
                address: "",
                phone: "",
                manager: "",
                status: "Active",
            });
        }
        setIsDialogOpen(true);
    };

    const handleSave = () => {
        if (!formData.name || !formData.code || !formData.location) {
            toast.error(t('fillRequiredFields') || 'Please fill all required fields');
            return;
        }

        if (editingId) {
            editBranch(editingId, formData);
            toast.success(t('branchUpdated') || 'Branch updated successfully');
        } else {
            addBranch(formData);
            toast.success(t('branchAdded') || 'Branch added successfully');
        }

        setIsDialogOpen(false);
    };

    const handleDelete = (id: string) => {
        if (confirm(t('confirmDelete') || 'Are you sure?')) {
            deleteBranch(id);
            toast.success(t('branchDeleted') || 'Branch deleted successfully');
        }
    };

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            {/* Header */}
            <div className="flex justify-between items-start">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{t('branches') || 'Branches'}</h1>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                        {t('manageBranches') || 'Manage your store branches and locations'}
                    </p>
                </div>
                <Button
                    onClick={() => handleOpenDialog()}
                    className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    {t('addBranch') || 'Add Branch'}
                </Button>
            </div>

            {/* Search */}
            <div className="flex gap-3">
                <Input
                    placeholder={t('searchBranches') || 'Search by name, code, or location...'}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="max-w-md"
                />
            </div>

            {/* Branches Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredBranches.map((branch) => (
                    <Card key={branch.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-700 pb-3">
                            <div className="flex justify-between items-start">
                                <div>
                                    <CardTitle className="text-lg">{branch.name}</CardTitle>
                                    <div className="text-xs font-mono text-gray-500 dark:text-gray-400 mt-1">{branch.code}</div>
                                </div>
                                <span
                                    className={`text-xs font-semibold px-2 py-1 rounded-full ${
                                        branch.status === 'Active'
                                            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                            : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                                    }`}
                                >
                                    {branch.status}
                                </span>
                            </div>
                        </CardHeader>
                        <CardContent className="pt-4 space-y-3">
                            <div className="flex items-start gap-2 text-sm">
                                <MapPin className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0 mt-0.5" />
                                <div>
                                    <div className="font-medium text-gray-900 dark:text-gray-100">{branch.location}</div>
                                    <div className="text-xs text-gray-600 dark:text-gray-400">{branch.address}</div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 text-sm">
                                <Phone className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                                <span className="text-gray-900 dark:text-gray-100">{branch.phone}</span>
                            </div>

                            <div className="flex items-center gap-2 text-sm">
                                <User className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                                <span className="text-gray-900 dark:text-gray-100">{branch.manager}</span>
                            </div>

                            <div className="flex gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleOpenDialog(branch)}
                                    className="flex-1 flex items-center justify-center gap-1"
                                >
                                    <Edit className="w-3 h-3" />
                                    {t('edit') || 'Edit'}
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleDelete(branch.id)}
                                    className="flex-1 flex items-center justify-center gap-1 text-red-600 hover:text-red-700"
                                >
                                    <Trash2 className="w-3 h-3" />
                                    {t('delete') || 'Delete'}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Empty State */}
            {filteredBranches.length === 0 && (
                <Card className="text-center py-12">
                    <MapPin className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-600 dark:text-gray-400">{t('noBranches') || 'No branches found'}</p>
                </Card>
            )}

            {/* Add/Edit Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingId ? (t('editBranch') || 'Edit Branch') : (t('addNewBranch') || 'Add New Branch')}
                        </DialogTitle>
                        <DialogDescription>
                            {editingId
                                ? t('updateBranchInfo') || 'Update branch information'
                                : t('enterBranchDetails') || 'Enter the details for your new branch'}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div>
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1">
                                {t('branchName') || 'Branch Name'} *
                            </label>
                            <Input
                                placeholder={t('enterBranchName') || 'Enter branch name'}
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1">
                                {t('branchCode') || 'Branch Code'} *
                            </label>
                            <Input
                                placeholder={t('enterBranchCode') || 'e.g., BR-001'}
                                value={formData.code}
                                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1">
                                {t('location') || 'Location'} *
                            </label>
                            <Input
                                placeholder={t('enterLocation') || 'e.g., Downtown'}
                                value={formData.location}
                                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1">
                                {t('address') || 'Address'}
                            </label>
                            <Input
                                placeholder={t('enterAddress') || 'Enter full address'}
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1">
                                {t('phone') || 'Phone'}
                            </label>
                            <Input
                                placeholder={t('enterPhone') || 'Enter phone number'}
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1">
                                {t('manager') || 'Manager'}
                            </label>
                            <Input
                                placeholder={t('enterManager') || 'Manager name'}
                                value={formData.manager}
                                onChange={(e) => setFormData({ ...formData, manager: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1">
                                {t('status') || 'Status'}
                            </label>
                            <select
                                value={formData.status}
                                onChange={(e) => setFormData({ ...formData, status: e.target.value as 'Active' | 'Inactive' })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                            >
                                <option value="Active">{t('active') || 'Active'}</option>
                                <option value="Inactive">{t('inactive') || 'Inactive'}</option>
                            </select>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                            {t('cancel') || 'Cancel'}
                        </Button>
                        <Button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700">
                            {editingId ? (t('update') || 'Update') : (t('add') || 'Add')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
