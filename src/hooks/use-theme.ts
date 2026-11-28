/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useOptionalAppTheme } from '@/theme/theme-provider';

export function useTheme() {
  const appTheme = useOptionalAppTheme();
  const osScheme = useColorScheme();
  const theme = appTheme
    ? appTheme.resolvedTheme
    : osScheme === 'dark'
      ? 'dark'
      : 'light';

  return Colors[theme];
}
