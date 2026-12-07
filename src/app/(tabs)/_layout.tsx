import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';

import { isManager } from '@/domain/permissions';
import { useApp } from '@/state/AppProvider';
import { TopBar } from '@/ui/shell/TopBar';
import { colors } from '@/ui/theme';

/** The main screens. The sidebar beside them (in the root layout) is the way between them. */
export default function TabsLayout() {
  const { user } = useApp();
  if (!user) return <Redirect href="/login" />;
  return (
    <Tabs
      tabBar={() => null}
      screenOptions={{
        header: ({ options }) => <TopBar title={options.title ?? ''} canGoBack={false} />,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="today" options={{ title: 'Today' }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
      <Tabs.Screen name="machines" options={{ title: 'Machines' }} />
      <Tabs.Screen name="customers" options={{ title: 'Customers' }} />
      <Tabs.Screen name="stock" options={{ title: 'Stock' }} />
      <Tabs.Screen name="manage" options={{ title: isManager(user.role) ? 'Manage' : 'Settings' }} />
    </Tabs>
  );
}
