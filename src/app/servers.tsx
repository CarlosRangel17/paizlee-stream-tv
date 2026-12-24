import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FocusableCard } from '@/components/FocusableCard'
import { TVButton } from '@/components/TVButton'
import { isAbortError } from '@/config/plex'
import { useSession } from '@/context/SessionContext'
import { discoverServers, selectBestConnection } from '@/services/plexAuth'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'
import type { PlexResource } from '@/types/plex'

type ServersState =
  | { status: 'discovering' }
  | { status: 'list'; servers: PlexResource[]; notice?: string }
  | { status: 'connecting'; servers: PlexResource[]; target: PlexResource }
  | { status: 'error'; message: string }

export default function ServersScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { userToken, selectServer, signOut } = useSession()
  const [state, setState] = useState<ServersState>({ status: 'discovering' })
  const [attempt, setAttempt] = useState(0)
  const connectController = useRef<AbortController | null>(null)

  const connect = useCallback(
    async (target: PlexResource, servers: PlexResource[]) => {
      if (!userToken) return
      connectController.current?.abort()
      const controller = new AbortController()
      connectController.current = controller
      setState({ status: 'connecting', servers, target })
      const server = await selectBestConnection(target, userToken, controller.signal)
      if (controller.signal.aborted) return
      if (server) {
        await selectServer(server)
      } else {
        setState({
          status: 'list',
          servers,
          notice: `Couldn't reach ${target.name} on your local network or remotely. Make sure it's running, then try again.`,
        })
      }
    },
    [userToken, selectServer],
  )

  useEffect(() => {
    if (!userToken) return
    const controller = new AbortController()
    discoverServers(userToken, controller.signal)
      .then((servers) => {
        if (controller.signal.aborted) return
        if (servers.length === 1) void connect(servers[0], servers)
        else setState({ status: 'list', servers })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        setState({ status: 'error', message: err instanceof Error ? err.message : 'Could not load your servers.' })
      })
    return () => {
      controller.abort()
      connectController.current?.abort()
    }
  }, [userToken, attempt, connect])

  const retry = () => {
    setState({ status: 'discovering' })
    setAttempt((n) => n + 1)
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.eyebrow}>CHOOSE A SERVER</Text>
      <Text style={styles.title}>Where is your library?</Text>
      <Text style={styles.subtitle}>
        Paizlee Stream prefers a direct connection on your home network and falls back to a secure remote connection.
      </Text>

      {state.status === 'discovering' ? (
        <Status icon={<ActivityIndicator color={colors.accent} />} text="Finding servers on your account…" />
      ) : state.status === 'error' ? (
        <Status icon={<Ionicons name="alert-circle" size={22} color={colors.danger} />} text={state.message} />
      ) : (
        <>
          {state.status === 'connecting' ? (
            <Status
              icon={<ActivityIndicator color={colors.accent} />}
              text={`Connecting to ${state.target.name} — testing local network first…`}
            />
          ) : state.notice ? (
            <Status icon={<Ionicons name="warning" size={22} color={colors.accent} />} text={state.notice} />
          ) : null}

          {state.servers.length === 0 ? (
            <Status
              icon={<Ionicons name="server-outline" size={22} color={colors.textMuted} />}
              text="No media servers were found on this account."
            />
          ) : (
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {state.servers.map((server, i) => (
                <ServerRow
                  key={server.clientIdentifier}
                  server={server}
                  busy={state.status === 'connecting' && state.target.clientIdentifier === server.clientIdentifier}
                  disabled={state.status === 'connecting'}
                  hasTVPreferredFocus={i === 0}
                  onPress={() => void connect(server, state.servers)}
                />
              ))}
            </ScrollView>
          )}
        </>
      )}

      <View style={styles.actions}>
        {state.status !== 'discovering' && state.status !== 'connecting' ? (
          <TVButton
            label="Refresh"
            icon="refresh"
            onPress={retry}
            hasTVPreferredFocus={state.status === 'error' || state.servers.length === 0}
          />
        ) : null}
        <TVButton label="Sign out" icon="log-out-outline" onPress={() => void signOut()} />
      </View>
    </View>
  )
}

function ServerRow({
  server,
  busy,
  disabled,
  hasTVPreferredFocus,
  onPress,
}: {
  server: PlexResource
  busy: boolean
  disabled: boolean
  hasTVPreferredFocus: boolean
  onPress: () => void
}) {
  const styles = useStyles()
  const colors = useColors()
  const hasLocal = server.connections.some((c) => c.local && !c.relay)
  const hasRemote = server.connections.some((c) => !c.local && !c.relay)
  const routes = [hasLocal && 'LAN', hasRemote && 'Remote', server.connections.some((c) => c.relay) && 'Relay']
    .filter(Boolean)
    .join(' · ')

  return (
    <FocusableCard onPress={onPress} disabled={disabled} hasTVPreferredFocus={hasTVPreferredFocus} contentStyle={styles.row}>
      <Ionicons name="server" size={28} color={colors.accent} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{server.name}</Text>
        <Text style={styles.rowMeta}>
          {server.owned ? 'Owned' : 'Shared with you'}
          {server.presence === false ? ' · Offline' : ''}
          {routes ? ` · ${routes}` : ''}
        </Text>
      </View>
      {busy ? <ActivityIndicator color={colors.accent} /> : <Ionicons name="chevron-forward" size={22} color={colors.textMuted} />}
    </FocusableCard>
  )
}

function Status({ icon, text }: { icon: ReactNode; text: string }) {
  const styles = useStyles()
  return (
    <View style={styles.status}>
      {icon}
      <Text style={styles.statusText}>{text}</Text>
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
      paddingHorizontal: 120,
      paddingVertical: spacing.xxxl,
    },
    eyebrow: {
      color: colors.accent,
      fontSize: fontSize.xs,
      fontWeight: '700',
      letterSpacing: 2,
    },
    title: {
      marginTop: spacing.sm,
      color: colors.text,
      fontSize: fontSize.xxl,
      fontWeight: '800',
    },
    subtitle: {
      marginTop: spacing.sm,
      color: colors.textMuted,
      fontSize: fontSize.md,
      maxWidth: 620,
    },
    status: {
      marginTop: spacing.xl,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.lg,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    statusText: {
      flex: 1,
      color: colors.textMuted,
      fontSize: fontSize.md,
    },
    list: {
      marginTop: spacing.lg,
      flexGrow: 0,
    },
    listContent: {
      gap: spacing.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.lg,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.lg,
      borderRadius: radii.md,
    },
    rowText: {
      flex: 1,
    },
    rowTitle: {
      color: colors.text,
      fontSize: fontSize.lg,
      fontWeight: '700',
    },
    rowMeta: {
      marginTop: 2,
      color: colors.textMuted,
      fontSize: fontSize.sm,
    },
    actions: {
      marginTop: spacing.xl,
      flexDirection: 'row',
      gap: spacing.lg,
    },
  }),
)
