import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { api } from './api';

// Configure notification behavior
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

/**
 * Register for push notifications and store the token with the backend.
 */
export async function registerForPushNotifications(): Promise<string | null> {
    // Must be a physical device
    if (!Device.isDevice) {
        console.log('Push notifications require a physical device');
        return null;
    }

    // Check/request permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        console.log('Push notification permission not granted');
        return null;
    }

    // Get the Expo push token
    try {
        const projectId = Constants.expoConfig?.extra?.eas?.projectId;
        const tokenData = await Notifications.getExpoPushTokenAsync({
            projectId: projectId,
        });
        const token = tokenData.data;

        // Register with backend
        const deviceName = Device.deviceName || `${Device.brand} ${Device.modelName}`;
        const platform = Platform.OS;
        await api.registerPushToken(token, deviceName, platform);

        return token;
    } catch (error) {
        console.error('Failed to get push token:', error);
        return null;
    }
}

/**
 * Unregister push token from the backend.
 */
export async function unregisterPushNotifications(token: string): Promise<void> {
    try {
        await api.unregisterPushToken(token);
    } catch (error) {
        console.error('Failed to unregister push token:', error);
    }
}

/**
 * Set up notification listeners.
 * Returns a cleanup function.
 */
export function setupNotificationListeners(
    onNotificationReceived?: (notification: Notifications.Notification) => void,
    onNotificationResponse?: (response: Notifications.NotificationResponse) => void,
): () => void {
    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
        onNotificationReceived?.(notification);
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
        onNotificationResponse?.(response);
    });

    return () => {
        receivedSub.remove();
        responseSub.remove();
    };
}

// Android notification channel
if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('serverkit-alerts', {
        name: 'ServerKit Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#6366f1',
    });
}
