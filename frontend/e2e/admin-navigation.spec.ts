import { test, expect } from '@playwright/test';

test('admin sidebar links navigate to pages', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByText('NextAdmin')).toBeVisible();

    await page.locator('a[href="/admin/products"]').click();
    await expect(page).toHaveURL(/\/admin\/products$/);

    await page.locator('a[href="/admin/orders"]').click();
    await expect(page).toHaveURL(/\/admin\/orders$/);

    await page.locator('a[href="/"]').click();
    await expect(page.getByText(/Kassir kirish/i)).toBeVisible();
});

