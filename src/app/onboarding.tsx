import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-provider';
import { AuthModal } from '@/components/auth-modal';
import {
  MascotStep,
  NameStep,
  ReadyStep,
  WelcomeStep,
  WidgetStep,
} from '@/components/onboarding/onboarding-steps';
import { DEFAULT_MASCOT_ID, DEFAULT_USER_NAME } from '@/constants/mascots';
import {
  completeOnboarding,
  getSetting,
  ONBOARDING_COMPLETED_KEY,
  setSetting,
} from '@/db/habits';
import { getLocalDataSummary } from '@/sync/sync-engine';
import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { syncAppIconWithMascot } from '@/utils/app-icon';
import { haptics } from '@/utils/haptics';
import { syncAllWidgets } from '@/widgets/widget-sync';

const TOTAL_STEPS = 5;

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { isConfigured: supabaseConfigured, user, syncNow } = useAuth();

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [name, setName] = useState('');
  const [mascotId, setMascotId] = useState(DEFAULT_MASCOT_ID);
  const [saving, setSaving] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [restoringAccount, setRestoringAccount] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const goBack = useCallback(() => {
    if (saving || step === 0) return;
    haptics.selection();
    Keyboard.dismiss();
    setDirection('back');
    setStep((current) => Math.max(0, current - 1));
  }, [saving, step]);

  const goNext = useCallback(() => {
    if (saving || step >= TOTAL_STEPS - 1) return;
    haptics.selection();
    Keyboard.dismiss();
    setDirection('forward');
    setStep((current) => Math.min(TOTAL_STEPS - 1, current + 1));
  }, [saving, step]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step > 0) {
        goBack();
        return true;
      }
      return true;
    });
    return () => sub.remove();
  }, [step, goBack]);

  const handleFinish = async () => {
    if (saving) return;
    setSaving(true);
    Keyboard.dismiss();
    try {
      const cleanName = name.trim() || DEFAULT_USER_NAME;
      await completeOnboarding({
        userName: cleanName,
        mascotId,
      });
      haptics.success();
      void syncAppIconWithMascot(mascotId).catch(() => {});
      void syncAllWidgets().catch(() => {});
    } catch (cause) {
      haptics.error();
      Alert.alert('Could not finish setup', String(cause));
      setSaving(false);
    }
  };

  const handleAuthenticated = async () => {
    setRestoringAccount(true);
    try {
      await syncNow();
      const summary = await getLocalDataSummary();
      if (summary.hasAnyData) {
        await setSetting(ONBOARDING_COMPLETED_KEY, 'true');
        const storedMascot = await getSetting('mascot', DEFAULT_MASCOT_ID);
        void syncAppIconWithMascot(storedMascot).catch(() => {});
        void syncAllWidgets().catch(() => {});
        return;
      }
      setDirection('forward');
      setStep(1);
    } finally {
      setRestoringAccount(false);
    }
  };

  const canContinue = step !== 1 || name.trim().length > 0;
  const showSkip = step === 3;
  const isFinalStep = step === TOTAL_STEPS - 1;

  const ctaLabel =
    step === 0
      ? 'Get started'
      : step === 3
        ? 'Got it!'
        : step === 4
          ? 'Start tracking'
          : 'Continue';

  const handlePrimaryPress = () => {
    if (!canContinue || saving) return;
    if (isFinalStep) {
      void handleFinish();
      return;
    }
    goNext();
  };

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top + 10, 20) },
        ]}
      >
        <View style={styles.topSideLeft}>
          {step > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous step"
              disabled={saving}
              onPress={goBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Feather name="chevron-left" size={20} color={palette.icon} />
            </Pressable>
          ) : null}
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: TOTAL_STEPS, now: step + 1 }}
          style={styles.dotsRow}
        >
          {Array.from({ length: TOTAL_STEPS }, (_, idx) => {
            const active = idx === step;
            const passed = idx < step;
            return (
              <View
                key={idx}
                style={[
                  styles.dot,
                  passed && styles.dotPassed,
                  active && styles.dotActive,
                ]}
              />
            );
          })}
        </View>

        <View style={styles.topSideRight}>
          {showSkip ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip step"
              disabled={saving}
              onPress={goNext}
              hitSlop={8}
              style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}
            >
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          key={step}
          entering={
            direction === 'forward'
              ? FadeInRight.duration(220)
              : FadeInLeft.duration(220)
          }
          style={styles.animatedStep}
        >
          {step === 0 ? <WelcomeStep mascotId={mascotId} /> : null}
          {step === 1 ? (
            <NameStep
              name={name}
              onChangeName={setName}
              onSubmit={handlePrimaryPress}
            />
          ) : null}
          {step === 2 ? (
            <MascotStep
              selectedMascotId={mascotId}
              onSelectMascot={(nextId) => {
                haptics.selection();
                setMascotId(nextId);
              }}
            />
          ) : null}
          {step === 3 ? (
            <WidgetStep name={name} mascotId={mascotId} />
          ) : null}
          {step === 4 ? (
            <ReadyStep name={name} mascotId={mascotId} />
          ) : null}
        </Animated.View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            paddingBottom:
              keyboardHeight > 0
                ? keyboardHeight + 14
                : Math.max(insets.bottom + 16, 24),
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
          accessibilityState={{ disabled: !canContinue || saving || restoringAccount }}
          disabled={!canContinue || saving || restoringAccount}
          onPress={handlePrimaryPress}
          style={({ pressed }) => [
            styles.primaryButton,
            isFinalStep && styles.primaryButtonFinish,
            (!canContinue || saving || restoringAccount) && styles.primaryButtonDisabled,
            pressed && canContinue && !saving && !restoringAccount && styles.pressed,
          ]}
        >
          {saving || restoringAccount ? (
            <ActivityIndicator color={isFinalStep ? '#111111' : palette.primaryButtonText} />
          ) : (
            <Text style={[styles.primaryButtonText, isFinalStep && styles.primaryButtonFinishText]}>
              {ctaLabel}
            </Text>
          )}
        </Pressable>

        {step === 0 && supabaseConfigured && !user ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Already have an account? Sign in"
            disabled={saving || restoringAccount}
            onPress={() => {
              haptics.light();
              setAuthModalOpen(true);
            }}
            style={({ pressed }) => [styles.signInLinkButton, pressed && styles.pressed]}
          >
            <Text style={styles.signInLinkText}>
              Already have an account? <Text style={styles.signInLinkAccent}>Sign in</Text>
            </Text>
          </Pressable>
        ) : null}
      </View>

      <AuthModal
        visible={authModalOpen}
        initialMode="signin"
        subtitle="Sign in to restore your synced habits, check-ins, notes, and preferences."
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </View>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.bg,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingBottom: 10,
    },
    topSideLeft: {
      width: 60,
      alignItems: 'flex-start',
    },
    topSideRight: {
      width: 60,
      alignItems: 'flex-end',
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: palette.pillBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: palette.dotInactive,
    },
    dotPassed: {
      backgroundColor: palette.dotPassed,
    },
    dotActive: {
      width: 20,
      backgroundColor: palette.dotActive,
    },
    skipButton: {
      paddingHorizontal: 6,
      paddingVertical: 8,
    },
    skipText: {
      color: palette.textMuted,
      fontSize: 14,
      fontFamily: fonts.medium,
    },
    bodyScroll: {
      flex: 1,
    },
    bodyContent: {
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingVertical: 10,
    },
    animatedStep: {
      flex: 1,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
    },
    primaryButton: {
      height: 54,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryButtonFinish: {
      backgroundColor: palette.green,
    },
    primaryButtonDisabled: {
      opacity: 0.36,
    },
    primaryButtonText: {
      color: palette.primaryButtonText,
      fontSize: 16,
      fontFamily: fonts.bold,
    },
    primaryButtonFinishText: {
      color: '#111111',
    },
    signInLinkButton: {
      marginTop: 12,
      paddingVertical: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    signInLinkText: {
      color: palette.textMuted,
      fontSize: 14,
      fontFamily: fonts.regular,
    },
    signInLinkAccent: {
      color: palette.textPrimary,
      fontFamily: fonts.semibold,
    },
    pressed: {
      opacity: 0.74,
    },
  });
}
