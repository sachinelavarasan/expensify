import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import AuthLink from '@/components/AuthLink';
import Input from '@/components/Input';
import FormErrorBanner from '@/components/FormErrorBanner';
import AuthLayout from '@/components/auth/AuthLayout';
import AuthHeader from '@/components/auth/AuthHeader';
import AuthButton from '@/components/auth/AuthButton';
import Appear from '@/components/auth/Appear';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Controller, useForm } from 'react-hook-form';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { showToast } from '@/components/ToastMessage';
import { apiClient, getApiErrorMessage } from '@/lib/apiClient';

const schema = z.object({
  email: z.email({ message: 'Invalid email address' }),
});

type ForgotPasswordForm = z.infer<typeof schema>;

export default function ForgotPasswordScreen() {
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm({
    defaultValues: {
      email: '',
    },
    resolver: zodResolver(schema),
  });

  const onResetPasswordPress = async (data: ForgotPasswordForm) => {
    setIsLoading(true);
    setServerError(null);
    try {
      await apiClient.post('/expensify/auth/forgot-password', { email: data.email });
      setIsLoading(false);
      showToast({
        text1: 'Your reset password request sent successfully',
        type: 'info',
        position: 'bottom',
        visibilityTime: 3000,
      });
      await AsyncStorage.setItem('current-verify-email', data.email);
      router.dismissTo('/(root)/(auth)/change-password');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Could not send reset code'));
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      heroTitle="Forgot your password?"
      heroSubtitle="We’ll email you a 6-digit code to set a new one.">
      <AuthHeader title="Reset password" subtitle="Enter the email on your account." />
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
              autoComplete="off"
              returnKeyType="go"
              onSubmitEditing={handleSubmit(onResetPasswordPress)}
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              error={errors.email?.message}
            />
          )}
          name="email"
        />
        <AuthButton
          title={isLoading ? 'Sending code…' : 'Send reset code'}
          busy={isLoading}
          disabled={!isValid}
          onPress={handleSubmit(onResetPasswordPress)}
        />
      </Appear>
      <Appear index={5} style={styles.footer}>
        <AuthLink
          disabled={isLoading}
          linkText="Sign in"
          description="Remembered it? "
          onPress={() => {
            router.replace('/login');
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
});
