export const superOpsTokens = {
  color: {
    bg: '#f4f6f8',
    surface: '#ffffff',
    surfaceMuted: '#f8fafc',
    surfaceSubtle: '#fbfcfd',
    surfaceHover: '#eef4ff',
    border: '#d9dee8',
    borderSecondary: '#e4e8ef',
    borderStrong: '#cbd5e1',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primarySoft: '#eff6ff',
    text: '#1f2933',
    textStrong: '#0f172a',
    muted: '#526173',
    mutedSoft: '#64748b',
    danger: '#b42318',
    dangerSoft: '#fff5f5',
    success: '#16803c',
    successSoft: '#eaf7ee',
    warning: '#92400e',
    warningSoft: '#fff7ed'
  },
  radius: {
    xs: 3,
    sm: 4,
    md: 6,
    lg: 8
  },
  size: {
    topbarHeight: 48,
    controlHeight: 28,
    controlHeightSmall: 24,
    controlHeightLarge: 32,
    tableCellBlock: 7,
    tableCellBlockSmall: 5,
    tableCellInline: 8,
    tableCellInlineSmall: 6
  },
  font: {
    family: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    size: 12,
    sizeSmall: 11,
    sizeLarge: 13,
    lineHeight: 1.35
  },
  shadow: {
    sm: '0 1px 2px rgba(15, 23, 42, 0.06)',
    md: '0 12px 28px rgba(15, 23, 42, 0.14)'
  }
} as const;

export type SuperOpsTokens = typeof superOpsTokens;
