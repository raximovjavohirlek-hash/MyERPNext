import { test, expect } from '@playwright/test';

test('Integrations: fiscal settings persist after reload', async ({ page }) => {
    await page.goto('/admin/integrations');

    // Fiscal tab is default
    await page.locator('button.w-12.h-7.rounded-full').click(); // enable toggle

    await page.locator('input').nth(0).fill('https://ofd.test/api'); // OFD URL
    await page.getByPlaceholder('OFD token...').fill('tok_123');
    await page.getByPlaceholder('123456789').fill('987654321');

    await page.getByRole('button', { name: 'Saqlash' }).click();

    // Reload page and verify persisted
    await page.reload();
    await expect(page.locator('input').nth(0)).toHaveValue('https://ofd.test/api');
    await expect(page.getByPlaceholder('OFD token...')).toHaveValue('tok_123');
    await expect(page.getByPlaceholder('123456789')).toHaveValue('987654321');

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nextpos-integrations') || '{}'));
    expect(saved.ofdUrl).toBe('https://ofd.test/api');
    expect(saved.ofdToken).toBe('tok_123');
    expect(saved.innNumber).toBe('987654321');
    expect(saved.fiscalEnabled).toBe(true);
});

test('Integrations: Telegram test calls API and saves settings', async ({ page }) => {
    await page.goto('/admin/integrations');
    await page.getByRole('button', { name: 'Telegram' }).click();

    await page.getByPlaceholder('123456:ABC-DEF...').fill('TESTTOKEN');
    await page.getByPlaceholder('-1001234567890').fill('123');

    await page.route('https://api.telegram.org/**', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            headers: {
                'access-control-allow-origin': '*',
            },
            body: JSON.stringify({ ok: true }),
        });
    });

    await page.getByRole('button', { name: 'Test xabar' }).click();

    // Settings are saved as a side-effect of successful test send
    await expect
        .poll(async () => {
            const raw = await page.evaluate(() => localStorage.getItem('nextpos-integrations'));
            return raw ? JSON.parse(raw) : null;
        })
        .toMatchObject({ botToken: 'TESTTOKEN', chatId: '123' });
});

test('Integrations: Open API backend health check updates status', async ({ page }) => {
    await page.goto('/admin/integrations');
    await page.getByRole('button', { name: 'Open API' }).click();

    await page.route('http://localhost:4000/api/health', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            headers: {
                'access-control-allow-origin': '*',
            },
            body: JSON.stringify({ status: 'success', timestamp: new Date().toISOString() }),
        });
    });

    await page.getByRole('button', { name: 'Backend Test' }).click();
    await expect(page.getByText('Backend API — ishlamoqda ✅')).toBeVisible();
});
