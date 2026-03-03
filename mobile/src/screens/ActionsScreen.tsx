import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    StyleSheet,
    Alert,
    RefreshControl,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/api';
import { colors, spacing, radius, fontSize } from '../theme';

interface AppItem {
    id: number;
    name: string;
    status: string;
}

interface ContainerItem {
    id: string;
    name: string;
    status: string;
}

export default function ActionsScreen() {
    const { theme } = useTheme();
    const c = colors[theme];

    const [apps, setApps] = useState<AppItem[]>([]);
    const [containers, setContainers] = useState<ContainerItem[]>([]);
    const [monitoringActive, setMonitoringActive] = useState(false);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    const loadData = async () => {
        try {
            const [appsData, containersData, monStatus] = await Promise.all([
                api.getApps().catch(() => ({ applications: [] })),
                api.getContainers().catch(() => ({ containers: [] })),
                api.getMonitoringStatus().catch(() => ({ monitoring_active: false })),
            ]);
            setApps(appsData.applications || []);
            setContainers((containersData.containers || []).slice(0, 10));
            setMonitoringActive(monStatus.monitoring_active || false);
        } catch {
            // ignore
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [])
    );

    const confirmAction = (title: string, message: string, action: () => Promise<void>) => {
        Alert.alert(title, message, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Confirm',
                style: 'destructive',
                onPress: action,
            },
        ]);
    };

    const handleRestartApp = (app: AppItem) => {
        confirmAction('Restart App', `Restart "${app.name}"?`, async () => {
            setActionLoading(`app-${app.id}`);
            try {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await api.restartApp(app.id);
                Alert.alert('Success', `${app.name} restarted`);
                loadData();
            } catch (err: any) {
                Alert.alert('Error', err.message);
            } finally {
                setActionLoading(null);
            }
        });
    };

    const handleRestartContainer = (container: ContainerItem) => {
        confirmAction('Restart Container', `Restart "${container.name}"?`, async () => {
            setActionLoading(`container-${container.id}`);
            try {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await api.restartContainer(container.id);
                Alert.alert('Success', `${container.name} restarted`);
                loadData();
            } catch (err: any) {
                Alert.alert('Error', err.message);
            } finally {
                setActionLoading(null);
            }
        });
    };

    const handleToggleMonitoring = async () => {
        setActionLoading('monitoring');
        try {
            if (monitoringActive) {
                await api.stopMonitoring();
            } else {
                await api.startMonitoring();
            }
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setMonitoringActive(!monitoringActive);
        } catch (err: any) {
            Alert.alert('Error', err.message);
        } finally {
            setActionLoading(null);
        }
    };

    const handleClearCache = () => {
        confirmAction('Clear Cache', 'Clear all cached data?', async () => {
            setActionLoading('cache');
            try {
                await api.clearCache();
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Alert.alert('Success', 'Cache cleared');
            } catch (err: any) {
                Alert.alert('Error', err.message);
            } finally {
                setActionLoading(null);
            }
        });
    };

    return (
        <ScrollView
            style={[styles.container, { backgroundColor: c.background }]}
            contentContainerStyle={styles.content}
            refreshControl={
                <RefreshControl refreshing={loading} onRefresh={loadData} tintColor={c.accent} />
            }
        >
            <View style={styles.header}>
                <Text style={[styles.title, { color: c.text }]}>Quick Actions</Text>
                <Text style={[styles.subtitle, { color: c.textSecondary }]}>Manage your server on the go</Text>
            </View>

            {/* System Actions */}
            <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>SYSTEM</Text>
            <View style={[styles.actionsCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <ActionRow
                    icon="📡"
                    title="Monitoring"
                    subtitle={monitoringActive ? 'Active' : 'Inactive'}
                    actionLabel={monitoringActive ? 'Stop' : 'Start'}
                    actionColor={monitoringActive ? c.danger : c.success}
                    loading={actionLoading === 'monitoring'}
                    onPress={handleToggleMonitoring}
                    c={c}
                />
                <View style={[styles.divider, { backgroundColor: c.border }]} />
                <ActionRow
                    icon="🗑️"
                    title="Clear Cache"
                    subtitle="Remove all cached data"
                    actionLabel="Clear"
                    actionColor={c.warning}
                    loading={actionLoading === 'cache'}
                    onPress={handleClearCache}
                    c={c}
                />
            </View>

            {/* Applications */}
            {apps.length > 0 && (
                <>
                    <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>APPLICATIONS</Text>
                    <View style={[styles.actionsCard, { backgroundColor: c.card, borderColor: c.border }]}>
                        {apps.map((app, i) => (
                            <React.Fragment key={app.id}>
                                {i > 0 && <View style={[styles.divider, { backgroundColor: c.border }]} />}
                                <ActionRow
                                    icon="📦"
                                    title={app.name}
                                    subtitle={app.status}
                                    actionLabel="Restart"
                                    actionColor={c.accent}
                                    loading={actionLoading === `app-${app.id}`}
                                    onPress={() => handleRestartApp(app)}
                                    c={c}
                                />
                            </React.Fragment>
                        ))}
                    </View>
                </>
            )}

            {/* Docker Containers */}
            {containers.length > 0 && (
                <>
                    <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>DOCKER CONTAINERS</Text>
                    <View style={[styles.actionsCard, { backgroundColor: c.card, borderColor: c.border }]}>
                        {containers.map((ct, i) => (
                            <React.Fragment key={ct.id}>
                                {i > 0 && <View style={[styles.divider, { backgroundColor: c.border }]} />}
                                <ActionRow
                                    icon="🐳"
                                    title={ct.name}
                                    subtitle={ct.status}
                                    actionLabel="Restart"
                                    actionColor={c.accent}
                                    loading={actionLoading === `container-${ct.id}`}
                                    onPress={() => handleRestartContainer(ct)}
                                    c={c}
                                />
                            </React.Fragment>
                        ))}
                    </View>
                </>
            )}
        </ScrollView>
    );
}

function ActionRow({
    icon,
    title,
    subtitle,
    actionLabel,
    actionColor,
    loading,
    onPress,
    c,
}: {
    icon: string;
    title: string;
    subtitle: string;
    actionLabel: string;
    actionColor: string;
    loading: boolean;
    onPress: () => void;
    c: any;
}) {
    return (
        <View style={actionStyles.row}>
            <Text style={actionStyles.icon}>{icon}</Text>
            <View style={actionStyles.info}>
                <Text style={[actionStyles.title, { color: c.text }]}>{title}</Text>
                <Text style={[actionStyles.subtitle, { color: c.textSecondary }]}>{subtitle}</Text>
            </View>
            <TouchableOpacity
                style={[actionStyles.button, { backgroundColor: `${actionColor}18`, borderColor: actionColor }]}
                onPress={onPress}
                disabled={loading}
            >
                <Text style={[actionStyles.buttonText, { color: actionColor }]}>
                    {loading ? '...' : actionLabel}
                </Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.md, paddingBottom: spacing.xxl },
    header: { paddingTop: spacing.xl, marginBottom: spacing.lg },
    title: { fontSize: fontSize.xxl, fontWeight: '700' },
    subtitle: { fontSize: fontSize.sm, marginTop: spacing.xs },
    sectionTitle: {
        fontSize: fontSize.xs,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: spacing.sm,
        marginTop: spacing.md,
    },
    actionsCard: {
        borderRadius: radius.lg,
        borderWidth: 1,
        overflow: 'hidden',
    },
    divider: { height: 1 },
});

const actionStyles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.md,
    },
    icon: { fontSize: 22, marginRight: spacing.sm },
    info: { flex: 1 },
    title: { fontSize: fontSize.md, fontWeight: '600' },
    subtitle: { fontSize: fontSize.xs, marginTop: 2 },
    button: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.sm,
        borderWidth: 1,
    },
    buttonText: { fontSize: fontSize.sm, fontWeight: '600' },
});
