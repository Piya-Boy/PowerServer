import React, { useState, useRef } from 'react';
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
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { colors, spacing, radius, fontSize } from '../theme';
import type { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'TwoFactor'>;

export default function TwoFactorScreen({ route, navigation }: Props) {
    const { tempToken } = route.params;
    const { verify2FA } = useAuth();
    const { theme } = useTheme();
    const c = colors[theme];

    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const inputRef = useRef<TextInput>(null);

    const handleVerify = async () => {
        if (code.length < 6) {
            Alert.alert('Error', 'Please enter a 6-digit code');
            return;
        }

        setLoading(true);
        try {
            await verify2FA(tempToken, code);
        } catch (err: any) {
            Alert.alert('Verification Failed', err.message || 'Invalid code');
            setCode('');
            inputRef.current?.focus();
        } finally {
            setLoading(false);
        }
    };

    const handleCodeChange = (text: string) => {
        const cleaned = text.replace(/[^0-9]/g, '').slice(0, 6);
        setCode(cleaned);
        // Auto-submit on 6 digits
        if (cleaned.length === 6) {
            setTimeout(() => handleVerify(), 100);
        }
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[styles.container, { backgroundColor: c.background }]}
        >
            <View style={styles.content}>
                <View style={styles.header}>
                    <View style={[styles.iconWrap, { backgroundColor: c.accentLight }]}>
                        <Text style={{ fontSize: 28 }}>🔐</Text>
                    </View>
                    <Text style={[styles.title, { color: c.text }]}>Two-Factor Auth</Text>
                    <Text style={[styles.subtitle, { color: c.textSecondary }]}>
                        Enter the 6-digit code from your authenticator app
                    </Text>
                </View>

                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                    {/* Code display */}
                    <View style={styles.codeDisplay}>
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                            <View
                                key={i}
                                style={[
                                    styles.codeBox,
                                    {
                                        backgroundColor: c.cardAlt,
                                        borderColor: code.length === i ? c.accent : c.border,
                                        borderWidth: code.length === i ? 2 : 1,
                                    },
                                ]}
                            >
                                <Text style={[styles.codeChar, { color: c.text }]}>
                                    {code[i] || ''}
                                </Text>
                            </View>
                        ))}
                    </View>

                    {/* Hidden input */}
                    <TextInput
                        ref={inputRef}
                        style={styles.hiddenInput}
                        value={code}
                        onChangeText={handleCodeChange}
                        keyboardType="number-pad"
                        maxLength={6}
                        autoFocus
                    />

                    <TouchableOpacity
                        style={[styles.button, { backgroundColor: c.accent, opacity: code.length < 6 ? 0.5 : 1 }]}
                        onPress={handleVerify}
                        disabled={loading || code.length < 6}
                    >
                        {loading ? (
                            <ActivityIndicator color="#fff" size="small" />
                        ) : (
                            <Text style={styles.buttonText}>Verify</Text>
                        )}
                    </TouchableOpacity>
                </View>

                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backLink}>
                    <Text style={[styles.backText, { color: c.textSecondary }]}>← Back to login</Text>
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
    },
    header: {
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    iconWrap: {
        width: 64,
        height: 64,
        borderRadius: radius.xl,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    title: {
        fontSize: fontSize.xl,
        fontWeight: '700',
    },
    subtitle: {
        fontSize: fontSize.md,
        textAlign: 'center',
        marginTop: spacing.sm,
        paddingHorizontal: spacing.md,
    },
    card: {
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
    },
    codeDisplay: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
        marginBottom: spacing.lg,
    },
    codeBox: {
        width: 44,
        height: 56,
        borderRadius: radius.md,
        justifyContent: 'center',
        alignItems: 'center',
    },
    codeChar: {
        fontSize: fontSize.xl,
        fontWeight: '700',
        fontVariant: ['tabular-nums'],
    },
    hiddenInput: {
        position: 'absolute',
        opacity: 0,
        width: 1,
        height: 1,
    },
    button: {
        height: 48,
        borderRadius: radius.md,
        justifyContent: 'center',
        alignItems: 'center',
    },
    buttonText: {
        color: '#fff',
        fontSize: fontSize.md,
        fontWeight: '600',
    },
    backLink: {
        alignItems: 'center',
        marginTop: spacing.lg,
    },
    backText: {
        fontSize: fontSize.sm,
    },
});
