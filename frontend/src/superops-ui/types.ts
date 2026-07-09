import type { ReactNode } from 'react';

export interface SuperOpsNavItem {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  route?: string;
  adminOnly?: boolean;
}

export interface SuperOpsCurrentUser {
  username: string;
  displayName?: string;
  role?: string;
  locale?: string;
}

export interface SuperOpsAppConfig {
  productName: string;
  productCode: string;
  navItems: SuperOpsNavItem[];
  defaultRoute?: string;
  authMode?: 'required' | 'optional' | 'none';
  languages?: Array<{ locale: string; label: string }>;
}
