import { useEffect, useRef } from 'react';

// Common barcode scanners act as keyboards that type quickly.
// Typical human typing takes ~100-200ms per character.
// Scanners typically take < 30ms per character.
// Scanners usually append an "Enter" (Carriage Return) at the end.

interface UseBarcodeScannerProps {
    onScan: (barcode: string) => void;
    // Maximum time between keystrokes to be considered a scan (in milliseconds)
    timingThreshold?: number;
    // Minimum length of a barcode string
    minLength?: number;
}

export function useBarcodeScanner({
    onScan,
    timingThreshold = 50,
    minLength = 4
}: UseBarcodeScannerProps) {
    const buffer = useRef<string>("");
    const lastKeyTime = useRef<number>(0);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Ignore events from input fields, textareas, etc.
            const target = e.target as HTMLElement;
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
                // We still might want to capture barcode if the user has cursor inside a generic
                // search input, but for simplicity we ignore standard inputs.
                return;
            }

            const currentTime = performance.now();
            const timeDiff = currentTime - lastKeyTime.current;

            // If time since last keypress is too long, reset the buffer
            if (timeDiff > timingThreshold) {
                buffer.current = "";
            }

            // If the key is Enter, evaluate the buffer
            if (e.key === 'Enter') {
                if (buffer.current.length >= minLength) {
                    onScan(buffer.current);
                    e.preventDefault(); // Prevent default form submission or page scroll
                }
                buffer.current = ""; // Clear buffer after evaluation
            }
            // Only add valid printable characters focusing on alphanumeric 
            else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                buffer.current += e.key;
            }

            lastKeyTime.current = currentTime;
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [onScan, timingThreshold, minLength]);
}
