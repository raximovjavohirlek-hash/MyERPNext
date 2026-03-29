import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AdminSidebar } from '../AdminSidebar';

let pathname = '/admin/products';

vi.mock('next/navigation', () => ({
    usePathname: () => pathname,
}));

vi.mock('next/link', () => ({
    default: ({ href, children }: { href: string; children: React.ReactNode }) => (
        <a href={href}>{children}</a>
    ),
}));

vi.mock('@/lib/i18n/store', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

describe('AdminSidebar', () => {
    it('marks current route as active and renders links', () => {
        pathname = '/admin/products';
        render(<AdminSidebar />);

        const products = screen.getByText('adminProducts');
        expect(products).toHaveClass('bg-blue-600');

        const ordersLink = screen.getByText('adminOrders').closest('a');
        expect(ordersLink).toHaveAttribute('href', '/admin/orders');

        const posLink = screen.getByText('goToPOS').closest('a');
        expect(posLink).toHaveAttribute('href', '/');
    });
});

