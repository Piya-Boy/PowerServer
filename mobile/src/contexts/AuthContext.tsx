import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api } from '../services/api';

interface User {
    id: number;
    email: string;
    username: string;
    role: string;
    is_active: boolean;
    totp_enabled: boolean;
}

interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: (loginId: string, password: string) => Promise<{ requires2FA?: boolean; tempToken?: string }>;
    verify2FA: (tempToken: string, code: string) => Promise<void>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    isAuthenticated: false,
    loading: true,
    login: async () => ({}),
    verify2FA: async () => { },
    logout: async () => { },
    refreshUser: async () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // Try to restore session on mount
    useEffect(() => {
        restoreSession();
    }, []);

    const restoreSession = async () => {
        try {
            const token = await SecureStore.getItemAsync('access_token');
            if (token) {
                api.setToken(token);
                const data = await api.getCurrentUser();
                setUser(data.user);
            }
        } catch (err) {
            // Token expired or invalid
            await SecureStore.deleteItemAsync('access_token');
            await SecureStore.deleteItemAsync('refresh_token');
            api.clearToken();
        } finally {
            setLoading(false);
        }
    };

    const login = async (loginId: string, password: string) => {
        const data = await api.login(loginId, password);

        if (data.requires_2fa) {
            return { requires2FA: true, tempToken: data.temp_token };
        }

        // Save tokens
        await SecureStore.setItemAsync('access_token', data.access_token);
        await SecureStore.setItemAsync('refresh_token', data.refresh_token);
        api.setToken(data.access_token);
        setUser(data.user);
        return {};
    };

    const verify2FA = async (tempToken: string, code: string) => {
        const data = await api.verify2FA(tempToken, code);
        await SecureStore.setItemAsync('access_token', data.access_token);
        await SecureStore.setItemAsync('refresh_token', data.refresh_token);
        api.setToken(data.access_token);
        setUser(data.user);
    };

    const logout = async () => {
        await SecureStore.deleteItemAsync('access_token');
        await SecureStore.deleteItemAsync('refresh_token');
        api.clearToken();
        setUser(null);
    };

    const refreshUser = async () => {
        try {
            const data = await api.getCurrentUser();
            setUser(data.user);
        } catch {
            // ignore
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated: !!user,
                loading,
                login,
                verify2FA,
                logout,
                refreshUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
