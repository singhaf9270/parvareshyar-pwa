import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

export type ModuleId =
  | 'dashboard'
  | 'calendar'
  | 'activities'
  | 'strategic'
  | 'engagement'
  | 'tournaments'
  | 'students'
  | 'camps'
  | 'awards'
  | 'finance'
  | 'settings';

export interface ModuleNavigationPayload {
  moduleId: ModuleId;
  action?: string;
  prefill?: Record<string, unknown>;
}

export interface ModuleProps {
  onNavigate: (payload: ModuleNavigationPayload) => void;
  incomingPayload?: ModuleNavigationPayload | null;
  clearIncomingPayload: () => void;
}

export interface AppModule {
  id: ModuleId;
  title: string;
  shortTitle: string;
  description: string;
  icon: LucideIcon;
  group: 'core' | 'management' | 'tools';
  showInMobileNav?: boolean;
  component: ComponentType<ModuleProps>;
}
