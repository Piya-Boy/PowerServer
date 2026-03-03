import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    ScrollView,
    RefreshControl,
    StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/api';
import { colors, spacing, radius, fontSize } from '../theme';

interface Metrics {
    cpu_percent?: number;
    memory_percent?: number;
    memory_used?: number;
    memory_total?: number;
    disk_percent?: number;
    disk_used?: number;
    disk_total?: number;
    network_bytes_sent?: number;
    network_bytes_recv?: number;
    uptime?: string;
    load_average?: number[];
}

export default function DashboardScreen() {
    const { user } = useAuth();
    const { theme } = useTheme();
    const c = colors[theme];

    const [metrics, setMetrics] = useState<Metrics>({});
    const [healthy, setHealthy] = useState<boolean | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadData = async () => {
        try {
            setError(null);
            const [metricsData, healthData] = await Promise.all([
                api.getSystemMetrics().catch(() => ({})),
                api.healthCheck().catch(() => ({ status: 'error' })),
            ]);
            setMetrics(metricsData);
            setHealthy(healthData.status === 'healthy');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    // Load on focus
    useFocusEffect(
        useCallback(() => {
            loadData();
            const interval = setInterval(loadData, 30000);
            return () => clearInterval(interval);
        }, [])
    );

    const formatBytes = (bytes?: number): string => {
        if (!bytes) return '0 B';
        const units = ['B', 'KB', 'MB', 'GB', 'TB'];
        let i = 0;
        let val = bytes;
        while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
        return `${val.toFixed(1)} ${units[i]}`;
    };

    const getColor = (pct?: number): string => {
        if (!pct) return c.success;
        if (pct >= 90) return c.danger;
        if (pct >= 70) return c.warning;
        return c.success;
    };

    return (
        <ScrollView
            style={[styles.container, { backgroundColor: c.background }]}
            contentContainerStyle={styles.content}
            refreshControl={
                <RefreshControl refreshing={loading} onRefresh={loadData} tintColor={c.accent} />
            }
        >
            {/* Header */}
            <View style={styles.header}>
                <Text style={[styles.greeting, { color: c.textSecondary }]}>
                    Hello, {user?.username || 'Admin'}
                </Text>
                <Text style={[styles.title, { color: c.text }]}>Dashboard</Text>
            </View>

            {/* Server Status */}
            <View style={[styles.statusCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <View style={styles.statusRow}>
                    <View
                        style={[
                            styles.statusDot,
                            { backgroundColor: healthy === null ? c.textSecondary : healthy ? c.success : c.danger },
                        ]}
                    />
                    <Text style={[styles.statusText, { color: c.text }]}>
                        {healthy === null ? 'Checking...' : healthy ? 'Server Healthy' : 'Server Unreachable'}
                    </Text>
                </View>
                {metrics.uptime && (
                    <Text style={[styles.uptimeText, { color: c.textSecondary }]}>
                        Uptime: {metrics.uptime}
                    </Text>
                )}
            </View>

            {/* Error banner */}
            {error && (
                <View style={[styles.errorBanner, { backgroundColor: `${c.danger}20`, borderColor: c.danger }]}>
                    <Text style={{ color: c.danger, fontSize: fontSize.sm }}>{error}</Text>
                </View>
            )}

            {/* Metrics Grid */}
            <View style={styles.grid}>
                <MetricCard
                    label="CPU"
                    value={`${metrics.cpu_percent?.toFixed(1) || '0'}%`}
                    color={getColor(metrics.cpu_percent)}
                    progress={metrics.cpu_percent}
                    c={c}
                />
                <MetricCard
                    label="Memory"
                    value={`${metrics.memory_percent?.toFixed(1) || '0'}%`}
                    subtitle={metrics.memory_total ? `${formatBytes(metrics.memory_used)} / ${formatBytes(metrics.memory_total)}` : undefined}
                    color={getColor(metrics.memory_percent)}
                    progress={metrics.memory_percent}
                    c={c}
                />
                <MetricCard
                    label="Disk"
                    value={`${metrics.disk_percent?.toFixed(1) || '0'}%`}
                    subtitle={metrics.disk_total ? `${formatBytes(metrics.disk_used)} / ${formatBytes(metrics.disk_total)}` : undefined}
                    color={getColor(metrics.disk_percent)}
                    progress={metrics.disk_percent}
                    c={c}
                />
                <MetricCard
                    label="Network"
                    value={formatBytes(metrics.network_bytes_recv)}
                    subtitle={`↑ ${formatBytes(metrics.network_bytes_sent)}`}
                    color={c.info}
                    c={c}
                />
            </View>

            {/* Load Average */}
            {metrics.load_average && (
                <View style={[styles.loadCard, { backgroundColor: c.card, borderColor: c.border }]}>
                    <Text style={[styles.loadTitle, { color: c.text }]}>Load Average</Text>
                    <View style={styles.loadRow}>
                        {['1m', '5m', '15m'].map((label, i) => (
                            <View key={label} style={styles.loadItem}>
                                <Text style={[styles.loadValue, { color: c.text }]}>
                                    {(metrics.load_average?.[i] ?? 0).toFixed(2)}
                                </Text>
                                <Text style={[styles.loadLabel, { color: c.textSecondary }]}>{label}</Text>
                            </View>
                        ))}
                    </View>
                </View>
            )}
        </ScrollView>
    );
}

function MetricCard({
    label,
    value,
    subtitle,
    color,
    progress,
    c,
}: {
    label: string;
    value: string;
    subtitle?: string;
    color: string;
    progress?: number;
    c: any;
}) {
    return (
        <View style={[cardStyles.card, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={[cardStyles.label, { color: c.textSecondary }]}>{label}</Text>
            <Text style={[cardStyles.value, { color: c.text }]}>{value}</Text>
            {subtitle && (
                <Text style={[cardStyles.subtitle, { color: c.textSecondary }]}>{subtitle}</Text>
            )}
            {progress !== undefined && (
                <View style={[cardStyles.bar, { backgroundColor: `${color}20` }]}>
                    <View
                        style={[cardStyles.barFill, { width: `${Math.min(progress, 100)}%`, backgroundColor: color }]}
                    />
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.md, paddingBottom: spacing.xxl },
    header: { marginBottom: spacing.lg, paddingTop: spacing.xl },
    greeting: { fontSize: fontSize.sm, marginBottom: spacing.xs },
    title: { fontSize: fontSize.xxl, fontWeight: '700' },
    statusCard: {
        flexDirection: 'column',
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        marginBottom: spacing.md,
    },
    statusRow: { flexDirection: 'row', alignItems: 'center' },
    statusDot: { width: 10, height: 10, borderRadius: 5, marginRight: spacing.sm },
    statusText: { fontSize: fontSize.md, fontWeight: '600' },
    uptimeText: { fontSize: fontSize.xs, marginTop: spacing.xs, marginLeft: 18 },
    errorBanner: {
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        marginBottom: spacing.md,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    loadCard: {
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
    },
    loadTitle: { fontSize: fontSize.md, fontWeight: '600', marginBottom: spacing.sm },
    loadRow: { flexDirection: 'row', justifyContent: 'space-around' },
    loadItem: { alignItems: 'center' },
    loadValue: { fontSize: fontSize.lg, fontWeight: '700', fontVariant: ['tabular-nums'] },
    loadLabel: { fontSize: fontSize.xs, marginTop: 2 },
});

const cardStyles = StyleSheet.create({
    card: {
        width: '48.5%',
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
    },
    label: { fontSize: fontSize.xs, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
    value: { fontSize: fontSize.xl, fontWeight: '700', marginTop: spacing.xs, fontVariant: ['tabular-nums'] },
    subtitle: { fontSize: fontSize.xs, marginTop: 2 },
    bar: { height: 4, borderRadius: 2, marginTop: spacing.sm, overflow: 'hidden' },
    barFill: { height: '100%', borderRadius: 2 },
});
