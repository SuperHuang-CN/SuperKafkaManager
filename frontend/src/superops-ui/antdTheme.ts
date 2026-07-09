import { theme, type ThemeConfig } from 'antd';
import { superOpsTokens } from './tokens';

export const superOpsAntdTheme: ThemeConfig = {
  algorithm: theme.compactAlgorithm,
  token: {
    borderRadius: superOpsTokens.radius.md,
    borderRadiusSM: superOpsTokens.radius.sm,
    borderRadiusLG: superOpsTokens.radius.lg,
    colorBgBase: superOpsTokens.color.surface,
    colorBgContainer: superOpsTokens.color.surface,
    colorBgElevated: superOpsTokens.color.surface,
    colorBgLayout: superOpsTokens.color.bg,
    colorBorder: superOpsTokens.color.border,
    colorBorderSecondary: superOpsTokens.color.borderSecondary,
    colorError: superOpsTokens.color.danger,
    colorInfo: superOpsTokens.color.primary,
    colorPrimary: superOpsTokens.color.primary,
    colorSuccess: superOpsTokens.color.success,
    colorText: superOpsTokens.color.text,
    colorTextDescription: superOpsTokens.color.muted,
    colorTextHeading: superOpsTokens.color.textStrong,
    colorWarning: superOpsTokens.color.warning,
    controlHeight: superOpsTokens.size.controlHeight,
    controlHeightSM: superOpsTokens.size.controlHeightSmall,
    controlHeightLG: superOpsTokens.size.controlHeightLarge,
    fontFamily: superOpsTokens.font.family,
    fontSize: superOpsTokens.font.size,
    fontSizeSM: superOpsTokens.font.sizeSmall,
    fontSizeLG: superOpsTokens.font.sizeLarge,
    lineHeight: superOpsTokens.font.lineHeight,
    margin: 10,
    marginSM: 8,
    marginXS: 6,
    marginXXS: 3,
    padding: 10,
    paddingSM: 8,
    paddingXS: 6,
    paddingXXS: 3,
    wireframe: false
  },
  components: {
    Button: {
      borderRadius: superOpsTokens.radius.sm,
      controlHeight: superOpsTokens.size.controlHeight,
      controlHeightSM: superOpsTokens.size.controlHeightSmall,
      paddingInline: 9,
      paddingInlineSM: 7
    },
    Card: {
      borderRadiusLG: superOpsTokens.radius.lg,
      paddingLG: 14
    },
    Drawer: {
      colorBgElevated: superOpsTokens.color.surface
    },
    Layout: {
      bodyBg: superOpsTokens.color.bg,
      headerBg: superOpsTokens.color.surface,
      siderBg: superOpsTokens.color.surface
    },
    Menu: {
      itemBorderRadius: superOpsTokens.radius.sm
    },
    Modal: {
      borderRadiusLG: superOpsTokens.radius.lg
    },
    Select: {
      borderRadius: superOpsTokens.radius.sm,
      controlHeight: superOpsTokens.size.controlHeight,
      controlHeightSM: superOpsTokens.size.controlHeightSmall
    },
    Table: {
      cellFontSize: superOpsTokens.font.size,
      cellFontSizeSM: superOpsTokens.font.size,
      cellPaddingBlock: superOpsTokens.size.tableCellBlock,
      cellPaddingBlockSM: superOpsTokens.size.tableCellBlockSmall,
      cellPaddingInline: superOpsTokens.size.tableCellInline,
      cellPaddingInlineSM: superOpsTokens.size.tableCellInlineSmall,
      headerBg: superOpsTokens.color.surfaceMuted,
      headerBorderRadius: superOpsTokens.radius.sm,
      headerColor: superOpsTokens.color.muted
    },
    Tabs: {
      cardHeight: 32,
      horizontalItemPadding: '8px 10px',
      horizontalMargin: '0 0 6px 0',
      titleFontSize: superOpsTokens.font.size
    },
    Tree: {
      nodeHoverBg: superOpsTokens.color.surfaceHover,
      nodeSelectedBg: superOpsTokens.color.primarySoft,
      titleHeight: 24
    }
  }
};
