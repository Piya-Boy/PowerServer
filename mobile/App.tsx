import React, { useState, useEffect, useCallback } from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme, ActivityIndicator, View } from 'react-native';

import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';

import LoginScreen from './src/screens/LoginScreen';
import TwoFactorScreen from './src/screens/TwoFactorScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import ActionsScreen from './src/screens/ActionsScreen';
import SettingsScreen from './src/screens/SettingsScreen';

import { colors } from './src/theme';

export type RootStackParamList = {
  Login: undefined;
  TwoFactor: { tempToken: string };
  Main: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Actions: undefined;
  Settings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function MainTabs() {
  const { theme } = useTheme();
  const c = colors[theme];

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: c.card,
          borderTopColor: c.border,
          borderTopWidth: 1,
          paddingBottom: 4,
          height: 56,
        },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <TabIcon name="dashboard" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Actions"
        component={ActionsScreen}
        options={{
          tabBarLabel: 'Actions',
          tabBarIcon: ({ color, size }) => (
            <TabIcon name="actions" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <TabIcon name="settings" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

// Simple SVG-like tab icons using Text characters
function TabIcon({ name, color, size }: { name: string; color: string; size: number }) {
  const icons: Record<string, string> = {
    dashboard: '⬛',
    actions: '⚡',
    settings: '⚙️',
  };
  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ width: size * 0.8, height: size * 0.8, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size={0} color="transparent" />
        <View style={{ position: 'absolute' }}>
          <React.Fragment>
            {name === 'dashboard' && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: size * 0.7, gap: 1 }}>
                {[0, 1, 2, 3].map(i => (
                  <View key={i} style={{ width: size * 0.3, height: size * 0.3, backgroundColor: color, borderRadius: 2 }} />
                ))}
              </View>
            )}
            {name === 'actions' && (
              <View style={{ width: 0, height: 0, borderLeftWidth: size * 0.25, borderRightWidth: size * 0.25, borderBottomWidth: size * 0.5, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color, transform: [{ rotate: '15deg' }] }} />
            )}
            {name === 'settings' && (
              <View style={{ width: size * 0.5, height: size * 0.5, borderRadius: size, borderWidth: 2, borderColor: color }} />
            )}
          </React.Fragment>
        </View>
      </View>
    </View>
  );
}

function AppNavigator() {
  const { isAuthenticated, loading } = useAuth();
  const { theme } = useTheme();
  const c = colors[theme];

  const navTheme = {
    ...(theme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: c.background,
      card: c.card,
      text: c.text,
      border: c.border,
      primary: c.accent,
    },
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.background }}>
        <ActivityIndicator size="large" color={c.accent} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <Stack.Screen name="Main" component={MainTabs} />
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="TwoFactor" component={TwoFactorScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}
