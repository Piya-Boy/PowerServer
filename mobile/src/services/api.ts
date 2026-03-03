import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const SERVER_URL_KEY = 'server_url';
const DEFAULT_URL = 'http://localhost:5000/api/v1';

class ApiService {
    private baseUrl: string = DEFAULT_URL;
    private token: string | null = null;

    async init() {
        const url = await AsyncStorage.getItem(SERVER_URL_KEY);
        if (url) this.baseUrl = url;
        const token = await SecureStore.getItemAsync('access_token');
        if (token) this.token = token;
    }

    async setServerUrl(url: string) {
        // Ensure it ends with /api/v1
        const normalized = url.replace(/\/+$/, '');
        this.baseUrl = normalized.includes('/api/v1') ? normalized : `${normalized}/api/v1`;
        await AsyncStorage.setItem(SERVER_URL_KEY, this.baseUrl);
    }

    async getServerUrl(): Promise<string> {
        return this.baseUrl;
    }

    setToken(token: string) {
        this.token = token;
    }

    clearToken() {
        this.token = null;
    }

    private async request(endpoint: string, options: RequestInit = {}): Promise<any> {
        const url = `${this.baseUrl}${endpoint}`;

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        };

        const config: RequestInit = {
            ...options,
            headers: { ...headers, ...(options.headers as Record<string, string> || {}) },
        };

        try {
            const response = await fetch(url, config);

            if (response.status === 401) {
                // Try refresh
                const refreshed = await this.refreshToken();
                if (refreshed) {
                    const retryHeaders = { ...headers, Authorization: `Bearer ${this.token}` };
                    const retryResponse = await fetch(url, { ...config, headers: retryHeaders });
                    return this.handleResponse(retryResponse);
                }
                throw new Error('Session expired');
            }

            return this.handleResponse(response);
        } catch (error) {
            throw error;
        }
    }

    private async handleResponse(response: Response): Promise<any> {
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'Request failed');
        }
        return data;
    }

    private async refreshToken(): Promise<boolean> {
        const refreshToken = await SecureStore.getItemAsync('refresh_token');
        if (!refreshToken) return false;

        try {
            const response = await fetch(`${this.baseUrl}/auth/refresh`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${refreshToken}`,
                },
            });

            if (response.ok) {
                const data = await response.json();
                this.token = data.access_token;
                await SecureStore.setItemAsync('access_token', data.access_token);
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }

    // =====================
    // Auth
    // =====================
    async login(loginId: string, password: string) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: loginId, password }),
        });
    }

    async verify2FA(tempToken: string, code: string) {
        return this.request('/2fa/verify', {
            method: 'POST',
            body: JSON.stringify({ temp_token: tempToken, code }),
        });
    }

    async getCurrentUser() {
        return this.request('/auth/me');
    }

    // =====================
    // System
    // =====================
    async getSystemMetrics() {
        return this.request('/system/metrics');
    }

    async getSystemInfo() {
        return this.request('/system/info');
    }

    async healthCheck() {
        return this.request('/system/health');
    }

    async getProcesses() {
        return this.request('/system/processes');
    }

    async getServices() {
        return this.request('/system/services');
    }

    // =====================
    // Apps
    // =====================
    async getApps() {
        return this.request('/apps');
    }

    async restartApp(id: number) {
        return this.request(`/apps/${id}/restart`, { method: 'POST' });
    }

    // =====================
    // Docker
    // =====================
    async getContainers() {
        return this.request('/docker/containers?all=true');
    }

    async restartContainer(id: string) {
        return this.request(`/docker/containers/${id}/restart`, {
            method: 'POST',
            body: JSON.stringify({ timeout: 10 }),
        });
    }

    // =====================
    // Monitoring
    // =====================
    async getMonitoringStatus() {
        return this.request('/monitoring/status');
    }

    async startMonitoring() {
        return this.request('/monitoring/start', { method: 'POST' });
    }

    async stopMonitoring() {
        return this.request('/monitoring/stop', { method: 'POST' });
    }

    // =====================
    // Cache
    // =====================
    async getCacheStats() {
        return this.request('/cache/stats');
    }

    async clearCache() {
        return this.request('/cache/clear', { method: 'POST' });
    }

    // =====================
    // Push Tokens
    // =====================
    async registerPushToken(token: string, deviceName: string, platform: string) {
        return this.request('/push/register', {
            method: 'POST',
            body: JSON.stringify({ token, device_name: deviceName, platform }),
        });
    }

    async unregisterPushToken(token: string) {
        return this.request('/push/unregister', {
            method: 'DELETE',
            body: JSON.stringify({ token }),
        });
    }
}

export const api = new ApiService();
