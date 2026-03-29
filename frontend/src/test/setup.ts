import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Radix UI / ResizeObserver stubs (jsdom doesn't implement them)
class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
}

vi.stubGlobal('ResizeObserver', ResizeObserverStub);

