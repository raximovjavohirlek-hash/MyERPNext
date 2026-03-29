import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "@/lib/i18n/store";
import { useStaffStore, StaffMember } from "@/lib/store/staffStore";
import { useCashierStore } from "@/lib/store/cashierStore";
import { useBranchStore } from "@/lib/store/branchStore";
import { Plus, Lock, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

const USERNAME_REGEX = /^[a-z0-9_]+$/;

export function AddEmployeeModal() {
    const { t } = useTranslation();
    const { addStaff } = useStaffStore();
    const { addCashier } = useCashierStore();
    const { branches } = useBranchStore();
    const [open, setOpen] = useState(false);
    const [tab, setTab] = useState("staff");
    const [isLoading, setIsLoading] = useState(false);
    const [usernameError, setUsernameError] = useState("");
    const [staffNameError, setStaffNameError] = useState("");
    const [staffLocationError, setStaffLocationError] = useState("");

    const [staffFormData, setStaffFormData] = useState({
        name: "",
        role: "Cashier" as StaffMember["role"],
        location: "",
        status: "Active" as StaffMember["status"]
    });

    const [cashierFormData, setCashierFormData] = useState({
        name: "",
        username: "",
        password: "",
        confirmPassword: "",
        role: "Cashier" as "Cashier" | "Manager",
        branchId: branches.length > 0 ? branches[0].id : "",
        status: "Active" as "Active" | "Suspended"
    });

    const handleStaffSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setStaffNameError("");
        setStaffLocationError("");

        const name = staffFormData.name.trim();
        const location = staffFormData.location.trim();
        let hasError = false;

        if (!name) {
            setStaffNameError(t('fieldRequired') || 'This field is required');
            hasError = true;
        }
        if (!location) {
            setStaffLocationError(t('fieldRequired') || 'This field is required');
            hasError = true;
        }
        if (hasError) {
            toast.error(t('fillAllFields') || 'Please fill all fields');
            return;
        }

        addStaff({
            name,
            role: staffFormData.role,
            location,
            status: staffFormData.status
        });

        toast.success(t('employeeAdded') || 'Employee added successfully');
        console.log('[NextPOS] Staff added:', name);
        setOpen(false);
        setStaffFormData({ name: "", role: "Cashier", location: "", status: "Active" });
    };

    const handleCashierSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setUsernameError("");

        const name = cashierFormData.name.trim();
        const username = cashierFormData.username.trim();
        const password = cashierFormData.password;
        const confirmPassword = cashierFormData.confirmPassword;

        if (!name || !username || !password) {
            toast.error(t('fillAllFields') || 'Please fill all fields');
            return;
        }

        if (!USERNAME_REGEX.test(username)) {
            setUsernameError(t('usernameInvalid') || 'Only lowercase letters, numbers and underscores allowed (e.g. john_doe)');
            toast.error(t('usernameInvalid') || 'Invalid username format');
            return;
        }

        if (password !== confirmPassword) {
            toast.error(t('passwordMismatch') || 'Passwords do not match');
            return;
        }

        if (password.length < 6) {
            toast.error(t('passwordTooShort') || 'Password must be at least 6 characters');
            return;
        }

        if (!cashierFormData.branchId) {
            toast.error(t('selectBranch') || 'Please select a branch');
            return;
        }

        setIsLoading(true);
        console.log('[NextPOS] Creating cashier account:', username);
        try {
            const result = await addCashier({
                username,
                name,
                password,
                role: cashierFormData.role,
                branchId: cashierFormData.branchId,
                status: cashierFormData.status
            });

            if (result.success) {
                toast.success(result.message || t('cashierAdded') || 'Cashier account created successfully');
                console.log('[NextPOS] Cashier created:', username);
                setOpen(false);
                setCashierFormData({
                    name: "",
                    username: "",
                    password: "",
                    confirmPassword: "",
                    role: "Cashier",
                    branchId: branches.length > 0 ? branches[0].id : "",
                    status: "Active"
                });
            } else {
                toast.error(result.message || "Xatolik yuz berdi");
                console.error('[NextPOS] addCashier failed:', result.message);
            }
        } catch (err) {
            toast.error(t('unexpectedError') || 'An unexpected error occurred');
            console.error('[NextPOS] addCashier exception:', err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="h-11 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white px-6 shadow-md shadow-blue-200 dark:shadow-blue-900/20">
                    <Plus className="w-5 h-5 mr-2" />
                    {t("addEmployeeText") || "Add Employee"}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 rounded-2xl">
                <DialogHeader>
                    <DialogTitle className="text-xl font-black text-gray-900 dark:text-gray-100">{t("addEmployeeText") || "Add Employee"}</DialogTitle>
                    <DialogDescription>
                        {t('addEmployeeDescription') || 'Add staff members or create cashier accounts'}
                    </DialogDescription>
                </DialogHeader>

                <Tabs value={tab} onValueChange={setTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="staff">{t("staffMember") || "Staff Member"}</TabsTrigger>
                        <TabsTrigger value="cashier" className="flex items-center gap-2">
                            <Lock className="w-3 h-3" />
                            {t("cashierAccount") || "Cashier Account"}
                        </TabsTrigger>
                    </TabsList>

                    {/* Staff Tab */}
                    <TabsContent value="staff" className="space-y-4">
                        <form onSubmit={handleStaffSubmit} className="space-y-4 pt-4">
                            <div className="space-y-2">
                                <Label htmlFor="staff-name" className="text-gray-700 dark:text-gray-300 font-bold">
                                    {t("employeeName") || "Employee Name"}
                                </Label>
                                <Input
                                    id="staff-name"
                                    placeholder={t('enterName') || 'Enter full name'}
                                    className={`rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 ${staffNameError ? 'border-red-400' : ''}`}
                                    value={staffFormData.name}
                                    onChange={e => { setStaffFormData({ ...staffFormData, name: e.target.value }); setStaffNameError(''); }}
                                    disabled={isLoading}
                                />
                                {staffNameError && <p className="flex items-center gap-1 text-xs text-red-500 mt-1"><AlertCircle className="w-3 h-3"/>{staffNameError}</p>}
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="staff-role" className="text-gray-700 dark:text-gray-300 font-bold">{t("role") || "Role"}</Label>
                                    <select
                                        id="staff-role"
                                        className="flex h-10 w-full rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-800 dark:bg-gray-800/50 dark:ring-offset-gray-950 dark:placeholder:text-gray-400 dark:focus-visible:ring-blue-500"
                                        value={staffFormData.role}
                                        onChange={e => setStaffFormData({ ...staffFormData, role: e.target.value as StaffMember["role"] })}
                                    >
                                        <option value="Cashier">{t("cashier") || "Cashier"}</option>
                                        <option value="Manager">{t("manager") || "Manager"}</option>
                                        <option value="Auditor">{t("auditor") || "Auditor"}</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="staff-status" className="text-gray-700 dark:text-gray-300 font-bold">{t("status") || "Status"}</Label>
                                    <select
                                        id="staff-status"
                                        className="flex h-10 w-full rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-800 dark:bg-gray-800/50 dark:ring-offset-gray-950 dark:placeholder:text-gray-400 dark:focus-visible:ring-blue-500"
                                        value={staffFormData.status}
                                        onChange={e => setStaffFormData({ ...staffFormData, status: e.target.value as StaffMember["status"] })}
                                    >
                                        <option value="Active">{t("active") || "Active"}</option>
                                        <option value="Suspended">{t("suspended") || "Suspended"}</option>
                                        <option value="Offline">{t("offline") || "Offline"}</option>
                                    </select>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="staff-location" className="text-gray-700 dark:text-gray-300 font-bold">{t("location") || "Location"}</Label>
                                <Input
                                    id="staff-location"
                                    placeholder={t('enterLocation') || 'Enter location'}
                                    className={`rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 ${staffLocationError ? 'border-red-400' : ''}`}
                                    value={staffFormData.location}
                                    onChange={e => { setStaffFormData({ ...staffFormData, location: e.target.value }); setStaffLocationError(''); }}
                                    disabled={isLoading}
                                />
                                {staffLocationError && <p className="flex items-center gap-1 text-xs text-red-500 mt-1"><AlertCircle className="w-3 h-3"/>{staffLocationError}</p>}
                            </div>

                            <Button type="submit" disabled={isLoading} className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white mt-4">
                                {isLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('saving') || 'Saving...'}</> : (t("addEmployeeText") || "Add Employee")}
                            </Button>
                        </form>
                    </TabsContent>

                    {/* Cashier Tab */}
                    <TabsContent value="cashier" className="space-y-4">
                        <form onSubmit={handleCashierSubmit} className="space-y-4 pt-4">
                            <div className="space-y-2">
                                <Label htmlFor="cashier-name" className="text-gray-700 dark:text-gray-300 font-bold">
                                    {t("employeeName")}
                                </Label>
                                <Input
                                    id="cashier-name"
                                    required
                                    placeholder={t('enterName') || 'Enter full name'}
                                    className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50"
                                    value={cashierFormData.name}
                                    onChange={e => setCashierFormData({ ...cashierFormData, name: e.target.value })}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="cashier-username" className="text-gray-700 dark:text-gray-300 font-bold">
                                    {t("username") || "Username"}
                                </Label>
                                <Input
                                    id="cashier-username"
                                    placeholder={t('enterUsername') || 'e.g., jane_doe'}
                                    className={`rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 ${usernameError ? 'border-red-400' : ''}`}
                                    value={cashierFormData.username}
                                    onChange={e => { setCashierFormData({ ...cashierFormData, username: e.target.value.toLowerCase().replace(/\s+/g, '_') }); setUsernameError(''); }}
                                    disabled={isLoading}
                                />
                                {usernameError && <p className="flex items-center gap-1 text-xs text-red-500 mt-1"><AlertCircle className="w-3 h-3"/>{usernameError}</p>}
                                <p className="text-[10px] text-gray-400">Only lowercase letters, numbers and underscores (a-z, 0-9, _)</p>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="cashier-password" className="text-gray-700 dark:text-gray-300 font-bold">
                                        {t("password") || "Password"}
                                    </Label>
                                    <Input
                                        id="cashier-password"
                                        type="password"
                                        required
                                        placeholder={t('enterPassword') || 'Min. 6 characters'}
                                        className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50"
                                        value={cashierFormData.password}
                                        onChange={e => setCashierFormData({ ...cashierFormData, password: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="cashier-confirm" className="text-gray-700 dark:text-gray-300 font-bold">
                                        {t("confirmPassword") || "Confirm Password"}
                                    </Label>
                                    <Input
                                        id="cashier-confirm"
                                        type="password"
                                        required
                                        placeholder={t('enterPassword') || 'Confirm password'}
                                        className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50"
                                        value={cashierFormData.confirmPassword}
                                        onChange={e => setCashierFormData({ ...cashierFormData, confirmPassword: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="cashier-branch" className="text-gray-700 dark:text-gray-300 font-bold">
                                        {t("branch") || "Branch"}
                                    </Label>
                                    <select
                                        id="cashier-branch"
                                        className="flex h-10 w-full rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-800 dark:bg-gray-800/50 dark:ring-offset-gray-950 dark:placeholder:text-gray-400 dark:focus-visible:ring-blue-500"
                                        value={cashierFormData.branchId}
                                        onChange={e => setCashierFormData({ ...cashierFormData, branchId: e.target.value })}
                                    >
                                        {branches.map(b => (
                                            <option key={b.id} value={b.id}>{b.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="cashier-role" className="text-gray-700 dark:text-gray-300 font-bold">
                                        {t("role") || "Role"}
                                    </Label>
                                    <select
                                        id="cashier-role"
                                        className="flex h-10 w-full rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-800 dark:bg-gray-800/50 dark:ring-offset-gray-950 dark:placeholder:text-gray-400 dark:focus-visible:ring-blue-500"
                                        value={cashierFormData.role}
                                        onChange={e => setCashierFormData({ ...cashierFormData, role: e.target.value as "Cashier" | "Manager" })}
                                    >
                                        <option value="Cashier">{t("cashier") || "Cashier"}</option>
                                        <option value="Manager">{t("manager") || "Manager"}</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="cashier-status" className="text-gray-700 dark:text-gray-300 font-bold">
                                    {t("status") || "Status"}
                                </Label>
                                <select
                                    id="cashier-status"
                                    className="flex h-10 w-full rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-800 dark:bg-gray-800/50 dark:ring-offset-gray-950 dark:placeholder:text-gray-400 dark:focus-visible:ring-blue-500"
                                    value={cashierFormData.status}
                                    onChange={e => setCashierFormData({ ...cashierFormData, status: e.target.value as "Active" | "Suspended" })}
                                >
                                    <option value="Active">{t("active") || "Active"}</option>
                                    <option value="Suspended">{t("suspended") || "Suspended"}</option>
                                </select>
                            </div>

                            <Button type="submit" disabled={isLoading} className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white mt-4">
                                {isLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('saving') || 'Saving...'}</> : (t("createCashierAccount") || "Create Cashier Account")}
                            </Button>
                        </form>
                    </TabsContent>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
