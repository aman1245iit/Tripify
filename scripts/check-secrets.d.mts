export const PATTERNS: Record<string, RegExp>;
export function findSecrets(text: string): { line: number; kind: string }[];
export function exposedPrivateNames(text: string): string[];
