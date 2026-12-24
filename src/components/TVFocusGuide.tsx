import type { ComponentType } from 'react'
import { View, type ViewProps } from 'react-native'
import * as ReactNative from 'react-native'

type TVFocusGuideProps = ViewProps & {
  autoFocus?: boolean
  trapFocusUp?: boolean
  trapFocusDown?: boolean
  trapFocusLeft?: boolean
  trapFocusRight?: boolean
  destinations?: unknown[]
  onFocusEnter?: () => void
  onFocusLeave?: () => void
}

const NativeGuide = (ReactNative as { TVFocusGuideView?: ComponentType<TVFocusGuideProps> }).TVFocusGuideView

/** Android TV focus trap; falls back to a plain View on web, where the native guide is missing. */
export function TVFocusGuide({
  autoFocus,
  trapFocusUp,
  trapFocusDown,
  trapFocusLeft,
  trapFocusRight,
  destinations,
  onFocusEnter,
  onFocusLeave,
  ...viewProps
}: TVFocusGuideProps) {
  if (!NativeGuide) return <View {...viewProps} />
  return (
    <NativeGuide
      autoFocus={autoFocus}
      trapFocusUp={trapFocusUp}
      trapFocusDown={trapFocusDown}
      trapFocusLeft={trapFocusLeft}
      trapFocusRight={trapFocusRight}
      destinations={destinations}
      onFocusEnter={onFocusEnter}
      onFocusLeave={onFocusLeave}
      {...viewProps}
    />
  )
}
