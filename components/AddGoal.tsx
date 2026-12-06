import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';

import Spacer from './Spacer';
import ModalCard from './ModalCard';
import RowInput from './RowInput';
import RowDatePicker from './RowDatePicker';
import AmountCalculator from './AmountCalculator';
import { showToast } from './ToastMessage';
import { useAddGoal, useUpdateGoal } from '@/hooks/useGoals';
import { useThemeContext } from '@/contexts/ThemedContext';
import { getApiErrorMessage } from '@/lib/apiClient';
import { getAppCurrency } from '@/utils/functions';
import { FontSize } from '@/utils/Typography';
import { GOAL_ICONS } from '@/utils/goalProgress';
import { IGoalDetail } from '@/types';

const schema = z.object({
  exp_gl_name: z.string().trim().min(2, { message: 'Name should be minimum 2 characters' }),
  exp_gl_target_amount: z
    .string()
    .refine((val) => /^(\d+)(\.\d{1,2})?$/.test(val) && parseFloat(val) > 0, {
      message: 'Please enter a valid amount',
    }),
  exp_gl_target_date: z.string().optional(),
  exp_gl_icon: z.string(),
  exp_gl_note: z.string().trim().optional(),
});

type GoalFormValues = z.infer<typeof schema>;

const EMPTY: GoalFormValues = {
  exp_gl_name: '',
  exp_gl_target_amount: '',
  exp_gl_target_date: '',
  exp_gl_icon: 'savings',
  exp_gl_note: '',
};

/** Create button + modal, or (with `goal`) an edit icon + modal. */
export default function AddGoal({ goal }: { goal?: IGoalDetail }) {
  const { colors } = useThemeContext();
  const [show, setShow] = useState(false);
  const [calculatorVisible, setCalculatorVisible] = useState(false);
  const { mutateAsync: addGoal, isPending: isAdding } = useAddGoal();
  const { mutateAsync: updateGoal, isPending: isUpdating } = useUpdateGoal();
  const busy = isAdding || isUpdating;

  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
    reset,
  } = useForm<GoalFormValues>({ defaultValues: EMPTY, resolver: zodResolver(schema) });

  const formFromGoal = (g?: IGoalDetail): GoalFormValues =>
    g
      ? {
          exp_gl_name: g.exp_gl_name,
          exp_gl_target_amount: g.exp_gl_target_amount,
          exp_gl_target_date: g.exp_gl_target_date || '',
          exp_gl_icon: g.exp_gl_icon || 'savings',
          exp_gl_note: g.exp_gl_note || '',
        }
      : EMPTY;

  useEffect(() => {
    reset(formFromGoal(goal));
  }, [goal, reset]);

  const open = () => {
    reset(formFromGoal(goal));
    setShow(true);
  };
  const close = () => setShow(false);

  const onSubmit = (data: GoalFormValues) => {
    const body = {
      ...data,
      exp_gl_target_date: data.exp_gl_target_date || null,
      exp_gl_note: data.exp_gl_note || null,
    };
    const request = goal ? updateGoal({ id: goal.exp_gl_id, data: body }) : addGoal(body);

    request
      .then(() => {
        showToast({
          text1: goal ? 'Goal updated' : 'Goal created',
          type: 'success',
          position: 'bottom',
        });
        close();
      })
      .catch((err) => {
        showToast({
          text1: getApiErrorMessage(err, 'Server Error'),
          type: 'error',
          position: 'bottom',
        });
      });
  };

  return (
    <>
      {goal ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit goal"
          onPress={open}
          style={[styles.iconWrapper, { backgroundColor: `${colors.primary}1A` }]}>
          <MaterialCommunityIcons name="circle-edit-outline" size={20} color={colors.primary} />
        </Pressable>
      ) : (
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: colors.primary }]}
          onPress={open}>
          <Text style={[styles.addText, { color: colors.onPrimary }]}>+ New Goal</Text>
        </TouchableOpacity>
      )}

      <ModalCard
        visible={show}
        onClose={close}
        title={goal ? 'Edit Goal' : 'New Goal'}
        closeDisabled={busy}>
        <Controller
          control={control}
          name="exp_gl_icon"
          render={({ field }) => (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
              {GOAL_ICONS.map((icon) => {
                const selected = field.value === icon;
                return (
                  <TouchableOpacity
                    key={icon}
                    accessibilityRole="button"
                    accessibilityLabel={`Icon ${icon}`}
                    accessibilityState={{ selected }}
                    onPress={() => field.onChange(icon)}
                    style={[
                      styles.iconChoice,
                      {
                        backgroundColor: selected ? colors.primary : `${colors.primary}14`,
                      },
                    ]}>
                    <MaterialIcons
                      name={icon}
                      size={20}
                      color={selected ? colors.onPrimary : colors.primary}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        />
        <Spacer height={12} />

        <Controller
          control={control}
          name="exp_gl_name"
          render={({ field }) => (
            <RowInput
              icon={<Text style={[styles.rowGlyph, { color: colors.primary }]}>Aa</Text>}
              label="Goal"
              value={field.value}
              placeholder="e.g. Goa trip, New laptop"
              keyboardType="default"
              autoCapitalize="sentences"
              autoComplete="off"
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              error={errors.exp_gl_name?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="exp_gl_target_amount"
          render={({ field }) => (
            <>
              <RowInput
                icon={
                  <Text style={[styles.rowGlyph, { color: colors.primary }]}>
                    {getAppCurrency()}
                  </Text>
                }
                label="Target"
                value={field.value}
                placeholder="Amount to save"
                keyboardType="numeric"
                onBlur={field.onBlur}
                onChangeText={field.onChange}
                error={errors.exp_gl_target_amount?.message}
                style={{ color: colors.primary, fontSize: FontSize.xxl }}
                cursorColor={colors.primary}
                selectionColor={colors.primary + '40'}
                trailing={
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Open calculator"
                    onPress={() => setCalculatorVisible(true)}
                    hitSlop={10}
                    style={styles.trailingIconBadge}>
                    <Ionicons name="calculator-outline" size={20} color={colors.primary} />
                  </TouchableOpacity>
                }
              />
              <AmountCalculator
                visible={calculatorVisible}
                onClose={() => setCalculatorVisible(false)}
                initialValue={field.value}
                onApply={(value) => {
                  field.onChange(value);
                  setCalculatorVisible(false);
                }}
              />
            </>
          )}
        />
        <Controller
          control={control}
          name="exp_gl_target_date"
          render={({ field }) => (
            <RowDatePicker
              value={field.value}
              onBlur={field.onBlur}
              onChange={(date) => field.onChange(date)}
              label="Target date"
              placeholder="By when? (optional)"
              minimumDate={format(new Date(), 'yyyy-MM-dd')}
              error={errors.exp_gl_target_date?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="exp_gl_note"
          render={({ field }) => (
            <RowInput
              icon={
                <MaterialCommunityIcons name="note-text-outline" size={18} color={colors.primary} />
              }
              label="Note"
              value={field.value ?? ''}
              placeholder="Optional note"
              keyboardType="default"
              autoCapitalize="none"
              autoComplete="off"
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              error={errors.exp_gl_note?.message}
              multiline
              numberOfLines={3}
              isTextBox
              showDivider={false}
            />
          )}
        />
        <Spacer height={20} />
        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: colors.primary },
            (!isDirty || busy) && styles.disable,
          ]}
          onPress={handleSubmit(onSubmit)}
          disabled={!isDirty || busy}>
          {busy ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
              {goal ? 'Update' : 'Create'}
            </Text>
          )}
        </TouchableOpacity>
      </ModalCard>
    </>
  );
}

const styles = StyleSheet.create({
  rowGlyph: { fontSize: FontSize.base, fontFamily: 'Inter-700' },
  trailingIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChoice: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 11,
  },
  buttonText: { fontSize: 16, fontFamily: 'Inter-600' },
  disable: { opacity: 0.6 },
  addButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontSize: 14, fontFamily: 'Inter-600' },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
