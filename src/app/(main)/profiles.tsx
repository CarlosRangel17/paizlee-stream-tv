import { useRef, useState, type ReactNode } from 'react'
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { BrandLogo } from '@/components/BrandLogo'
import { FocusableCard } from '@/components/FocusableCard'
import { ScreenHeader } from '@/components/ScreenHeader'
import { TVButton } from '@/components/TVButton'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import { useSession } from '@/context/SessionContext'
import { PROFILE_COLORS } from '@/services/profiles'
import { THEME_LIST, fontSize, layout, radii, spacing, themedStyles, useColors, useThemeControls } from '@/theme'

export default function ProfilesScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { session, server, profiles, activeProfile, setActiveProfile, addProfile, switchServer, signOut } = useSession()
  const isDemo = session?.mode === 'demo'
  const [adding, setAdding] = useState(false)

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <ScreenHeader eyebrow="Who's watching?" title="Profiles & Admin" />
        <BrandLogo variant="lockup" size={104} style={styles.headerLogo} />
      </View>

      <TVFocusGuide autoFocus style={styles.profileRow}>
        {profiles.map((profile, index) => {
          const active = profile.id === activeProfile.id
          return (
            <FocusableCard
              key={profile.id}
              onPress={() => void setActiveProfile(profile.id)}
              hasTVPreferredFocus={index === 0}
              accessibilityLabel={profile.name}
              radius={radii.lg}
              style={styles.profileCard}
              contentStyle={styles.profileSurface}
            >
              {({ focused }) => (
                <View style={styles.profileInner}>
                  <View style={[styles.avatar, { backgroundColor: profile.color }, active && styles.avatarActive]}>
                    <Text style={styles.avatarLetter}>{profile.name.charAt(0).toUpperCase()}</Text>
                    {active ? (
                      <View style={styles.check}>
                        <Ionicons name="checkmark" size={16} color={colors.canvas} />
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.profileName, (active || focused) && styles.profileNameActive]}>{profile.name}</Text>
                </View>
              )}
            </FocusableCard>
          )
        })}

        <FocusableCard
          onPress={() => setAdding(true)}
          accessibilityLabel="Add Profile"
          radius={radii.lg}
          style={styles.profileCard}
          contentStyle={styles.profileSurface}
        >
          <View style={styles.profileInner}>
            <View style={styles.addAvatar}>
              <Ionicons name="add" size={42} color={colors.accent} />
            </View>
            <Text style={styles.profileName}>Add Profile</Text>
          </View>
        </FocusableCard>
      </TVFocusGuide>

      <Panel title="Theme">
        <ThemeSwitcher />
      </Panel>

      <Panel title="Admin">
        <Field label="Mode" value={isDemo ? 'Demo Mode (built-in library)' : 'Your media server'} />
        {server ? (
          <>
            <Field label="Server" value={`${server.name}${server.owned ? '' : ' (shared)'}`} />
            <Field label="Route" value={server.isLocal ? 'Local network (LAN)' : 'Remote'} />
            <Field label="Address" value={server.uri} />
          </>
        ) : null}
        <Field label="Profile" value={activeProfile.name} />
        <View style={styles.actions}>
          {!isDemo ? <TVButton label="Switch Server" icon="swap-horizontal" onPress={() => void switchServer()} /> : null}
          <TVButton
            label={isDemo ? 'Exit Demo Mode' : 'Sign Out'}
            icon="log-out-outline"
            onPress={() => void signOut()}
          />
        </View>
      </Panel>

      <Text style={styles.disclaimer}>
        Paizlee Stream is an independent Bring-Your-Own-Server media player and is not affiliated with or endorsed by
        Plex Inc.
      </Text>

      <AddProfileModal
        visible={adding}
        onCancel={() => setAdding(false)}
        onCreate={async (name, color) => {
          await addProfile(name, color)
          setAdding(false)
        }}
      />
    </ScrollView>
  )
}

function AddProfileModal({
  visible,
  onCancel,
  onCreate,
}: {
  visible: boolean
  onCancel: () => void
  onCreate: (name: string, color: string) => Promise<void>
}) {
  const styles = useStyles()
  const colors = useColors()
  const inputRef = useRef<TextInput>(null)
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(PROFILE_COLORS[0])
  const [editing, setEditing] = useState(false)

  const startEditing = () => {
    setEditing(true)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const close = () => {
    setName('')
    setColor(PROFILE_COLORS[0])
    setEditing(false)
    onCancel()
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.modalScrim}>
        <TVFocusGuide autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={styles.modalCard}>
          <Text style={styles.modalTitle}>Add Profile</Text>
          <FocusableCard
            onPress={startEditing}
            hasTVPreferredFocus
            accessibilityLabel="Profile name"
            radius={radii.md}
            contentStyle={styles.nameSurface}
          >
            <TextInput
              ref={inputRef}
              value={name}
              onChangeText={setName}
              onSubmitEditing={() => setEditing(false)}
              onBlur={() => setEditing(false)}
              placeholder="Profile name"
              placeholderTextColor={colors.textDim}
              editable={editing}
              focusable={editing}
              maxLength={24}
              underlineColorAndroid="transparent"
              style={styles.nameInput}
            />
          </FocusableCard>

          <Text style={styles.colorLabel}>Avatar color</Text>
          <View style={styles.colorRow}>
            {PROFILE_COLORS.map((swatch) => (
              <FocusableCard
                key={swatch}
                onPress={() => setColor(swatch)}
                accessibilityLabel={`Color ${swatch}`}
                radius={radii.pill}
                contentStyle={[styles.swatch, { backgroundColor: swatch }, color === swatch && styles.swatchSelected]}
              >
                <View style={styles.swatchInner} />
              </FocusableCard>
            ))}
          </View>

          <View style={styles.modalActions}>
            <TVButton
              label="Create"
              icon="checkmark"
              variant="primary"
              onPress={() => {
                void onCreate(name, color)
                setName('')
                setColor(PROFILE_COLORS[0])
              }}
            />
            <TVButton label="Cancel" icon="close" onPress={close} />
          </View>
        </TVFocusGuide>
      </View>
    </Modal>
  )
}

function ThemeSwitcher() {
  const styles = useStyles()
  const colors = useColors()
  const { theme: activeTheme, setTheme } = useThemeControls()

  return (
    <TVFocusGuide autoFocus style={styles.themeRow}>
      {THEME_LIST.map((theme) => {
        const selected = theme.id === activeTheme.id
        return (
          <FocusableCard
            key={theme.id}
            onPress={() => setTheme(theme.id)}
            accessibilityLabel={`${theme.name} theme${selected ? ', selected' : ''}`}
            radius={radii.md}
            style={styles.themeCard}
            contentStyle={[styles.themeSurface, selected && styles.themeSelected]}
          >
            <View style={styles.swatchRow}>
              {[theme.colors.canvas, theme.colors.surface, theme.colors.accent, theme.colors.secondary].map((color) => (
                <View key={color} style={[styles.themeSwatch, { backgroundColor: color }]} />
              ))}
              {selected ? <Ionicons name="checkmark-circle" size={20} color={colors.accent} style={styles.themeCheck} /> : null}
            </View>
            <Text style={styles.themeName}>{theme.name}</Text>
            <Text style={styles.themeDescription}>{theme.description}</Text>
          </FocusableCard>
        )
      })}
    </TVFocusGuide>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{title}</Text>
      {children}
    </View>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  const styles = useStyles()
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    content: {
      paddingBottom: spacing.xxxl,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    headerLogo: {
      marginRight: layout.screenPadding,
      marginTop: spacing.md,
    },
    themeRow: {
      flexDirection: 'row',
      gap: spacing.lg,
    },
    themeCard: {
      flex: 1,
    },
    themeSurface: {
      backgroundColor: colors.surfaceRaised,
      padding: spacing.md,
      gap: spacing.xs,
      borderWidth: 1,
      borderColor: colors.border,
    },
    themeSelected: {
      borderColor: colors.accent,
    },
    swatchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.xs,
    },
    themeSwatch: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.textDim,
    },
    themeCheck: {
      marginLeft: 'auto',
    },
    themeName: {
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    themeDescription: {
      color: colors.textMuted,
      fontSize: fontSize.xs,
    },
    profileRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xl,
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.lg,
    },
    profileCard: {
      width: 148,
    },
    profileSurface: {
      backgroundColor: colors.surface,
      paddingVertical: spacing.lg,
    },
    profileInner: {
      alignItems: 'center',
      gap: spacing.md,
    },
    avatar: {
      width: 96,
      height: 96,
      borderRadius: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarActive: {
      borderWidth: 3,
      borderColor: colors.accent,
    },
    avatarLetter: {
      color: colors.canvas,
      fontSize: 40,
      fontWeight: '800',
    },
    check: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addAvatar: {
      width: 96,
      height: 96,
      borderRadius: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: colors.accent,
    },
    profileName: {
      color: colors.textMuted,
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    profileNameActive: {
      color: colors.text,
    },
    panel: {
      marginHorizontal: layout.screenPadding,
      marginTop: spacing.lg,
      padding: spacing.xl,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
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
    disclaimer: {
      marginTop: spacing.xl,
      marginHorizontal: layout.screenPadding,
      color: colors.textDim,
      fontSize: fontSize.xs,
    },
    modalScrim: {
      flex: 1,
      backgroundColor: colors.overlay,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalCard: {
      width: 520,
      padding: spacing.xxl,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      gap: spacing.lg,
    },
    modalTitle: {
      color: colors.text,
      fontSize: fontSize.xl,
      fontWeight: '800',
    },
    nameSurface: {
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.lg,
      minHeight: 52,
      justifyContent: 'center',
    },
    nameInput: {
      color: colors.text,
      fontSize: fontSize.lg,
      paddingVertical: spacing.sm,
    },
    colorLabel: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      fontWeight: '700',
    },
    colorRow: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    swatch: {
      width: 36,
      height: 36,
    },
    swatchSelected: {
      borderWidth: 3,
      borderColor: colors.text,
    },
    swatchInner: {
      width: 36,
      height: 36,
    },
    modalActions: {
      flexDirection: 'row',
      gap: spacing.lg,
    },
  }),
)
