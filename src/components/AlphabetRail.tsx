import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { FocusableCard } from '@/components/FocusableCard'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import { ALPHABET } from '@/lib/library'
import { layout, radii, themedStyles } from '@/theme'

interface AlphabetRailProps {
  /** Letters that have at least one title. */
  available: ReadonlyMap<string, number>
  active: string | null
  onFocusLetter: (letter: string) => void
  onSelectLetter: (letter: string) => void
}

/** Right-edge `#` + A–Z fast-jump scrubber. */
export function AlphabetRail({ available, active, onFocusLetter, onSelectLetter }: AlphabetRailProps) {
  const styles = useStyles()
  // Entering from the grid lands on the current letter rather than whichever is geometrically closest.
  const [activeNode, setActiveNode] = useState<View | null>(null)
  const current = active ?? ALPHABET[0]

  return (
    <TVFocusGuide
      destinations={activeNode ? [activeNode] : []}
      trapFocusUp
      trapFocusDown
      trapFocusRight
      style={styles.rail}
    >
      {ALPHABET.map((letter) => {
        const selected = letter === active
        return (
          <FocusableCard
            key={letter}
            ref={letter === current ? setActiveNode : undefined}
            onFocus={() => onFocusLetter(letter)}
            onPress={() => onSelectLetter(letter)}
            accessibilityLabel={`Jump to ${letter === '#' ? 'numbers and symbols' : letter}`}
            radius={radii.sm}
            contentStyle={[styles.letter, selected && styles.letterActive]}
          >
            {({ focused }) => (
              <Text
                style={[
                  styles.text,
                  !available.has(letter) && styles.textEmpty,
                  focused && styles.textFocused,
                  selected && styles.textActive,
                ]}
              >
                {letter}
              </Text>
            )}
          </FocusableCard>
        )
      })}
    </TVFocusGuide>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    rail: {
      width: layout.alphabetRailWidth,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // 11 + the 4px ring on both sides = 19dp, so all 27 fit a 540dp-tall screen.
    letter: {
      width: 20,
      height: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
    },
    letterActive: {
      backgroundColor: colors.accent,
    },
    text: {
      color: colors.textMuted,
      fontSize: 10,
      lineHeight: 11,
      fontWeight: '800',
      includeFontPadding: false,
    },
    textEmpty: {
      color: colors.textDim,
      opacity: 0.45,
    },
    textFocused: {
      color: colors.accent,
    },
    textActive: {
      color: colors.onAccent,
      opacity: 1,
    },
  }),
)
