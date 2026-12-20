import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { ScreenHeader } from '@/components/ScreenHeader'
import { TVButton } from '@/components/TVButton'
import { useSession } from '@/context/SessionContext'
import { colors, fontSize, layout, radii, spacing } from '@/theme'

export default function ProfilesScreen() {
  const { session, server, switchServer, signOut } = useSession()
  const isDemo = session?.mode === 'demo'

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ScreenHeader eyebrow="Settings" title="Profiles & Admin" />

      <Panel title="Connection">
        <Field label="Mode" value={isDemo ? 'Demo Mode (built-in library)' : 'Your media server'} />
        {server ? (
          <>
            <Field label="Server" value={`${server.name}${server.owned ? '' : ' (shared)'}`} />
            <Field label="Route" value={server.isLocal ? 'Local network (LAN)' : 'Remote'} />
            <Field label="Address" value={server.uri} />
          </>
        ) : null}
        <View style={styles.actions}>
          {!isDemo ? (
            <TVButton label="Switch Server" icon="swap-horizontal" onPress={() => void switchServer()} hasTVPreferredFocus />
          ) : null}
          <TVButton
            label={isDemo ? 'Exit Demo Mode' : 'Sign Out'}
            icon="log-out-outline"
            onPress={() => void signOut()}
            hasTVPreferredFocus={isDemo}
          />
        </View>
      </Panel>

      <Panel title="Profiles">
        <Text style={styles.note}>
          Household profiles with separate Continue Watching history are coming soon. Everyone currently shares one
          profile.
        </Text>
      </Panel>

      <Text style={styles.disclaimer}>
        Paizlee Stream is an independent Bring-Your-Own-Server media player and is not affiliated with or endorsed by
        Plex Inc.
      </Text>
    </ScrollView>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{title}</Text>
      {children}
    </View>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  content: {
    paddingBottom: spacing.xxxl,
  },
  panel: {
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.lg,
    padding: spacing.xl,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    gap: spacing.sm,
  },
  panelTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  field: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  fieldLabel: {
    width: 90,
    color: colors.textDim,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  fieldValue: {
    flex: 1,
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  actions: {
    marginTop: spacing.md,
    flexDirection: 'row',
    gap: spacing.lg,
  },
  note: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  disclaimer: {
    marginTop: spacing.xl,
    marginHorizontal: layout.screenPadding,
    color: colors.textDim,
    fontSize: fontSize.xs,
  },
})
