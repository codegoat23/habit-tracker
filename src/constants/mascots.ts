import type { ImageSource } from 'expo-image';

export type MascotItem = {
  id: string;
  label: string;
  accent: string;
  appIconName: string;
  source: ImageSource;
};

export const DEFAULT_MASCOT_ID = 'jamie';
export const DEFAULT_USER_NAME = 'Eric';

export const MASCOT_LIST: MascotItem[] = [
  {
    id: 'jamie',
    label: 'Jamie',
    accent: '#7CE024',
    appIconName: 'default',
    source: require('@/assets/mascot/jamie.png'),
  },
  {
    id: 'eric',
    label: 'Eric',
    accent: '#FFD21F',
    appIconName: 'eric',
    source: require('@/assets/mascot/eric.png'),
  },
  {
    id: 'caren',
    label: 'Caren',
    accent: '#6AD7C7',
    appIconName: 'caren',
    source: require('@/assets/mascot/caren.png'),
  },
  {
    id: 'jack',
    label: 'Jack',
    accent: '#3B82F6',
    appIconName: 'jack',
    source: require('@/assets/mascot/jack.png'),
  },
  {
    id: 'lucy',
    label: 'Lucy',
    accent: '#FF6C4B',
    appIconName: 'lucy',
    source: require('@/assets/mascot/lucy.png'),
  },
  {
    id: 'rose',
    label: 'Rose',
    accent: '#9B6BFF',
    appIconName: 'rose',
    source: require('@/assets/mascot/rose.png'),
  },
];

export const MASCOTS: Record<string, MascotItem> = Object.fromEntries(
  MASCOT_LIST.map((mascot) => [mascot.id, mascot]),
);

export function getMascot(id?: string | null): MascotItem {
  if (id && id in MASCOTS) return MASCOTS[id];
  return MASCOTS[DEFAULT_MASCOT_ID];
}
