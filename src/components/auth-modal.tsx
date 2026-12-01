import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-provider';
import type { AppThemePalette } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
import { useAppTheme } from '@/theme/theme-provider';
import { haptics } from '@/utils/haptics';

export type AuthModalMode = 'signin' | 'signup';

type AuthModalProps = {
  visible: boolean;
  initialMode?: AuthModalMode;
  subtitle?: string;
  onClose: () => void;
  onAuthenticated?: () => void | Promise<void>;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthModalSheet({
  initialMode,
  subtitle,
  onClose,
  onAuthenticated,
}: Omit<AuthModalProps, 'visible'> & { initialMode: AuthModalMode }) {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { signIn, signUp, resendConfirmationEmail } = useAuth();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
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

  const handleSwitchMode = (nextMode: AuthModalMode) => {
    if (busy || mode === nextMode) return;
    haptics.selection();
    setMode(nextMode);
    setError(null);
    setConfirmationEmail(null);
  };

  const handleSubmit = async () => {
    if (busy) return;
    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      haptics.error();
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      haptics.error();
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    setError(null);
    Keyboard.dismiss();

    try {
      if (mode === 'signin') {
        const result = await signIn(trimmedEmail, password);
        if (result.error) {
          haptics.error();
          setError(result.error);
          return;
        }
        haptics.success();
        await onAuthenticated?.();
        onClose();
      } else {
        const result = await signUp(trimmedEmail, password);
        if (result.error) {
          haptics.error();
          setError(result.error);
          return;
        }
        haptics.success();
        if (result.requiresEmailConfirmation) {
          setConfirmationEmail(trimmedEmail);
          return;
        }
        await onAuthenticated?.();
        onClose();
      }
    } catch (cause) {
      haptics.error();
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  const handleOpenEmailApp = async () => {
    haptics.light();
    const candidates = Platform.OS === 'ios' ? ['message://', 'mailto:'] : ['mailto:'];
    for (const url of candidates) {
      try {
        const supported = await Linking.canOpenURL(url);
        if (supported) {
          await Linking.openURL(url);
          return;
        }
      } catch {
        // Try next URL candidate.
      }
    }
    Alert.alert('No email app found', 'Please open your email app to verify your account.');
  };

  const handleResendEmail = async () => {
    if (!confirmationEmail || resending) return;
    haptics.light();
    setResending(true);
    setResendStatus(null);
    try {
      const result = await resendConfirmationEmail(confirmationEmail);
      if (result.error) {
        haptics.error();
        setResendStatus(result.error);
      } else {
        haptics.success();
        setResendStatus('Verification link resent.');
      }
    } catch (cause) {
      haptics.error();
      setResendStatus(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setResending(false);
    }
  };

  const defaultSubtitle =
    mode === 'signin'
      ? 'Sign in to restore your cloud backup and keep habits synced across devices.'
      : 'Create an optional account to back up your local habits, check-ins, and notes.';

  return (
    <View style={[styles.backdrop, { paddingBottom: keyboardHeight }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close authentication sheet"
        onPress={() => {
          if (!busy) onClose();
        }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.sheet,
          confirmationEmail && styles.confirmationSheet,
          {
            paddingBottom: keyboardHeight > 0 ? 16 : Math.max(insets.bottom + 18, 24),
          },
        ]}
      >
        <View style={styles.handle} />

        {confirmationEmail ? (
          <View style={styles.confirmationWrap}>
            <View style={styles.confirmationTop}>
              <View style={styles.confirmationIconTile}>
                <Ionicons
                  name="mail-open"
                  size={24}
                  color={isDark ? palette.blue : '#1D3A8A'}
                />
              </View>

              <Text style={styles.confirmationTitle}>Check your email</Text>

              <View style={styles.confirmationCopy}>
                <Text style={styles.confirmationSubtitle}>
                  We&apos;ve sent a link to your email:
                </Text>
                <Text style={styles.confirmationEmail} numberOfLines={1}>
                  {confirmationEmail}
                </Text>
              </View>
            </View>

            <View style={styles.confirmationDivider} />

            <View style={styles.confirmationActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open email app"
                onPress={() => void handleOpenEmailApp()}
                style={({ pressed }) => [styles.confirmationPrimaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.primaryButtonText}>Open email app</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Resend email"
                disabled={resending}
                onPress={() => void handleResendEmail()}
                style={({ pressed }) => [
                  styles.resendButton,
                  pressed && styles.pressed,
                  resending && styles.disabled,
                ]}
              >
                <Text style={styles.resendButtonText}>
                  {resending ? 'Resending…' : 'Resend email'}
                </Text>
              </Pressable>

              {resendStatus ? (
                <Text style={styles.resendFeedback}>{resendStatus}</Text>
              ) : null}
            </View>
          </View>
        ) : (
          <>
            <View style={styles.header}>
              <Text style={styles.headerTitle}>
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                disabled={busy}
                onPress={onClose}
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
              >
                <Feather name="x" size={18} color={palette.iconMuted} />
              </Pressable>
            </View>

            <Text style={styles.subtitle}>{subtitle ?? defaultSubtitle}</Text>

            <View style={styles.segmentedRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: mode === 'signin' }}
                disabled={busy}
                onPress={() => handleSwitchMode('signin')}
                style={[styles.segment, mode === 'signin' && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, mode === 'signin' && styles.segmentTextActive]}>
                  Sign in
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: mode === 'signup' }}
                disabled={busy}
                onPress={() => handleSwitchMode('signup')}
                style={[styles.segment, mode === 'signup' && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, mode === 'signup' && styles.segmentTextActive]}>
                  Create account
                </Text>
              </Pressable>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  if (error) setError(null);
                }}
                placeholder="you@example.com"
                placeholderTextColor={palette.placeholder}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                autoComplete="email"
                editable={!busy}
                returnKeyType="next"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Password</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value);
                    if (error) setError(null);
                  }}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                  placeholderTextColor={palette.placeholder}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType={mode === 'signup' ? 'newPassword' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  editable={!busy}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmit()}
                  style={styles.passwordInput}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                  style={styles.eyeButton}
                >
                  <Feather
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={18}
                    color={palette.iconMuted}
                  />
                </Pressable>
              </View>
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={16} color={palette.destructive} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mode === 'signin' ? 'Sign in' : 'Create account'}
              disabled={busy}
              onPress={() => void handleSubmit()}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
                busy && styles.disabled,
              ]}
            >
              {busy ? (
                <ActivityIndicator color={palette.primaryButtonText} />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {mode === 'signin' ? 'Sign in' : 'Create account'}
                </Text>
              )}
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

export function AuthModal({
  visible,
  initialMode = 'signin',
  subtitle,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      {visible ? (
        <AuthModalSheet
          initialMode={initialMode}
          subtitle={subtitle}
          onClose={onClose}
          onAuthenticated={onAuthenticated}
        />
      ) : null}
    </Modal>
  );
}

function createStyles(palette: AppThemePalette) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: palette.sheetBackdrop,
    },
    sheet: {
      width: '100%',
      backgroundColor: palette.sheetBg,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: 0,
      borderColor: palette.borderCard,
      paddingHorizontal: 20,
      paddingTop: 10,
      gap: 14,
      boxShadow: palette.sheetShadow,
    },
    handle: {
      alignSelf: 'center',
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: palette.sheetHandle,
      marginBottom: 2,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    headerTitle: {
      color: palette.text,
      fontSize: 19,
      fontFamily: fonts.bold,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.iconButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    subtitle: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: fonts.regular,
      marginTop: -4,
    },
    segmentedRow: {
      flexDirection: 'row',
      backgroundColor: palette.cardNested,
      borderRadius: 14,
      padding: 4,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      gap: 4,
    },
    segment: {
      flex: 1,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentActive: {
      backgroundColor: palette.primaryButtonBg,
    },
    segmentText: {
      color: palette.textMuted,
      fontSize: 13.5,
      fontFamily: fonts.semibold,
    },
    segmentTextActive: {
      color: palette.primaryButtonText,
    },
    fieldGroup: {
      gap: 6,
    },
    fieldLabel: {
      color: palette.textSecondary,
      fontSize: 13,
      fontFamily: fonts.medium,
      marginLeft: 2,
    },
    input: {
      color: palette.textPrimary,
      fontSize: 15.5,
      fontFamily: fonts.medium,
      backgroundColor: palette.cardNested,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      paddingHorizontal: 16,
      paddingVertical: 13,
    },
    passwordWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: palette.cardNested,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      paddingLeft: 16,
      paddingRight: 10,
    },
    passwordInput: {
      flex: 1,
      color: palette.textPrimary,
      fontSize: 15.5,
      fontFamily: fonts.medium,
      paddingVertical: 13,
    },
    eyeButton: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: palette.cardNested,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.destructive,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    errorText: {
      flex: 1,
      color: palette.destructive,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: fonts.medium,
    },
    primaryButton: {
      height: 48,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    primaryButtonText: {
      color: palette.primaryButtonText,
      fontSize: 15,
      fontFamily: fonts.bold,
    },
    confirmationSheet: {
      paddingHorizontal: 0,
      gap: 0,
    },
    confirmationWrap: {
      width: '100%',
    },
    confirmationTop: {
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingTop: 22,
      paddingBottom: 24,
      gap: 12,
    },
    confirmationIconTile: {
      width: 52,
      height: 52,
      borderRadius: 15,
      backgroundColor: palette.cardNested,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: palette.borderCard,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    confirmationTitle: {
      color: palette.text,
      fontSize: 21,
      fontFamily: fonts.bold,
      letterSpacing: -0.3,
      textAlign: 'center',
    },
    confirmationCopy: {
      alignItems: 'center',
      gap: 3,
    },
    confirmationSubtitle: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: fonts.regular,
      textAlign: 'center',
    },
    confirmationEmail: {
      color: palette.textPrimary,
      fontSize: 14.5,
      lineHeight: 20,
      fontFamily: fonts.semibold,
      textAlign: 'center',
    },
    confirmationDivider: {
      width: '100%',
      height: StyleSheet.hairlineWidth,
      backgroundColor: palette.divider,
    },
    confirmationActions: {
      paddingHorizontal: 20,
      paddingTop: 20,
      gap: 14,
      alignItems: 'center',
    },
    confirmationPrimaryButton: {
      width: '100%',
      height: 52,
      borderRadius: 999,
      backgroundColor: palette.primaryButtonBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resendButton: {
      paddingVertical: 6,
      paddingHorizontal: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resendButtonText: {
      color: palette.textSecondary,
      fontSize: 14.5,
      fontFamily: fonts.medium,
    },
    resendFeedback: {
      color: palette.textMuted,
      fontSize: 12.5,
      fontFamily: fonts.regular,
      textAlign: 'center',
      marginTop: -6,
    },
    pressed: {
      opacity: 0.74,
    },
    disabled: {
      opacity: 0.55,
    },
  });
}
