import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export { escapeHtml } from "@/lib/security/escapeHtml"

/** Compare money amounts with tolerance for floating-point noise */
export function amountsEqual(a: number, b: number, epsilon = 0.005): boolean {
  return Math.abs(a - b) < epsilon
}
