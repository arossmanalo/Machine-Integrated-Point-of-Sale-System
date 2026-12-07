/*
 * A bright counter dashboard for a family laundry shop: a deep-blue sidebar, a cool near-white
 * canvas, white rounded panels that float slightly above it, and status shown as soft pills.
 * One clear blue marks the action that matters on each screen; numbers are readable at arm's
 * length. Every colour, size and gap in the app comes from this file.
 */

export const colors = {
  background: '#EEF2F8',
  surface: '#FFFFFF',
  surfaceSunken: '#EDF1F7',
  border: '#DCE3EE',
  text: '#121C2E',
  textMuted: '#536079',
  textOnAccent: '#FFFFFF',
  accent: '#2059E8',
  accentPressed: '#1846C2',
  accentSoft: '#E6EDFE',
  success: '#0F7A4A',
  successSoft: '#E1F4E9',
  warning: '#8F5600',
  warningSoft: '#FCF0DA',
  danger: '#B42318',
  dangerSoft: '#FCE9E7',
  /** The navigation sidebar: deep blue, with white text. */
  sidebar: '#1A4BD0',
  sidebarRaised: '#2F62E6',
  sidebarLine: '#3A6BE8',
  sidebarText: '#FFFFFF',
  sidebarMuted: '#C9D7FC',
  scrim: 'rgba(11, 18, 32, 0.45)',
  toastSuccess: '#7EE2AE',
  toastDanger: '#FFB4AB',
  toastInfo: '#AFC8FF',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  /** Buttons, inputs and small boxes. */
  sm: 10,
  /** Panels, machine cards and dialogs. */
  md: 18,
  /** Status pills. */
  pill: 999,
} as const;

export const fonts = {
  regular: 'IBMPlexSans_400Regular',
  medium: 'IBMPlexSans_500Medium',
  semibold: 'IBMPlexSans_600SemiBold',
} as const;

export const type = {
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 25 },
  heading: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 26 },
  title: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  figure: { fontFamily: fonts.semibold, fontSize: 32, lineHeight: 38, letterSpacing: -0.5 },
} as const;

/** Panels and cards: a soft lift off the canvas instead of a border. */
export const cardShadow = {
  shadowColor: '#1A2B4A',
  shadowOpacity: 0.07,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

/** Only for things that float above the page: dialogs and the toast. */
export const elevation = {
  shadowColor: '#0B1220',
  shadowOpacity: 0.18,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
} as const;

export const MIN_TOUCH = 48;

/** Below this window width the sidebar shrinks to an icon rail. */
export const WIDE_LAYOUT_MIN = 900;
