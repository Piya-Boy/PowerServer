import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeMode } from '../theme';

interface ThemeContextType {
    theme: ThemeMode;
    setTheme: (theme: ThemeMode | 'system') => void;
    preference: ThemeMode | 'system';
}

const ThemeContext = createContext<ThemeContextType>({
    theme: 'dark',
    setTheme: () => { },
    preference: 'system',
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const systemScheme = useColorScheme();
    const [preference, setPreference] = useState<ThemeMode | 'system'>('system');

    useEffect(() => {
        AsyncStorage.getItem('theme_preference').then((val) => {
            if (val === 'dark' || val === 'light' || val === 'system') {
                setPreference(val);
            }
        });
    }, []);

    const theme: ThemeMode =
        preference === 'system'
            ? (systemScheme === 'light' ? 'light' : 'dark')
            : preference;

    const handleSetTheme = (t: ThemeMode | 'system') => {
        setPreference(t);
        AsyncStorage.setItem('theme_preference', t);
    };

    return (
        <ThemeContext.Provider value={{ theme, setTheme: handleSetTheme, preference }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    return useContext(ThemeContext);
}
