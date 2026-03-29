"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Lock, User, AlertCircle } from "lucide-react";
import { useCashierStore } from "@/lib/store/cashierStore";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";

interface CashierLoginModalProps {
    onLoginSuccess?: () => void;
}

export function CashierLoginModal({ onLoginSuccess }: CashierLoginModalProps) {
    const { login, loginAttempts, resetLoginAttempts } = useCashierStore();
    const { t } = useTranslation();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setIsLoading(true);

        const trimmedUsername = username.trim();
        const trimmedPassword = password.trim();

        if (!trimmedUsername || !trimmedPassword) {
            setError(t('fillAllFields') || "Please fill in all fields");
            setIsLoading(false);
            return;
        }

        console.log('[NextPOS] Login attempt:', trimmedUsername);

        try {
            const result = await login(trimmedUsername, trimmedPassword);

            if (result.success) {
                toast.success(result.message);
                setUsername("");
                setPassword("");
                onLoginSuccess?.();
            } else {
                setError(result.message);
                toast.error(result.message);
            }
        } catch (err) {
            setError("Login failed. Please try again.");
            toast.error("Login failed. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const isAccountLocked = loginAttempts >= 5;

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
            <Card className="w-full max-w-md shadow-xl border-0">
                <CardHeader className="space-y-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg">
                    <CardTitle className="text-2xl">{t('cashierLogin') || 'Cashier Login'}</CardTitle>
                    <CardDescription className="text-blue-100">
                        {t('enterCredentials') || 'Enter your credentials to start your shift'}
                    </CardDescription>
                </CardHeader>

                <CardContent className="pt-8">
                    <form onSubmit={handleLogin} className="space-y-6">
                        {/* Error Message */}
                        {(error || isAccountLocked) && (
                            <div className="flex gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                                <div className="text-sm text-red-700 dark:text-red-300">
                                    {isAccountLocked
                                        ? t('accountLocked') || 'Account locked due to too many failed attempts'
                                        : error}
                                </div>
                            </div>
                        )}

                        {/* Username Field */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                {t('username') || 'Username'}
                            </label>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                <Input
                                    type="text"
                                    placeholder={t('enterUsername') || 'Enter your username'}
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    disabled={isAccountLocked || isLoading}
                                    className="pl-10 py-2 h-auto"
                                />
                            </div>
                        </div>

                        {/* Password Field */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                {t('password') || 'Password'}
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                <Input
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder={t('enterPassword') || 'Enter your password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    disabled={isAccountLocked || isLoading}
                                    className="pl-10 pr-10 py-2 h-auto"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    disabled={isAccountLocked || isLoading}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                                >
                                    {showPassword ? '👁️' : '👁️‍🗨️'}
                                </button>
                            </div>
                        </div>

                        {/* Failed Attempts Counter */}
                        {loginAttempts > 0 && loginAttempts < 5 && (
                            <div className="text-xs text-orange-600 dark:text-orange-400 text-center">
                                {t('attemptsRemaining') || 'Attempts remaining'}: {5 - loginAttempts}
                            </div>
                        )}

                        {/* Login Button */}
                        <Button
                            type="submit"
                            disabled={isAccountLocked || isLoading}
                            className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        >
                            {isLoading ? (t('loggingIn') || 'Logging in...') : (t('login') || 'Login')}
                        </Button>

                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
