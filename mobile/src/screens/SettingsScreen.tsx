import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    StyleSheet,
    Switch,
    Alert,
    TextInput,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/api';
import { colors, spacing, radius, fontSize } from '../theme';

export default function SettingsScreen() {
    const { user, logout } = useAuth();
    const { theme, setTheme, preference } = useTheme();
    const c = colors[theme];

    const [serverUrl, setServerUrl] = useState('');
    const [biometricEnabled, setBiometricEnabled] = useState(false);
    const [biometricAvailable, setBiometricAvailable] = useState(false);
    const [editingUrl, setEditingUrl] = useState(false);
    const [urlInput, setUrlInput] = useState('');

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        const url = await api.getServerUrl();
        setServerUrl(url);
        setUrlInput(url);

        const bioEnabled = await AsyncStorage.getItem('biometric_enabled');
        setBiometricEnabled(bioEnabled === 'true');

        const compatible = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        setBiometricAvailable(compatible && enrolled);
    };

    const handleToggleBiometric = async (value: boolean) => {
        if (value) {
            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: 'Confirm biometric setup',
                cancelLabel: 'Cancel',
            });
            if (!result.success) return;
        }
        await AsyncStorage.setItem('biometric_enabled', value ? 'true' : 'false');
        setBiometricEnabled(value);
    };

    const handleSaveUrl = async () => {
        if (!urlInput.trim()) return;
        await api.setServerUrl(urlInput.trim());
        setServerUrl(urlInput.trim());
        setEditingUrl(false);
        Alert.alert('Saved', 'Server URL updated. Please log in again.');
        await logout();
    };

    const handleLogout = () => {
        Alert.alert('Log Out', 'Are you sure you want to log out?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Log Out',
                style: 'destructive',
                onPress: logout,
            },
        ]);
    };

    return (
        <ScrollView
            style={[styles.container, { backgroundColor: c.background }]}
            contentContainerStyle={styles.content}
        >
            <View style={styles.header}>
                <Text style={[styles.title, { color: c.text }]}>Settings</Text>
            </View>

            {/* User Info */}
            <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                <View style={[styles.avatar, { backgroundColor: c.accentLight }]}>
                    <Text style={[styles.avatarText, { color: c.accent }]}>
                        {user?.username?.charAt(0).toUpperCase() || 'U'}
                    </Text>
                </View>
                <Text style={[styles.username, { color: c.text }]}>{user?.username}</Text>
                <Text style={[styles.email, { color: c.textSecondary }]}>{user?.email}</Text>
                <View style={[styles.roleBadge, { backgroundColor: c.accentLight }]}>
                    <Text style={[styles.roleText, { color: c.accent }]}>{user?.role}</Text>
                </View>
            </View>

            {/* Server */}
            <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>SERVER</Text>
            <View style={[styles.settingsCard, { backgroundColor: c.card, borderColor: c.border }]}>
                {editingUrl ? (
                    <View style={styles.urlEditRow}>
                        <TextInput
                            style={[styles.urlInput, { backgroundColor: c.cardAlt, color: c.text, borderColor: c.border }]}
                            value={urlInput}
                            onChangeText={setUrlInput}
                            autoCapitalize="none"
                            autoCorrect={false}
                            keyboardType="url"
                        />
                        <TouchableOpacity
                            style={[styles.urlSaveBtn, { backgroundColor: c.accent }]}
                            onPress={handleSaveUrl}
                        >
                            <Text style={{ color: '#fff', fontWeight: '600', fontSize: fontSize.sm }}>Save</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <SettingRow
                        label="Server URL"
                        value={serverUrl.replace('/api/v1', '')}
                        onPress={() => setEditingUrl(true)}
                        c={c}
                    />
                )}
            </View>

            {/* Security */}
            <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>SECURITY</Text>
            <View style={[styles.settingsCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <View style={styles.switchRow}>
                    <View>
                        <Text style={[styles.rowLabel, { color: c.text }]}>Biometric Login</Text>
                        <Text style={[styles.rowSubtitle, { color: c.textSecondary }]}>
                            {biometricAvailable ? 'Use Face ID / Fingerprint' : 'Not available'}
                        </Text>
                    </View>
                    <Switch
                        value={biometricEnabled}
                        onValueChange={handleToggleBiometric}
                        disabled={!biometricAvailable}
                        trackColor={{ false: c.border, true: c.accent }}
                    />
                </View>
                <View style={[styles.divider, { backgroundColor: c.border }]} />
                <SettingRow
                    label="2FA"
                    value={user?.totp_enabled ? 'Enabled' : 'Disabled'}
                    c={c}
                />
            </View>

            {/* Appearance */}
            <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>APPEARANCE</Text>
            <View style={[styles.settingsCard, { backgroundColor: c.card, borderColor: c.border }]}>
                {(['system', 'dark', 'light'] as const).map((t, i) => (
                    <React.Fragment key={t}>
                        {i > 0 && <View style={[styles.divider, { backgroundColor: c.border }]} />}
                        <TouchableOpacity
                            style={styles.themeRow}
                            onPress={() => setTheme(t)}
                        >
                            <Text style={[styles.rowLabel, { color: c.text }]}>
                                {t === 'system' ? 'System' : t === 'dark' ? 'Dark' : 'Light'}
                            </Text>
                            {preference === t && (
                                <Text style={{ color: c.accent, fontSize: fontSize.md }}>✓</Text>
                            )}
                        </TouchableOpacity>
                    </React.Fragment>
                ))}
            </View>

            {/* About */}
            <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>ABOUT</Text>
            <View style={[styles.settingsCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <SettingRow label="App Version" value="1.0.0" c={c} />
                <View style={[styles.divider, { backgroundColor: c.border }]} />
                <SettingRow
                    label="Expo SDK"
                    value={Constants.expoConfig?.sdkVersion || 'N/A'}
                    c={c}
                />
            </View>

            {/* Logout */}
            <TouchableOpacity
                style={[styles.logoutButton, { borderColor: c.danger }]}
                onPress={handleLogout}
            >
                <Text style={[styles.logoutText, { color: c.danger }]}>Log Out</Text>
            </TouchableOpacity>
        </ScrollView>
    );
}

function SettingRow({
    label,
    value,
    onPress,
    c,
}: {
    label: string;
    value: string;
    onPress?: () => void;
    c: any;
}) {
    const Wrapper = onPress ? TouchableOpacity : View;
    return (
        <Wrapper style={rowStyles.container} onPress={onPress}>
            <Text style={[rowStyles.label, { color: c.text }]}>{label}</Text>
            <Text style={[rowStyles.value, { color: c.textSecondary }]}>{value}</Text>
        </Wrapper>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.md, paddingBottom: spacing.xxl },
    header: { paddingTop: spacing.xl, marginBottom: spacing.lg },
    title: { fontSize: fontSize.xxl, fontWeight: '700' },
    card: {
        borderRadius: radius.lg,
        borderWidth: 1,
        padding: spacing.lg,
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    avatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    avatarText: { fontSize: fontSize.xl, fontWeight: '700' },
    username: { fontSize: fontSize.lg, fontWeight: '700' },
    email: { fontSize: fontSize.sm, marginTop: 2 },
    roleBadge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: radius.sm,
        marginTop: spacing.sm,
    },
    roleText: { fontSize: fontSize.xs, fontWeight: '600', textTransform: 'uppercase' },
    sectionTitle: {
        fontSize: fontSize.xs,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: spacing.sm,
        marginTop: spacing.md,
    },
    settingsCard: {
        borderRadius: radius.lg,
        borderWidth: 1,
        overflow: 'hidden',
    },
    switchRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing.md,
    },
    rowLabel: { fontSize: fontSize.md, fontWeight: '500' },
    rowSubtitle: { fontSize: fontSize.xs, marginTop: 2 },
    divider: { height: 1 },
    themeRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing.md,
    },
    urlEditRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.sm,
        gap: spacing.sm,
    },
    urlInput: {
        flex: 1,
        height: 40,
        borderRadius: radius.sm,
        paddingHorizontal: spacing.sm,
        borderWidth: 1,
        fontSize: fontSize.sm,
    },
    urlSaveBtn: {
        height: 40,
        paddingHorizontal: spacing.md,
        borderRadius: radius.sm,
        justifyContent: 'center',
    },
    logoutButton: {
        marginTop: spacing.xl,
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        alignItems: 'center',
    },
    logoutText: { fontSize: fontSize.md, fontWeight: '600' },
});

const rowStyles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing.md,
    },
    label: { fontSize: fontSize.md, fontWeight: '500' },
    value: { fontSize: fontSize.md },
});
