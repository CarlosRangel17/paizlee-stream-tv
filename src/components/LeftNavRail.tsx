import { useEffect, useState, type ComponentProps } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { router, usePathname, type Href } from 'expo-router'
import { BrandLogo } from '@/components/BrandLogo'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import { useSession } from '@/context/SessionContext'
import { focus, fontSize, layout, radii, spacing, themedStyles, useColors } from '@/theme'

type IconName = ComponentProps<typeof Ionicons>['name']

interface NavNode {
  href: Href
  path: string
  label: string
  icon: IconName
}

const NAV_NODES: NavNode[] = [
  { href: '/search', path: '/search', label: 'Search', icon: 'search' },
  { href: '/', path: '/', label: 'Home', icon: 'home' },
  { href: '/movies', path: '/movies', label: 'Movies', icon: 'film' },
  { href: '/shows', path: '/shows', label: 'TV Shows', icon: 'tv' },
  { href: '/profiles', path: '/profiles', label: 'Profiles & Admin', icon: 'people' },
]

/**
 * Persistent left rail. Up/Down/Left are trapped inside it, so the only way out is Right
 * into the content. It overlays the content while expanded so rows never reflow.
 */
export function LeftNavRail() {
  const styles = useStyles()
  const pathname = usePathname()
  const [expanded, setExpanded] = useState(false)
  const [width] = useState(() => new Animated.Value(layout.railCollapsed))

  useEffect(() => {
    Animated.timing(width, {
      toValue: expanded ? layout.railExpanded : layout.railCollapsed,
      duration: 160,
      useNativeDriver: false,
    }).start()
  }, [expanded, width])

  return (
    <View style={styles.slot}>
      <Animated.View style={[styles.panel, { width }, expanded && styles.panelExpanded]}>
        <Brand expanded={expanded} />
        <TVFocusGuide
          autoFocus
          trapFocusUp
          trapFocusDown
          trapFocusLeft
          onFocusEnter={() => setExpanded(true)}
          onFocusLeave={() => setExpanded(false)}
          style={styles.nav}
        >
          {NAV_NODES.map((node) => (
            <RailItem
              key={node.path}
              node={node}
              expanded={expanded}
              active={node.path === '/' ? pathname === '/' : pathname.startsWith(node.path)}
            />
          ))}
        </TVFocusGuide>
        <ProfileBadge expanded={expanded} />
        <ConnectionBadge expanded={expanded} />
      </Animated.View>
    </View>
  )
}

function RailItem({ node, expanded, active }: { node: NavNode; expanded: boolean; active: boolean }) {
  const styles = useStyles()
  const colors = useColors()
  const [focused, setFocused] = useState(false)
  const tint = focused ? colors.accent : active ? colors.text : colors.textMuted

  return (
    <Pressable
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => {
        if (!active) router.replace(node.href)
      }}
      accessibilityRole="button"
      accessibilityLabel={node.label}
      accessibilityState={{ selected: active }}
      style={[styles.item, active && styles.itemActive, focused && styles.itemFocused]}
    >
      {active ? <View style={styles.activeBar} /> : null}
      <Ionicons name={active || focused ? node.icon : (`${node.icon}-outline` as IconName)} size={24} color={tint} />
      {expanded ? (
        <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
          {node.label}
        </Text>
      ) : null}
    </Pressable>
  )
}

/** Fixed height in both states so the nav items never jump when the rail expands. */
function Brand({ expanded }: { expanded: boolean }) {
  const styles = useStyles()
  return (
    <View style={styles.brand}>
      <BrandLogo variant={expanded ? 'lockup' : 'icon'} size={expanded ? 112 : 48} />
    </View>
  )
}

function ProfileBadge({ expanded }: { expanded: boolean }) {
  const styles = useStyles()
  const { activeProfile } = useSession()
  return (
    <View style={styles.profileBadge}>
      <View style={[styles.profileDot, { backgroundColor: activeProfile.color }]}>
        <Text style={styles.profileLetter}>{activeProfile.name.charAt(0).toUpperCase()}</Text>
      </View>
      {expanded ? (
        <Text style={styles.badgeText} numberOfLines={1}>
          {activeProfile.name}
        </Text>
      ) : null}
    </View>
  )
}

function ConnectionBadge({ expanded }: { expanded: boolean }) {
  const styles = useStyles()
  const colors = useColors()
  const { session, server } = useSession()
  const badge =
    session?.mode === 'demo'
      ? { color: colors.secondary, label: 'Demo Mode' }
      : server?.isLocal
        ? { color: colors.success, label: 'LAN' }
        : { color: colors.accent, label: 'Remote' }

  return (
    <View style={styles.badge}>
      <View style={[styles.dot, { backgroundColor: badge.color }]} />
      {expanded ? (
        <Text style={styles.badgeText} numberOfLines={1}>
          {badge.label}
          {server ? ` · ${server.name}` : ''}
        </Text>
      ) : null}
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    slot: {
      width: layout.railCollapsed,
      zIndex: 100,
    },
    panel: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      paddingVertical: spacing.lg,
      paddingHorizontal: spacing.sm,
      backgroundColor: colors.surface,
      borderRightWidth: 1,
      borderRightColor: colors.border,
    },
    panelExpanded: {
      shadowColor: colors.shadow,
      shadowOpacity: 0.6,
      shadowRadius: 24,
      elevation: 24,
    },
    brand: {
      height: 112,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    nav: {
      flex: 1,
      gap: spacing.sm,
    },
    item: {
      height: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      borderWidth: focus.ringWidth,
      borderColor: 'transparent',
    },
    itemActive: {
      backgroundColor: colors.surfaceRaised,
    },
    itemFocused: {
      borderColor: colors.accent,
      backgroundColor: colors.surfaceRaised,
      transform: [{ scale: focus.scale }],
    },
    activeBar: {
      position: 'absolute',
      left: -spacing.sm,
      top: 10,
      bottom: 10,
      width: 3,
      borderRadius: 2,
      backgroundColor: colors.accent,
    },
    label: {
      flex: 1,
      fontSize: fontSize.md,
      fontWeight: '600',
    },
    profileBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.md,
      height: 28,
    },
    profileDot: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileLetter: {
      color: colors.canvas,
      fontSize: fontSize.xs,
      fontWeight: '800',
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      height: 24,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    badgeText: {
      flex: 1,
      color: colors.textMuted,
      fontSize: fontSize.xs,
      fontWeight: '600',
    },
  }),
)
