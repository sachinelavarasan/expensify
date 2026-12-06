import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import AsyncStorage from '@react-native-async-storage/async-storage';

import Input from '@/components/Input';
import FormErrorBanner from '@/components/FormErrorBanner';
import AuthLayout from '@/components/auth/AuthLayout';
import AuthHeader from '@/components/auth/AuthHeader';
import AuthButton from '@/components/auth/AuthButton';
import Appear from '@/components/auth/Appear';
import { AuthHeroPeek } from '@/components/auth/AuthHeroExtras';
import { useThemeContext } from '@/contexts/ThemedContext';

import AuthLink from '@/components/AuthLink';
import { apiClient, getApiErrorCode, getApiErrorMessage } from '@/lib/apiClient';
import { useAuthContext } from '@/contexts/AuthContext';
import { showToast } from '@/components/ToastMessage';

const schema = z.object({
  email: z.email({ message: 'Invalid email address' }),
  password: z.string().min(1, { message: 'Password is required' }),
});

type SignInForm = z.infer<typeof schema>;

export default function SignIn() {
  const router = useRouter();
  const { signIn } = useAuthContext();
  const { colors } = useThemeContext();
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    defaultValues: {
      email: '',
      password: '',
    },
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: SignInForm) => {
    setIsLoading(true);
    setServerError(null);
    try {
      const response = await apiClient.post('/expensify/auth/login', data);
      await signIn(response.data);
      reset();
      router.dismissTo('/(root)/dashboard');
    } catch (err) {
      const errorCode = getApiErrorCode(err);
      if (errorCode === 'PASSWORD_SETUP_REQUIRED') {
        try {
          await apiClient.post('/expensify/auth/forgot-password', { email: data.email });
          await AsyncStorage.setItem('current-verify-email', data.email);
          showToast({
            text1: 'Please check your email to set a new password for your account',
            type: 'info',
            position: 'bottom',
            visibilityTime: 4000,
          });
          router.dismissTo('/(root)/(auth)/change-password');
        } catch (sendErr) {
          setServerError(getApiErrorMessage(sendErr));
        }
      } else if (errorCode === 'EMAIL_NOT_VERIFIED') {
        try {
          await apiClient.post('/expensify/auth/resend-otp', {
            email: data.email,
            purpose: 'signup_verify',
          });
          await AsyncStorage.setItem('current-verify-email', data.email);
          showToast({
            text1: 'Please verify your email to continue',
            type: 'info',
            position: 'bottom',
            visibilityTime: 4000,
          });
          router.dismissTo('/(root)/(auth)/mobile-verify');
        } catch (sendErr) {
          setServerError(getApiErrorMessage(sendErr));
        }
      } else {
        setServerError(getApiErrorMessage(err, 'Invalid email or password'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      heroTitle="Welcome back"
      heroSubtitle="Your accounts, budgets and bills, right where you left them."
      heroExtra={<AuthHeroPeek />}>
      <AuthHeader title="Sign in" subtitle="Use the email you registered with." />
      <Appear index={4} style={styles.form}>
        <FormErrorBanner message={serverError} />
        <Controller
          control={control}
          render={({ field }) => (
            <Input
              {...field}
              variant="field"
              placeholder="you@example.com"
              label="Email address"
              leftIcon="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
              enableAutofill
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              error={errors.email?.message}
            />
          )}
          name="email"
        />
        <Controller
          control={control}
          render={({ field }) => (
            <Input
              {...field}
              variant="field"
              placeholder="Your password"
              label="Password"
              leftIcon="lock-closed-outline"
              labelRight={
                <TouchableOpacity
                  disabled={isLoading}
                  hitSlop={10}
                  accessibilityRole="link"
                  onPress={() => {
                    router.replace('/forgot-password');
                  }}>
                  <Text style={[styles.forgot, { color: colors.primary }]}>Forgot?</Text>
                </TouchableOpacity>
              }
              autoCapitalize="none"
              isPassword
              enableAutofill
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={handleSubmit(onSubmit)}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              error={errors.password?.message}
            />
          )}
          name="password"
        />
        <AuthButton
          title={isLoading ? 'Signing in…' : 'Sign in'}
          busy={isLoading}
          onPress={handleSubmit(onSubmit)}
        />
      </Appear>
      <Appear index={5} style={styles.footer}>
        <AuthLink
          disabled={isLoading}
          linkText="Create an account"
          description="New to Expensify? "
          onPress={() => {
            router.replace('/sign-up');
          }}
        />
      </Appear>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  footer: {
    marginTop: 28,
  },
  forgot: {
    fontSize: 13,
    fontFamily: 'Inter-500',
  },
});
