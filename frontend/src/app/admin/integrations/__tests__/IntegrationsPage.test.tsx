import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import IntegrationsPage from '../page';

const mocks = vi.hoisted(() => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
    },
    axios: {
        post: vi.fn(),
        get: vi.fn(),
    },
}));

vi.mock('sonner', () => ({ toast: mocks.toast }));

vi.mock('@/lib/i18n/store', () => ({
    useTranslation: () => ({
        t: () => '',
    }),
}));

vi.mock('axios', () => ({
    default: mocks.axios,
    isAxiosError: () => true,
}));

function getSaved() {
    const raw = localStorage.getItem('nextpos-integrations');
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
}

function inputByLabel(label: string): HTMLInputElement {
    const labelEl = screen.getByText(label);
    const wrapper = labelEl.parentElement;
    const input = wrapper?.querySelector('input');
    if (!input) {
        throw new Error(`Input not found for label: ${label}`);
    }
    return input as HTMLInputElement;
}

describe('Admin Integrations page', () => {
    beforeEach(() => {
        localStorage.clear();
        mocks.toast.success.mockReset();
        mocks.toast.error.mockReset();
        mocks.axios.post.mockReset();
        mocks.axios.get.mockReset();
    });

    it('hydrates inputs from localStorage', async () => {
        localStorage.setItem(
            'nextpos-integrations',
            JSON.stringify({
                ofdUrl: 'https://example.com/ofd',
                innNumber: '123456789',
                fiscalEnabled: true,
            })
        );

        render(<IntegrationsPage />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('https://example.com/ofd')).toBeInTheDocument();
            expect(screen.getByDisplayValue('123456789')).toBeInTheDocument();
        });
    });

    it('saves fiscal settings to localStorage on "Saqlash"', async () => {
        const user = userEvent.setup();
        render(<IntegrationsPage />);

        await user.clear(inputByLabel('OFD Server URL'));
        await user.type(inputByLabel('OFD Server URL'), 'https://ofd.test/api');

        await user.type(inputByLabel('API Token'), 'tok_123');
        await user.type(inputByLabel('INN (STIR)'), '987654321');

        await user.click(screen.getByRole('button', { name: 'Saqlash' }));

        const saved = getSaved();
        expect(saved?.ofdUrl).toBe('https://ofd.test/api');
        expect(saved?.ofdToken).toBe('tok_123');
        expect(saved?.innNumber).toBe('987654321');
        expect(mocks.toast.success).toHaveBeenCalledWith('OFD sozlamalari saqlandi!');
    });

    it('telegram test requires token/chatId and posts when provided', async () => {
        const user = userEvent.setup();
        render(<IntegrationsPage />);

        // Switch to Telegram tab
        await user.click(screen.getByRole('button', { name: 'Telegram' }));

        await user.click(screen.getByRole('button', { name: 'Test xabar' }));
        expect(mocks.toast.error).toHaveBeenCalledWith("Bot token va Chat ID ni to'ldiring!");

        mocks.axios.post.mockResolvedValue({ data: { ok: true } });

        await user.type(inputByLabel('Bot Token'), 'TESTTOKEN');
        await user.type(inputByLabel('Chat ID'), '123');

        await user.click(screen.getByRole('button', { name: 'Test xabar' }));

        await waitFor(() => {
            expect(mocks.axios.post).toHaveBeenCalled();
        });

        const [url, body] = mocks.axios.post.mock.calls[0];
        expect(url).toBe('https://api.telegram.org/botTESTTOKEN/sendMessage');
        expect(body).toEqual(
            expect.objectContaining({
                chat_id: '123',
                text: expect.stringContaining('NextPOS'),
            })
        );

        const saved = getSaved();
        expect(saved?.botToken).toBe('TESTTOKEN');
        expect(saved?.chatId).toBe('123');
    });
});
