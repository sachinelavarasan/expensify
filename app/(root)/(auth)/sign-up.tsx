import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';

import Input from '@/components/Input';
import AuthLink from '@/components/AuthLink';
import FormErrorBanner from '@/components/FormErrorBanner';
import AuthLayout from '@/components/auth/AuthLayout';
import AuthHeader from '@/components/auth/AuthHeader';
import AuthButton from '@/components/auth/AuthButton';
import Appear from '@/components/auth/Appear';
import { AuthHeroChips } from '@/components/auth/AuthHeroExtras';
import PasswordStrength from '@/components/auth/PasswordStrength';

import { apiClient, getApiErrorMessage } from '@/lib/apiClient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const schema = z.object({
  name: z.string().min(3, { message: 'Name should have a minimum 3 characters' }),
  password: z
    .string()
    .min(8, { message: 'Password should have a minimum 8 characters' })
    .max(16, { message: 'Password should have a maximum 16 characters' }),
  email: z.email({ message: 'Invalid email address' }),
});

type SignUpForm = z.infer<typeof schema>;

const Register = () => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    mode: 'onChange',
    defaultValues: {
      name: '',
      password: '',
      email: '',
    },
    resolver: zodResolver(schema),
  });

  const password = useWatch({ control, name: 'password' });

  const register = async (data: SignUpForm) => {
    setIsLoading(true);
    setServerError(null);
    try {
      await apiClient.post('/expensify/auth/signup', data);
      await AsyncStorage.setItem('current-verify-email', data.email);
      setIsLoading(false);
      router.dismissTo('/(root)/(auth)/mobile-verify');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Could not create your account'));
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      heroTitle="Start tracking in a minute"
      heroSubtitle="Budgets, recurring bills and monthly insights in one place."
      heroExtra={<AuthHeroChips />}>
      <AuthHeader title="Create your account" subtitle="It takes less than a minute." />
      <Appear index={4} style={styles.form}>
        <FormErrorBanner message={serverError} />
        <Controller
          control={control}
          render={({ field }) => (
            <Input
              {...field}
              variant="field"
              placeholder="Your full name"
              label="Full name"
              leftIcon="person-outline"
              keyboardType="default"
              autoComplete="off"
              returnKeyType="next"
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              error={errors.name?.message}
            />
          )}
          name="name"
        />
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
        <View>
          <Controller
            control={control}
            render={({ field }) => (
              <Input
                {...field}
                variant="field"
                placeholder="8–16 characters"
                label="Password"
                leftIcon="lock-closed-outline"
                isPassword
                enableAutofill
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="go"
                onSubmitEditing={handleSubmit(register)}
                onBlur={field.onBlur}
                onChangeText={field.onChange}
                error={errors.password?.message}
              />
            )}
            name="password"
          />
          {password ? (
            <View style={{ marginTop: 4 }}>
              <PasswordStrength password={password} />
            </View>
          ) : null}
        </View>
        <AuthButton
          title={isLoading ? 'Creating account…' : 'Create account'}
          busy={isLoading}
          onPress={handleSubmit(register)}
        />
      </Appear>
      <Appear index={5} style={styles.footer}>
        <AuthLink
          disabled={isLoading}
          linkText="Sign in"
          description="Already have an account? "
          onPress={() => {
            router.replace('/login');
          }}
        />
      </Appear>
    </AuthLayout>
  );
};

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  footer: {
    marginTop: 28,
  },
});

export default Register;
