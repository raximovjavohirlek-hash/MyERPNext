import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CashierLoginModal } from '../CashierLoginModal';

const mocks = vi.hoisted(() => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
    },
    cashierStore: {
        loginAttempts: 0,
        login: vi.fn<
            (username: string, password: string) => Promise<{ success: boolean; message: string }>
        >(),
    },
}));

vi.mock('@/lib/store/cashierStore', () => ({
    useCashierStore: () => ({
        login: mocks.cashierStore.login,
        loginAttempts: mocks.cashierStore.loginAttempts,
        resetLoginAttempts: vi.fn(),
    }),
}));

vi.mock('@/lib/i18n/store', () => ({
    useTranslation: () => ({
        t: () => '',
    }),
}));

vi.mock('sonner', () => ({ toast: mocks.toast }));

describe('CashierLoginModal', () => {
    beforeEach(() => {
        mocks.cashierStore.loginAttempts = 0;
        mocks.cashierStore.login.mockReset();
        mocks.toast.success.mockReset();
        mocks.toast.error.mockReset();
    });

    it('shows validation error if fields are empty', async () => {
        const user = userEvent.setup();
        render(<CashierLoginModal />);

        await user.click(screen.getByRole('button', { name: 'Login' }));

        expect(screen.getByText('Please fill in all fields')).toBeInTheDocument();
        expect(mocks.cashierStore.login).not.toHaveBeenCalled();
    });

    it('submits trimmed credentials and calls onLoginSuccess on success', async () => {
        const user = userEvent.setup();
        const onLoginSuccess = vi.fn();

        mocks.cashierStore.login.mockResolvedValue({ success: true, message: 'ok' });

        render(<CashierLoginModal onLoginSuccess={onLoginSuccess} />);

        await user.type(screen.getByPlaceholderText('Enter your username'), '  admin  ');
        await user.type(screen.getByPlaceholderText('Enter your password'), '  admin123  ');
        await user.click(screen.getByRole('button', { name: 'Login' }));

        expect(mocks.cashierStore.login).toHaveBeenCalledWith('admin', 'admin123');
        expect(mocks.toast.success).toHaveBeenCalled();
        expect(onLoginSuccess).toHaveBeenCalled();
    });

    it('shows attempts remaining counter when attempts > 0', () => {
        mocks.cashierStore.loginAttempts = 2;
        render(<CashierLoginModal />);
        expect(screen.getByText(/Attempts remaining/i)).toHaveTextContent('3');
    });

    it('toggles password visibility', async () => {
        const user = userEvent.setup();
        render(<CashierLoginModal />);

        const passwordInput = screen.getByPlaceholderText('Enter your password');
        expect(passwordInput).toHaveAttribute('type', 'password');

        await user.click(screen.getByRole('button', { name: '👁️‍🗨️' }));
        expect(passwordInput).toHaveAttribute('type', 'text');
    });
});
