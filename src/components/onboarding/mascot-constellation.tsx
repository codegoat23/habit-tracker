import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { MASCOT_LIST, getMascot } from '@/constants/mascots';
import type { AppThemePalette } from '@/theme/colors';
import { useAppTheme } from '@/theme/theme-provider';

type MascotConstellationProps = {
  selectedMascotId: string;
  onSelect: (mascotId: string) => void;
};

// Evenly spaced 5-point orbit around the center mascot (top-left, top-right, mid-right, bottom, mid-left).
const ORBIT_ANGLES_DEG = [-126, -54, 18, 90, 162] as const;

export function MascotConstellation({
  selectedMascotId,
  onSelect,
}: MascotConstellationProps) {
  const { width: screenWidth } = useWindowDimensions();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const activeMascot = getMascot(selectedMascotId);
  const orbitingMascots = MASCOT_LIST.filter((item) => item.id !== activeMascot.id);

  const stageSize = Math.max(300, Math.min(screenWidth - 24, 368));
  const center = stageSize / 2;
  const centerRingSize = Math.round(stageSize * 0.41);
  const centerImageSize = Math.round(centerRingSize * 0.84);
  const orbitItemSize = Math.round(stageSize * 0.26);
  const orbitRadius = Math.round((stageSize - orbitItemSize) / 2);

  const centerScale = useSharedValue(1);

  useEffect(() => {
    centerScale.value = withSequence(
      withSpring(0.9, { damping: 16, stiffness: 320 }),
      withSpring(1, { damping: 12, stiffness: 240 }),
    );
  }, [selectedMascotId, centerScale]);

  const centerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: centerScale.value }],
  }));

  return (
    <View style={[styles.stage, { width: stageSize, height: stageSize }]}>
      <Animated.View
        style={[
          styles.centerWrap,
          centerAnimStyle,
          {
            width: centerRingSize,
            height: centerRingSize,
            borderRadius: centerRingSize / 2,
            left: center - centerRingSize / 2,
            top: center - centerRingSize / 2,
            borderColor: palette.borderStrong,
          },
        ]}
      >
        <Image
          source={activeMascot.source}
          contentFit="contain"
          accessibilityLabel={`Selected mascot ${activeMascot.label}`}
          style={{ width: centerImageSize, height: centerImageSize }}
        />

        <View style={styles.checkBadge}>
          <Feather name="check" size={14} color={palette.primaryButtonText} />
        </View>
      </Animated.View>

      {orbitingMascots.map((item, idx) => {
        const angleRad = ((ORBIT_ANGLES_DEG[idx] ?? 0) * Math.PI) / 180;
        const left = center + orbitRadius * Math.cos(angleRad) - orbitItemSize / 2;
        const top = center + orbitRadius * Math.sin(angleRad) - orbitItemSize / 2;

        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`Choose ${item.label} mascot`}
            onPress={() => onSelect(item.id)}
            style={({ pressed }) => [
              styles.orbitItem,
              {
                width: orbitItemSize,
                height: orbitItemSize,
                left,
                top,
              },
              pressed && styles.pressed,
            ]}
          >
            <Image
              source={item.source}
              contentFit="contain"
              style={{ width: orbitItemSize, height: orbitItemSize }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    stage: {
      position: 'relative',
      alignSelf: 'center',
    },
    centerWrap: {
      position: 'absolute',
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkBadge: {
      position: 'absolute',
      top: 6,
      right: 8,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    orbitItem: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      opacity: 0.72,
      transform: [{ scale: 0.94 }],
    },
  });
}
