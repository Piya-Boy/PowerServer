import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext(null);

// Get the resolved theme based on current setting and OS preference
function getResolvedTheme(theme) {
    if (theme === 'system') {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return theme;
}

export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(() => {
        return localStorage.getItem('theme') || 'dark';
    });

    const [resolvedTheme, setResolvedTheme] = useState(() => {
        const stored = localStorage.getItem('theme') || 'dark';
        return getResolvedTheme(stored);
    });

    const [customTheme, setCustomTheme] = useState(null);

    // Apply CSS custom property overrides from a theme
    const applyCustomColors = useCallback((overrides) => {
        const root = document.documentElement;
        if (!overrides || Object.keys(overrides).length === 0) return;
        Object.entries(overrides).forEach(([prop, value]) => {
            root.style.setProperty(prop, value);
        });
    }, []);

    // Remove all inline CSS custom property overrides
    const clearCustomColors = useCallback(() => {
        const root = document.documentElement;
        const cssProps = [
            '--bg-body', '--bg-sidebar', '--bg-card', '--bg-hover', '--bg-elevated',
            '--bg-secondary', '--bg-tertiary', '--border-default', '--border-subtle',
            '--border-active', '--border-hover', '--text-primary', '--text-secondary',
            '--text-tertiary', '--shadow-sm', '--shadow-md', '--shadow-lg',
            '--scrollbar-track', '--scrollbar-thumb', '--bg-code', '--text-code',
        ];
        cssProps.forEach(prop => root.style.removeProperty(prop));
    }, []);

    // Update the DOM attribute and resolved theme
    const applyTheme = useCallback((newTheme) => {
        document.documentElement.setAttribute('data-theme', newTheme);
        setResolvedTheme(getResolvedTheme(newTheme));
    }, []);

    // Public setter that updates state, localStorage, and DOM
    const setTheme = useCallback((newTheme, customThemeData = null) => {
        setThemeState(newTheme);
        localStorage.setItem('theme', newTheme);
        applyTheme(newTheme);

        // Handle custom theme overrides
        if (customThemeData) {
            setCustomTheme(customThemeData);
            applyCustomColors(customThemeData.overrides || {});
        } else {
            clearCustomColors();
            setCustomTheme(null);
        }
    }, [applyTheme, applyCustomColors, clearCustomColors]);

    // Fetch active custom theme on mount
    useEffect(() => {
        const fetchActiveTheme = async () => {
            try {
                const token = localStorage.getItem('accessToken');
                if (!token) return;

                const { api } = await import('../services/api');
                const data = await api.getActiveTheme();
                if (data?.slug && data?.overrides) {
                    setCustomTheme(data);
                    applyCustomColors(data.overrides);
                }
            } catch {
                // Not logged in or no custom theme
            }
        };
        fetchActiveTheme();
    }, [applyCustomColors]);

    // Listen for OS theme changes when using 'system' theme
    useEffect(() => {
        if (theme !== 'system') return;

        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

        const handleChange = (e) => {
            setResolvedTheme(e.matches ? 'dark' : 'light');
        };

        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
    }, [theme]);

    // Apply theme on mount (handles cases where FOUC script didn't run)
    useEffect(() => {
        applyTheme(theme);
    }, [theme, applyTheme]);

    const value = {
        theme,           // Current setting: 'dark' | 'light' | 'system'
        resolvedTheme,   // Actual appearance: 'dark' | 'light'
        setTheme,        // Function to change theme
        customTheme,     // Active custom theme data or null
        applyCustomColors,
        clearCustomColors,
    };

    return (
        <ThemeContext.Provider value={value}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}

export default ThemeContext;

