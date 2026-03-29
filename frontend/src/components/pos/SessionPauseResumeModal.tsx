"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertCircle, Lock } from "lucide-react";
import { useCashierStore } from "@/lib/store/cashierStore";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";

interface SessionPauseResumeModalProps {
    isOpen: boolean;
    isPaused: boolean;
    onClose: () => void;
}

export function SessionPauseResumeModal({ isOpen, isPaused, onClose }: SessionPauseResumeModalProps) {
    const { currentSession, pauseSession, resumeSession } = useCashierStore();
    const { t } = useTranslation();
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const handlePauseSession = () => {
        pauseSession();
        toast.success(t('sessionPaused') || 'Session paused');
        setPassword("");
        setError("");
        onClose();
    };

    const handleResumeSession = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setIsLoading(true);

        if (!password) {
            setError(t('enterPassword') || 'Please enter your password');
            setIsLoading(false);
            return;
        }

        try {
            const result = await resumeSession(password);

            if (result.success) {
                toast.success(result.message);
                setPassword("");
                setError("");
                onClose();
            } else {
                setError(result.message);
                toast.error(result.message);
            }
        } catch {
            setError("Resume failed. Please try again.");
            toast.error("Resume failed. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>
                        {isPaused
                            ? (t('resumeSession') || 'Resume Session')
                            : (t('pauseSession') || 'Pause Session')}
                    </DialogTitle>
                    <DialogDescription>
                        {isPaused
                            ? t('resumeSessionDescription') || 'Enter your password to resume your work session'
                            : t('pauseSessionDescription') || 'Pause your cashier session temporarily'}
                    </DialogDescription>
                </DialogHeader>

                {isPaused ? (
                    <form onSubmit={handleResumeSession} className="space-y-4">
                        {/* Paused Session Info */}
                        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                            <p className="text-sm text-blue-700 dark:text-blue-300">
                                <strong>{currentSession?.name}</strong>
                                <br />
                                <span className="text-xs">
                                    {t('sessionPausedAt') || 'Session paused at'}: {currentSession?.pausedTime ? new Date(currentSession.pausedTime).toLocaleTimeString() : 'N/A'}
                                </span>
                            </p>
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div className="flex gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                                <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                            </div>
                        )}

                        {/* Password Input */}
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
                                    disabled={isLoading}
                                    className="pl-10 pr-10"
                                    autoFocus
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    disabled={isLoading}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                                >
                                    {showPassword ? '👁️' : '👁️‍🗨️'}
                                </button>
                            </div>
                        </div>

                        <DialogFooter className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onClose}
                                disabled={isLoading}
                            >
                                {t('cancel') || 'Cancel'}
                            </Button>
                            <Button
                                type="submit"
                                disabled={isLoading}
                                className="bg-blue-600 hover:bg-blue-700"
                            >
                                {isLoading ? (t('resuming') || 'Resuming...') : (t('resumeSession') || 'Resume Session')}
                            </Button>
                        </DialogFooter>
                    </form>
                ) : (
                    <div className="space-y-4">
                        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                            <p className="text-sm text-amber-700 dark:text-amber-300">
                                {t('pauseSessionWarning') || 'Your session will be paused. You will need to enter your password to resume work.'}
                            </p>
                        </div>

                        <DialogFooter className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onClose}
                            >
                                {t('cancel') || 'Cancel'}
                            </Button>
                            <Button
                                onClick={handlePauseSession}
                                className="bg-amber-600 hover:bg-amber-700"
                            >
                                {t('pauseSession') || 'Pause Session'}
                            </Button>
                        </DialogFooter>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
