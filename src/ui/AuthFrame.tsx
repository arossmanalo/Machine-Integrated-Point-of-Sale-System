import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from './Text';
import { cardShadow, colors, radius, space, WIDE_LAYOUT_MIN } from './theme';

/** First-run setup and login: the shop's blue panel beside a narrow form. */
export function AuthFrame({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_LAYOUT_MIN;
  return (
    <View style={styles.page}>
      {wide && (
        <SafeAreaView style={styles.brandPanel} edges={['top', 'bottom', 'left']}>
          <View style={styles.brandMark}>
            <MaterialCommunityIcons name="washing-machine" size={40} color={colors.sidebar} />
          </View>
          <Text variant="title" style={styles.onBlue}>
            AR Laundry
          </Text>
          <Text style={styles.mutedOnBlue}>Counter app for orders, payments and the machines.</Text>
        </SafeAreaView>
      )}
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={styles.safe} behavior="height">
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.column}>
              {!wide && (
                <Text variant="caption" tone="muted" style={styles.brand}>
                  AR LAUNDRY · COUNTER
                </Text>
              )}
              <Text variant="title">{title}</Text>
              <Text tone="muted">{intro}</Text>
              <View style={styles.form}>{children}</View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row', backgroundColor: colors.background },
  brandPanel: {
    width: '38%',
    maxWidth: 480,
    backgroundColor: colors.sidebar,
    justifyContent: 'center',
    gap: space.md,
    paddingHorizontal: space.xxl,
  },
  brandMark: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    backgroundColor: colors.sidebarText,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  onBlue: { color: colors.sidebarText },
  mutedOnBlue: { color: colors.sidebarMuted, maxWidth: 320 },
  safe: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
  column: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: space.sm },
  brand: { letterSpacing: 1.2 },
  form: {
    marginTop: space.lg,
    gap: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space.xl,
    ...cardShadow,
  },
});
