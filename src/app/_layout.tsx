import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  useFonts,
} from '@expo-google-fonts/ibm-plex-sans';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import migrations from '../../drizzle/migrations';
import { appContext, appDb } from '@/db/client';
import { bluetoothReceiptPrinter } from '@/printing/BluetoothReceiptPrinter';
import { AppProvider, useApp } from '@/state/AppProvider';
import { CloudUploadProvider } from '@/state/cloudUpload';
import { StartWatchProvider } from '@/state/startWatch';
import { ToastProvider } from '@/state/toast';
import { Sidebar } from '@/ui/shell/Sidebar';
import { TopBar } from '@/ui/shell/TopBar';
import { Text } from '@/ui/Text';
import { colors, space, WIDE_LAYOUT_MIN } from '@/ui/theme';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
  });
  const migration = useMigrations(appDb, migrations);

  if (migration.error) {
    return (
      <View style={styles.center}>
        <Text variant="heading">The shop database could not be opened</Text>
        <Text tone="muted">{migration.error.message}</Text>
        <Text tone="muted">Restart the app. If this keeps happening, restore the latest backup.</Text>
      </View>
    );
  }
  // Without the font the app still works in the system font, so a font error does not block.
  if (!migration.success || (!fontsLoaded && !fontError)) {
    return <View style={styles.center} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppProvider ctx={appContext} printer={bluetoothReceiptPrinter}>
        <CloudUploadProvider>
          <ToastProvider>
            <StartWatchProvider>
              <AppShell />
            </StartWatchProvider>
          </ToastProvider>
        </CloudUploadProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

/** The sidebar beside every signed-in screen; sign-in and first-run setup stand alone. */
function AppShell() {
  const { user } = useApp();
  const path = usePathname();
  const { width } = useWindowDimensions();
  const withSidebar = user !== null && path !== '/login' && path !== '/setup';
  return (
    <View style={styles.shell}>
      {withSidebar && <Sidebar compact={width < WIDE_LAYOUT_MIN} />}
      <View style={styles.content}>
        <Stack
          screenOptions={{
            headerShown: false,
            header: ({ options, back }) => <TopBar title={options.title ?? ''} canGoBack={back !== undefined} />,
            contentStyle: { backgroundColor: colors.background },
          }}
          screenLayout={({ route, children }) => <SignedInOnly route={route.name}>{children}</SignedInOnly>}
        />
      </View>
    </View>
  );
}

/** Routes that work without a signed-in user; `(tabs)` redirects to the login itself. */
const OPEN_ROUTES = new Set(['index', 'login', 'setup', '(tabs)']);

/**
 * A page that is leaving the stack (during a sign-out or a restore) still renders once more, and
 * the signed-in pages need a user, so it renders nothing instead of failing.
 */
function SignedInOnly({ route, children }: { route: string; children: ReactElement }) {
  const { user } = useApp();
  if (user === null && !OPEN_ROUTES.has(route)) return null;
  return children;
}

const styles = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row', backgroundColor: colors.background },
  // Screen transitions slide inside this area, never over the sidebar.
  content: { flex: 1, overflow: 'hidden' },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: space.xl,
    gap: space.sm,
    backgroundColor: colors.background,
  },
});
