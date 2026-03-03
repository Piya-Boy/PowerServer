import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    Alert,
    ActivityIndicator,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/api';
import { colors, spacing, radius, fontSize } from '../theme';
import type { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
    const { login } = useAuth();
    const { theme } = useTheme();
    const c = colors[theme];

    const [serverUrl, setServerUrl] = useState('');
    const [loginId, setLoginId] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showServerConfig, setShowServerConfig] = useState(false);
    const [biometricAvailable, setBiometricAvailable] = useState(false);

    useEffect(() => {
        checkSetup();
    }, []);

    const checkSetup = async () => {
        const url = await api.getServerUrl();
        setServerUrl(url);

        // Check if we need server URL config
        const configured = await AsyncStorage.getItem('server_configured');
        if (!configured) setShowServerConfig(true);

        // Check biometric availability
        const compatible = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        setBiometricAvailable(compatible && enrolled);

        // Try biometric login if enabled
        if (compatible && enrolled) {
            const biometricEnabled = await AsyncStorage.getItem('biometric_enabled');
            if (biometricEnabled === 'true') {
                tryBiometricLogin();
            }
        }
    };

    const tryBiometricLogin = async () => {
        try {
            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: 'Unlock ServerKit',
                cancelLabel: 'Use password',
                disableDeviceFallback: false,
            });

            if (result.success) {
                const savedToken = await SecureStore.getItemAsync('access_token');
                if (savedToken) {
                    api.setToken(savedToken);
                    const data = await api.getCurrentUser();
                    // Re-trigger auth context
                    const savedRefresh = await SecureStore.getItemAsync('refresh_token');
                    if (savedRefresh) {
                        // Tokens are already in SecureStore, just reload
                        // Force a re-mount by navigating
                        return;
                    }
                }
            }
        } catch {
            // Biometric failed, show normal login
        }
    };

    const handleSaveServer = async () => {
        if (!serverUrl.trim()) {
            Alert.alert('Error', 'Server URL is required');
            return;
        }
        await api.setServerUrl(serverUrl.trim());
        await AsyncStorage.setItem('server_configured', 'true');
        setShowServerConfig(false);
    };

    const handleLogin = async () => {
        if (!loginId.trim() || !password.trim()) {
            Alert.alert('Error', 'Please enter your credentials');
            return;
        }

        setLoading(true);
        try {
            const result = await login(loginId.trim(), password);

            if (result.requires2FA && result.tempToken) {
                navigation.navigate('TwoFactor', { tempToken: result.tempToken });
            }
        } catch (err: any) {
            Alert.alert('Login Failed', err.message || 'Invalid credentials');
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[styles.container, { backgroundColor: c.background }]}
        >
            <View style={styles.content}>
                {/* Logo */}
                <View style={styles.logoContainer}>
                    <View style={[styles.logoIcon, { backgroundColor: c.accentLight }]}>
                        <Text style={[styles.logoText, { color: c.accent }]}>⚡</Text>
                    </View>
                    <Text style={[styles.title, { color: c.text }]}>ServerKit</Text>
                    <Text style={[styles.subtitle, { color: c.textSecondary }]}>Server Management</Text>
                </View>

                {/* Server URL Config */}
                {showServerConfig && (
                    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                        <Text style={[styles.cardTitle, { color: c.text }]}>Server URL</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: c.cardAlt, color: c.text, borderColor: c.border }]}
                            value={serverUrl}
                            onChangeText={setServerUrl}
                            placeholder="https://your-server.com"
                            placeholderTextColor={c.textSecondary}
                            autoCapitalize="none"
                            autoCorrect={false}
                            keyboardType="url"
                        />
                        <TouchableOpacity
                            style={[styles.button, { backgroundColor: c.accent }]}
                            onPress={handleSaveServer}
                        >
                            <Text style={styles.buttonText}>Save & Continue</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Login Form */}
                {!showServerConfig && (
                    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                        <TextInput
                            style={[styles.input, { backgroundColor: c.cardAlt, color: c.text, borderColor: c.border }]}
                            value={loginId}
                            onChangeText={setLoginId}
                            placeholder="Email or username"
                            placeholderTextColor={c.textSecondary}
                            autoCapitalize="none"
                            autoCorrect={false}
                            keyboardType="email-address"
                        />
                        <TextInput
                            style={[styles.input, { backgroundColor: c.cardAlt, color: c.text, borderColor: c.border }]}
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Password"
                            placeholderTextColor={c.textSecondary}
                            secureTextEntry
                            autoCapitalize="none"
                        />

                        <TouchableOpacity
                            style={[styles.button, { backgroundColor: c.accent }]}
                            onPress={handleLogin}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" size="small" />
                            ) : (
                                <Text style={styles.buttonText}>Sign In</Text>
                            )}
                        </TouchableOpacity>

                        {biometricAvailable && (
                            <TouchableOpacity
                                style={[styles.biometricButton, { borderColor: c.border }]}
                                onPress={tryBiometricLogin}
                            >
                                <Text style={[styles.biometricText, { color: c.accent }]}>
                                    Use Biometrics
                                </Text>
                            </TouchableOpacity>
                        )}

                        <TouchableOpacity
                            onPress={() => setShowServerConfig(true)}
                            style={styles.serverLink}
                        >
                            <Text style={[styles.serverLinkText, { color: c.textSecondary }]}>
                                Change server
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
    },
    logoContainer: {
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    logoIcon: {
        width: 72,
        height: 72,
        borderRadius: radius.xl,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    logoText: {
        fontSize: 32,
    },
    title: {
        fontSize: fontSize.hero,
        fontWeight: '700',
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: fontSize.md,
        marginTop: spacing.xs,
    },
    card: {
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
    },
    cardTitle: {
        fontSize: fontSize.lg,
        fontWeight: '600',
        marginBottom: spacing.md,
    },
    input: {
        height: 48,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        fontSize: fontSize.md,
        marginBottom: spacing.sm,
        borderWidth: 1,
    },
    button: {
        height: 48,
        borderRadius: radius.md,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: spacing.sm,
    },
    buttonText: {
        color: '#fff',
        fontSize: fontSize.md,
        fontWeight: '600',
    },
    biometricButton: {
        height: 48,
        borderRadius: radius.md,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: spacing.sm,
        borderWidth: 1,
    },
    biometricText: {
        fontSize: fontSize.md,
        fontWeight: '600',
    },
    serverLink: {
        alignItems: 'center',
        marginTop: spacing.md,
    },
    serverLinkText: {
        fontSize: fontSize.sm,
    },
});
