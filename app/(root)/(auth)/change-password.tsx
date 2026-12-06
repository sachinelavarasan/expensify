import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import OTPTextInput from 'react-native-otp-textinput';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import FormErrorBanner from '@/components/FormErrorBanner';
import AuthLayout from '@/components/auth/AuthLayout';
import AuthHeader from '@/components/auth/AuthHeader';
import AuthButton from '@/components/auth/AuthButton';
import Appear from '@/components/auth/Appear';

import { otpValidation, passwordValidation } from '@/utils/Validation-custom';
import { deviceWidth } from '@/utils/functions';
import { apiClient, getApiErrorMessage } from '@/lib/apiClient';
import { useAuthContext } from '@/contexts/AuthContext';
import AuthLink from '@/components/AuthLink';
import { useThemeContext } from '@/contexts/ThemedContext';
import Input from '@/components/Input';
import { showToast } from '@/components/ToastMessage';

const ChangePassword = () => {
  const [otp, setOtp] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [newPassword, setNewPassword] = useState('');
  const { signIn } = useAuthContext();
  const { colors } = useThemeContext();
  const otpTextInputStyle = {
    ...styles.otpBox,
    color: colors.title,
    backgroundColor: colors.cardBg,
  };

  const router = useRouter();
  const scrollViewRef = useRef<ScrollView>(null);

  const [otpVerifyLoading, setIsOtpVerifyLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(30);

  const handleTextChange = (data: string) => {
    setOtp(data);
  };

  useEffect(() => {
    (async () => {
      const storedEnabled = await AsyncStorage.getItem('current-verify-email');
      if (storedEnabled !== null) setEmail(storedEnabled);
    })();
  }, []);

  useEffect(() => {
    if (resendCooldown === 0) return;
    const timer = setInterval(() => {
      setResendCooldown((seconds) => (seconds <= 1 ? 0 : seconds - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown === 0]);

  const verify = async () => {
    if (!newPassword) return;
    setIsOtpVerifyLoading(true);
    setServerError(null);
    try {
      const response = await apiClient.post('/expensify/auth/reset-password', {
        email,
        code: otp,
        newPassword,
      });
      await signIn(response.data);
      await AsyncStorage.removeItem('current-verify-email');
      router.dismissTo('/(root)/dashboard');
      showToast({
        text1: 'Your account password updated successfully',
        type: 'info',
        position: 'bottom',
        visibilityTime: 3000,
      });
    } catch (err) {
      setServerError(
        getApiErrorMessage(err, 'Verification failed. Please check your code and try again.'),
      );
    } finally {
      setIsOtpVerifyLoading(false);
    }
  };

  const resendCode = async () => {
    setResendLoading(true);
    setServerError(null);
    try {
      await apiClient.post('/expensify/auth/forgot-password', { email });
      showToast({
        text1: 'A new code has been sent to your email',
        type: 'info',
        position: 'bottom',
      });
      setResendCooldown(30);
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Could not resend code'));
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <AuthLayout
      scrollRef={scrollViewRef}
      heroTitle="Check your inbox"
      heroSubtitle="Enter the code we emailed you, then choose a new password.">
      <AuthHeader title="Enter the code" subtitle="We sent a 6-digit code to">
        <Text style={[styles.email, { color: colors.title }]} numberOfLines={1}>
          {email}
        </Text>
      </AuthHeader>
      <Appear index={4} style={styles.form}>
        <FormErrorBanner message={serverError} />
        <View style={styles.otpWrap}>
          <Text style={[styles.fieldLabel, { color: colors.title }]}>Verification code</Text>
          <OTPTextInput
            inputCount={6}
            containerStyle={styles.otpRow}
            textInputStyle={otpTextInputStyle}
            inputCellLength={1}
            tintColor={colors.primary}
            offTintColor={colors.inputBorder}
            keyboardType="numeric"
            autoFocus={true}
            handleTextChange={handleTextChange}></OTPTextInput>
          <AuthLink
            disabled={resendLoading || resendCooldown > 0}
            linkText={
              resendCooldown > 0
                ? `Resend in 0:${String(resendCooldown).padStart(2, '0')}`
                : 'Resend code'
            }
            description="Didn’t get it? "
            onPress={resendCode}
          />
        </View>
        <Input
          variant="field"
          placeholder="8–16 characters"
          label="New password"
          leftIcon="lock-closed-outline"
          isPassword
          onChangeText={setNewPassword}
          onFocus={() => {
            setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
          }}
          value={newPassword}
        />
        <AuthButton
          title={otpVerifyLoading ? 'Resetting…' : 'Reset password'}
          busy={otpVerifyLoading}
          disabled={!otpValidation(otp) || !passwordValidation(newPassword)}
          onPress={verify}
        />
      </Appear>
      <Appear index={5} style={styles.footer}>
        <AuthLink
          disabled={otpVerifyLoading}
          linkText="Use a different email"
          onPress={() => {
            router.replace('/(root)/(auth)/forgot-password');
          }}
        />
      </Appear>
    </AuthLayout>
  );
};

export default ChangePassword;

// 6 boxes across the 24px-padded content width, 8px apart.
const OTP_BOX = Math.min(56, (deviceWidth() - 48 - 5 * 8) / 6);

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  footer: {
    marginTop: 28,
  },
  email: {
    fontSize: 15,
    fontFamily: 'Inter-600',
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  otpWrap: {
    gap: 8,
  },
  otpRow: {
    justifyContent: 'space-between',
  },
  otpBox: {
    width: OTP_BOX,
    height: OTP_BOX + 4,
    borderRadius: 12,
    borderWidth: 1,
    borderBottomWidth: 1,
    margin: 0,
    padding: 0,
    fontSize: 22,
    fontFamily: 'Inter-600',
    textAlign: 'center',
  },
});
