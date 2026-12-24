import { NotificationTheme, NotificationThemePreset } from '@/lib/types';

export interface NotificationThemePresetOption {
  id: NotificationThemePreset;
  labelTr: string;
  descriptionTr: string;
  theme: Required<NotificationTheme>;
}

export const NOTIFICATION_THEME_PRESET_OPTIONS: NotificationThemePresetOption[] = [
  {
    id: 'adaptive',
    labelTr: 'Evrensel (Cam)',
    descriptionTr: 'Açık, koyu veya görselli her arka planla uyumlu buzlu cam kartı.',
    theme: {
      preset: 'adaptive',
      backgroundColor: '#111827',
      textColor: '#f8fafc',
      accentColor: '#10b981',
      borderColor: '#374151',
      borderRadius: 14,
    },
  },
  {
    id: 'modern',
    labelTr: 'Modern',
    descriptionTr: 'Koyu mat yüzeyi, doğrulama rozeti ve alt ilerleme çubuğu.',
    theme: {
      preset: 'modern',
      backgroundColor: '#14171a',
      textColor: '#f8fafc',
      accentColor: '#10b981',
      borderColor: '#2a2f36',
      borderRadius: 14,
    },
  },
  {
    id: 'minimal',
    labelTr: 'Minimal',
    descriptionTr: 'Aydınlık, sade kenarlıklı ve dikkat dağıtmayan görünüm.',
    theme: {
      preset: 'minimal',
      backgroundColor: '#ffffff',
      textColor: '#0f172a',
      accentColor: '#0f766e',
      borderColor: '#e2e8f0',
      borderRadius: 12,
    },
  },
  {
    id: 'compact',
    labelTr: 'Kompakt',
    descriptionTr: 'Daha az yer kaplayan, hızlı okunan dar koyu kart.',
    theme: {
      preset: 'compact',
      backgroundColor: '#0f172a',
      textColor: '#f8fafc',
      accentColor: '#14b8a6',
      borderColor: '#1e293b',
      borderRadius: 12,
    },
  },
];

export function getNotificationPreset(preset?: NotificationThemePreset): NotificationThemePreset {
  if (preset === 'minimal' || preset === 'compact' || preset === 'adaptive') {
    return preset;
  }
  return 'modern';
}
