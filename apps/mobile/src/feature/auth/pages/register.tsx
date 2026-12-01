import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/hooks/use-theme';
import { Colors, Fonts, MaxContentWidth, Rounded, Spacing } from '@/constants/theme';
import { PrimaryGradientBackdrop } from '@/components/primary-gradient-backdrop';
import { useRegister } from '@/feature/auth/hooks/use-register';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEAL_ACCENT = '#5EEAD4';

type FormErrors = Partial<Record<'email' | 'password' | 'fullName' | 'phone', string>>;

export default function RegisterScreen() {
  const router = useRouter();
  const registerMutation = useRegister();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string>();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const scrollViewRef = useRef<ScrollView>(null);
  const heroHeightRef = useRef(0);
  const inputOffsetsRef = useRef<Partial<Record<keyof FormErrors, number>>>({});
  const focusScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard?.addListener?.(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard?.addListener?.(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub?.remove?.();
      hideSub?.remove?.();
      if (focusScrollTimerRef.current) {
        clearTimeout(focusScrollTimerRef.current);
      }
    };
  }, []);

  const handleInputFocus = (field: keyof FormErrors) => {
    const fieldOffset = Math.max(0, (inputOffsetsRef.current[field] ?? 0) - 20);
    const targetY = Math.max(0, heroHeightRef.current - insets.top - Spacing.two + fieldOffset);
    if (focusScrollTimerRef.current) {
      clearTimeout(focusScrollTimerRef.current);
    }
    focusScrollTimerRef.current = setTimeout(() => {
      focusScrollTimerRef.current = null;
      scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
    }, 60);
  };

  const isSubmitting = registerMutation.isPending;
  const displayedError = formError ?? registerMutation.error?.message;

  const clearFieldError = (field: keyof FormErrors) => {
    if (!isSubmitting) registerMutation.reset();
    setFormError(undefined);
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleRegister = async () => {
    if (isSubmitting) return;

    const nextErrors: FormErrors = {
      fullName: fullName.trim() ? undefined : 'Nhập họ và tên của bạn.',
      email: EMAIL_PATTERN.test(email.trim()) ? undefined : 'Nhập địa chỉ email hợp lệ.',
      phone: phone.trim() ? undefined : 'Nhập số điện thoại của bạn.',
      password: password.length >= 8 ? undefined : 'Mật khẩu tối thiểu 8 ký tự.',
    };
    setErrors(nextErrors);

    if (Object.values(nextErrors).some(Boolean)) return;

    setFormError(undefined);
    try {
      await registerMutation.mutateAsync({ email: email.trim(), password, fullName: fullName.trim(), phone: phone.trim() });
      router.replace({ pathname: '/login', params: { registered: 'true' } });
    } catch {
      // The mutation exposes backend and connection errors to the form.
    }
  };

  const handleGoogleSignUp = () => {
    setFormError('Đăng ký Google hiện chưa khả dụng trên ứng dụng di động.');
  };

  return (
    <View style={styles.screenContainer}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
        style={styles.keyboardView}
      >
        <ScrollView
          ref={scrollViewRef}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          bounces={false}
          contentContainerStyle={[
            styles.scrollContent,
            keyboardHeight > 0 ? { paddingBottom: Math.min(keyboardHeight, 140) } : null,
          ]}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Hero Themed Section */}
          <View
            onLayout={(e) => {
              heroHeightRef.current = e.nativeEvent.layout.height;
            }}
            style={styles.heroSection}
          >
            <PrimaryGradientBackdrop showGradient={false} testIDPrefix="register" />

            <SafeAreaView edges={['top']} style={styles.heroSafeArea}>
              <View style={styles.heroHeader}>
                <Text style={styles.heroGreeting}>SignTrustMap</Text>
                <Text style={styles.heroHeadline}>
                  Cùng nhau trở thành một {' '}
                  <Text style={styles.heroHeadlineAccent}>SignTrustMapper</Text>
                  {'\n'}để xây dựng một nền tảng đáng tin cậy.
                </Text>
              </View>
            </SafeAreaView>
          </View>

          {/* Bottom Card Section */}
          <View style={styles.bottomCardContainer}>
            <View
              style={[
                styles.bottomCard,
                { paddingBottom: Math.max(Spacing.five, insets.bottom + 16) },
              ]}
            >
              {/* Form Title & Subtitle */}
              <View style={styles.titleArea}>
                <Text style={styles.cardTitle}>Đăng ký</Text>
                <View style={styles.subtitleRow}>
                  <Text style={styles.subtitleMuted}>Đã có tài khoản?</Text>
                  <Pressable
                    accessibilityLabel="Đăng nhập"
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => router.replace('/login')}
                  >
                    <Text style={styles.subtitleLink}> Đăng nhập</Text>
                  </Pressable>
                </View>
              </View>

              {/* Form Inputs */}
              <View style={styles.formGroup}>
                {/* Full Name Field */}
                <View
                  onLayout={(e) => {
                    inputOffsetsRef.current.fullName = e.nativeEvent.layout.y;
                  }}
                  style={styles.inputWrapper}
                >
                  <View
                    style={[
                      styles.inputPill,
                      errors.fullName ? styles.inputPillError : null,
                    ]}
                  >
                    <Ionicons
                      color="#94A3B8"
                      name="person-outline"
                      size={20}
                      style={styles.inputLeadingIcon}
                    />
                    <TextInput
                      autoCapitalize="words"
                      autoCorrect={false}
                      onFocus={() => handleInputFocus('fullName')}
                      placeholder="Họ và tên của bạn"
                      placeholderTextColor="#94A3B8"
                      style={styles.textInput}
                      value={fullName}
                      onChangeText={(val) => {
                        setFullName(val);
                        clearFieldError('fullName');
                      }}
                    />
                  </View>
                  {errors.fullName ? (
                    <Text accessibilityRole="alert" style={styles.errorText}>
                      {errors.fullName}
                    </Text>
                  ) : null}
                </View>

                {/* Email Field */}
                <View
                  onLayout={(e) => {
                    inputOffsetsRef.current.email = e.nativeEvent.layout.y;
                  }}
                  style={styles.inputWrapper}
                >
                  <View
                    style={[
                      styles.inputPill,
                      errors.email ? styles.inputPillError : null,
                    ]}
                  >
                    <Ionicons
                      color="#94A3B8"
                      name="mail-outline"
                      size={20}
                      style={styles.inputLeadingIcon}
                    />
                    <TextInput
                      autoCapitalize="none"
                      autoComplete="email"
                      autoCorrect={false}
                      keyboardType="email-address"
                      onFocus={() => handleInputFocus('email')}
                      placeholder="you@example.com"
                      placeholderTextColor="#94A3B8"
                      style={styles.textInput}
                      value={email}
                      onChangeText={(val) => {
                        setEmail(val);
                        clearFieldError('email');
                      }}
                    />
                  </View>
                  {errors.email ? (
                    <Text accessibilityRole="alert" style={styles.errorText}>
                      {errors.email}
                    </Text>
                  ) : null}
                </View>

                {/* Phone Field */}
                <View
                  onLayout={(e) => {
                    inputOffsetsRef.current.phone = e.nativeEvent.layout.y;
                  }}
                  style={styles.inputWrapper}
                >
                  <View
                    style={[
                      styles.inputPill,
                      errors.phone ? styles.inputPillError : null,
                    ]}
                  >
                    <Ionicons
                      color="#94A3B8"
                      name="call-outline"
                      size={20}
                      style={styles.inputLeadingIcon}
                    />
                    <TextInput
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="phone-pad"
                      onFocus={() => handleInputFocus('phone')}
                      placeholder="Số điện thoại của bạn"
                      placeholderTextColor="#94A3B8"
                      style={styles.textInput}
                      value={phone}
                      onChangeText={(val) => {
                        setPhone(val);
                        clearFieldError('phone');
                      }}
                    />
                  </View>
                  {errors.phone ? (
                    <Text accessibilityRole="alert" style={styles.errorText}>
                      {errors.phone}
                    </Text>
                  ) : null}
                </View>

                {/* Password Field */}
                <View
                  onLayout={(e) => {
                    inputOffsetsRef.current.password = e.nativeEvent.layout.y;
                  }}
                  style={styles.inputWrapper}
                >
                  <View
                    style={[
                      styles.inputPill,
                      errors.password ? styles.inputPillError : null,
                    ]}
                  >
                    <Ionicons
                      color="#94A3B8"
                      name="lock-closed-outline"
                      size={20}
                      style={styles.inputLeadingIcon}
                    />
                    <TextInput
                      autoCapitalize="none"
                      autoComplete="password"
                      autoCorrect={false}
                      onFocus={() => handleInputFocus('password')}
                      placeholder="Tối thiểu 8 ký tự"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry={!showPassword}
                      style={styles.textInput}
                      value={password}
                      onChangeText={(val) => {
                        setPassword(val);
                        clearFieldError('password');
                      }}
                    />
                    <Pressable
                      accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      accessibilityRole="button"
                      hitSlop={8}
                      onPress={() => setShowPassword((prev) => !prev)}
                      style={styles.eyeIconButton}
                    >
                      <Ionicons
                        color="#94A3B8"
                        name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                        size={20}
                      />
                    </Pressable>
                  </View>
                  {errors.password ? (
                    <Text accessibilityRole="alert" style={styles.errorText}>
                      {errors.password}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* Global Error Banner */}
              {displayedError ? (
                <View style={styles.errorBanner}>
                  <Ionicons color="#DC2626" name="alert-circle-outline" size={18} />
                  <Text accessibilityRole="alert" style={styles.errorBannerText}>
                    {displayedError}
                  </Text>
                </View>
              ) : null}

              {/* Main Submit Button */}
              <Pressable
                accessibilityLabel="Tạo tài khoản"
                accessibilityRole="button"
                disabled={isSubmitting}
                onPress={handleRegister}
                style={({ pressed }) => [
                  styles.submitButton,
                  isSubmitting && styles.submitButtonDisabled,
                  pressed && styles.submitButtonPressed,
                ]}
              >
                <Text style={styles.submitButtonText}>
                  {isSubmitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
                </Text>
              </Pressable>

              {/* Divider */}
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>Hoặc tiếp tục với</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Social Login Button (Google only, Apple removed) */}
              <Pressable
                accessibilityLabel="Đăng ký với Google"
                accessibilityRole="button"
                onPress={handleGoogleSignUp}
                style={({ pressed }) => [
                  styles.socialButton,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Image
                  accessibilityIgnoresInvertColors
                  source={require('../../../../assets/brand/google-g.png')}
                  style={styles.googleIcon}
                />
                <Text style={styles.socialButtonText}>Google</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },

  /* Hero Section */
  heroSection: {
    backgroundColor: Colors.primary,
    position: 'relative',
    overflow: 'hidden',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  heroSafeArea: {
    paddingTop: Platform.OS === 'android' ? 8 : 4,
  },
  heroHeader: {
    gap: 6,
  },
  heroGreeting: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.8)',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontFamily: Fonts.sans,
  },
  heroHeadline: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 30,
    fontFamily: Fonts.sans,
  },
  heroHeadlineAccent: {
    color: TEAL_ACCENT,
    fontWeight: '800',
  },

  /* Bottom White Card */
  bottomCardContainer: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  bottomCard: {
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three + 4,
    paddingBottom: Spacing.five,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 8,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },

  /* Title Area */
  titleArea: {
    alignItems: 'center',
    marginBottom: Spacing.three,
    gap: 6,
  },
  cardTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: Fonts.sans,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  subtitleMuted: {
    fontSize: 14,
    color: '#64748B',
    fontFamily: Fonts.sans,
  },
  subtitleLink: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
    fontFamily: Fonts.sans,
  },

  /* Form Elements */
  formGroup: {
    gap: Spacing.two,
  },
  inputWrapper: {
    gap: 4,
  },
  inputPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    backgroundColor: '#F8FAFC',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: Spacing.three,
  },
  inputPillError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  inputLeadingIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
    fontFamily: Fonts.sans,
    paddingVertical: 0,
  },
  eyeIconButton: {
    padding: 6,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    paddingLeft: Spacing.two,
    fontFamily: Fonts.sans,
  },

  /* Options Row */
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  rememberMeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rememberMeText: {
    fontSize: 13,
    color: '#64748B',
    fontFamily: Fonts.sans,
  },

  /* Error Banner */
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Rounded.md,
    padding: Spacing.two,
    gap: 8,
    marginTop: Spacing.one,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#DC2626',
    fontFamily: Fonts.sans,
  },

  /* Submit Button */
  submitButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.three,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: Fonts.sans,
  },

  /* Divider */
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginVertical: Spacing.three,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 13,
    color: '#94A3B8',
    fontFamily: Fonts.sans,
  },

  /* Social Button */
  socialButton: {
    height: 50,
    borderRadius: 25,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleIcon: {
    width: 20,
    height: 20,
  },
  socialButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
    fontFamily: Fonts.sans,
  },
});
