export type ThemeMode = 'dark' | 'light';

export interface ThemeColors {
    background: string;
    card: string;
    cardAlt: string;
    border: string;
    text: string;
    textSecondary: string;
    accent: string;
    accentLight: string;
    success: string;
    warning: string;
    danger: string;
    info: string;
}

export const colors: Record<ThemeMode, ThemeColors> = {
    dark: {
        background: '#0a0a1a',
        card: '#141428',
        cardAlt: '#1a1a36',
        border: '#2a2a4e',
        text: '#e2e8f0',
        textSecondary: '#94a3b8',
        accent: '#6366f1',
        accentLight: 'rgba(99, 102, 241, 0.15)',
        success: '#22c55e',
        warning: '#f59e0b',
        danger: '#ef4444',
        info: '#0ea5e9',
    },
    light: {
        background: '#f8fafc',
        card: '#ffffff',
        cardAlt: '#f1f5f9',
        border: '#e2e8f0',
        text: '#1e293b',
        textSecondary: '#64748b',
        accent: '#6366f1',
        accentLight: 'rgba(99, 102, 241, 0.08)',
        success: '#16a34a',
        warning: '#d97706',
        danger: '#dc2626',
        info: '#0284c7',
    },
};

export const spacing = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
};

export const radius = {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 20,
    full: 999,
};

export const fontSize = {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 18,
    xl: 22,
    xxl: 28,
    hero: 34,
};
