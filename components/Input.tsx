import React, { useState, forwardRef } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '@/contexts/ThemedContext';

interface ExtraInputProps {
  label?: string;
  borderLess?: boolean;
  isTextBox?: boolean;
  isPassword?: boolean;
  error?: string | null;
  isTitle?: boolean;
  isRequired?: boolean;
  enableAutofill?: boolean;
  rightIcon?: React.ReactNode;
  // Drops the field's own bordered/background box in favor of sitting
  // directly on whatever container it's placed in - for use inside an
  // already-bordered card, where a box-in-a-box look would be redundant.
  flat?: boolean;
  // Tints the field's fill/border with colors.primary instead of the
  // neutral inputColor/inputBorder pair - opt-in so every other screen's
  // fields are unaffected.
  tint?: boolean;
  // Fixes the field to an exact height instead of letting paddingVertical
  // drive it - opt-in so existing screens keep their current sizing.
  height?: number;
  // 'field': labelled 52px rounded box, focus/error border, error text in
  // flow under the field, and a "Show password" text toggle. Opt-in (auth
  // screens), so every other screen keeps its current look.
  variant?: 'default' | 'field';
  // field variant only: leading Ionicon (tinted primary while focused) and
  // a node at the right end of the label row (e.g. a "Forgot?" link).
  leftIcon?: React.ComponentProps<typeof Ionicons>['name'];
  labelRight?: React.ReactNode;
}

const Input = forwardRef(function MyInput(
  props: ExtraInputProps & TextInputProps,
  ref: React.Ref<TextInput>,
) {
  const { colors } = useThemeContext();
  const [inputHeight, setInputHeight] = useState(0);
  const {
    label,
    borderLess,
    isTextBox,
    isPassword,
    error,
    isTitle,
    editable = true,
    isRequired = false,
    enableAutofill = false,
    rightIcon,
    flat = false,
    tint = false,
    height,
    onFocus,
    onBlur,
    autoComplete,
    variant = 'default',
    leftIcon,
    labelRight,
    ...otherProps
  } = props;
  const fieldBg = tint ? `${colors.primary}09` : colors.inputColor;
  const fieldBorder = tint ? `${colors.primary}66` : colors.inputBorder;
  const [show, setShow] = useState(false);
  const [focused, setFocused] = useState(false);

  if (variant === 'field') {
    return (
      <View style={styles.fieldWrap}>
        {label || labelRight ? (
          <View style={styles.fieldLabelRow}>
            <Text style={[styles.fieldLabel, { color: colors.title }]}>{label}</Text>
            {labelRight}
          </View>
        ) : null}
        <View
          style={[
            styles.fieldBox,
            {
              backgroundColor: colors.cardBg,
              borderColor: error ? colors.expense : focused ? colors.primary : colors.inputBorder,
            },
            !editable ? { opacity: 0.7 } : null,
          ]}>
          {leftIcon ? (
            <Ionicons
              name={leftIcon}
              size={18}
              color={error ? colors.expense : focused ? colors.primary : colors.lighterTitle}
              style={styles.fieldLeftIcon}
            />
          ) : null}
          <TextInput
            ref={ref}
            accessibilityLabel={label}
            {...otherProps}
            style={[styles.fieldInput, { color: colors.text }, leftIcon ? { paddingLeft: 10 } : null]}
            secureTextEntry={isPassword && !show}
            autoCorrect={false}
            autoComplete={enableAutofill ? autoComplete : 'off'}
            importantForAutofill={enableAutofill ? 'yes' : 'no'}
            autoCapitalize="none"
            spellCheck={false}
            placeholderTextColor={colors.inputPlaceholder}
            selectionColor={colors.primary + '40'}
            cursorColor={colors.primary}
            editable={editable}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
          />
          {rightIcon}
        </View>
        {error ? (
          <View style={styles.fieldErrorRow} accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle" size={14} color={colors.expense} />
            <Text style={[styles.fieldError, { color: colors.expense }]}>{error}</Text>
          </View>
        ) : null}
        {isPassword ? (
          <TouchableOpacity
            onPress={() => setShow((state) => !state)}
            accessibilityRole="button"
            hitSlop={8}
            style={styles.fieldToggle}>
            <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={16} color={colors.description} />
            <Text style={[styles.fieldToggleText, { color: colors.description }]}>
              {show ? 'Hide password' : 'Show password'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <View
      style={{ position: 'relative' }}
      onLayout={(e) => setInputHeight(e.nativeEvent.layout.height)}>
      {label ? (
        <View style={{ display: 'flex', flexDirection: 'row' }}>
          <Text style={[styles.label, { color: colors.title }]}>{label}</Text>
          {/* {isRequired ? (
            <View style={{ marginLeft: 5, marginTop: 5 }}>
              <Image
                source={require('@/assets/icons/required.png')}
                style={{ width: 8, height: 8 }}
              />
            </View>
          ) : null} */}
        </View>
      ) : null}
      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.background,
          },
          borderLess ? [styles.borderNone, { backgroundColor: fieldBg }] : null,
          !editable ? { opacity: 0.7 } : null,
        ]}>
        <View
          style={[
            styles.innerView,
            flat
              ? { borderWidth: 0, backgroundColor: 'transparent' }
              : {
                  borderColor: error
                    ? colors.expense
                    : focused
                      ? colors.borderSelected
                      : fieldBorder,
                  backgroundColor: fieldBg,
                  borderRadius: 8,
                  borderWidth: 1,
                },
            height ? { height } : null,
          ]}>
          <TextInput
            ref={ref}
            {...otherProps}
            style={[
              styles.input,
              {
                color: colors.text,
              },
              isTitle ? styles.titleText : null,
              isTextBox ? styles.textBox : null,
              flat ? styles.inputFlat : null,
              height ? { paddingVertical: 0 } : null,
            ]}
            secureTextEntry={isPassword && !show}
            autoCorrect={false}
            autoComplete={enableAutofill ? autoComplete : 'off'}
            importantForAutofill={enableAutofill ? 'yes' : 'no'}
            selectTextOnFocus={false}
            autoCapitalize="none"
            spellCheck={false}
            placeholderTextColor={colors.inputPlaceholder}
            selectionColor={colors.primary + '40'}
            cursorColor={colors.secondary}
            editable={editable}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
          />
          {isPassword ? (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={show ? "Hide password" : "Show password"} onPress={() => setShow((state) => !state)}>
              {show ? (
                <Ionicons
                  style={styles.inputIconPassword}
                  name="eye"
                  color={colors.lighterTitle}
                  size={18}
                />
              ) : (
                <Ionicons
                  style={styles.inputIconPassword}
                  name="eye-off"
                  color={colors.lighterTitle}
                  size={18}
                />
              )}
            </TouchableOpacity>
          ) : null}
          {rightIcon}
        </View>
      </View>
      {error ? (
        <Text style={[styles.error, { top: inputHeight + 0, color: colors.expense }]}>{error}</Text>
      ) : null}
    </View>
  );
});

export default Input;

const styles = StyleSheet.create({
  fieldWrap: {
    gap: 6,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLeftIcon: {
    marginLeft: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 52,
  },
  fieldInput: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 0,
    fontSize: 16,
    fontFamily: 'Inter-400',
  },
  fieldErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fieldError: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Inter-500',
  },
  fieldToggle: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 2,
  },
  fieldToggleText: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  inputContainer: {
    marginBottom: 0,
  },
  textBox: {
    height: 130,
    paddingVertical: Platform.OS === 'android' ? 12 : 16,
    paddingHorizontal: 20,
    textAlignVertical: 'top',
  },
  innerView: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'android' ? 8 : 16,
    fontSize: 16,
    fontFamily: 'Inter-400',
    paddingHorizontal: 20,
  },
  label: {
    fontSize: 12,
    marginBottom: 6,
    fontFamily: 'Inter-500',
  },
  error: {
    fontSize: 12,
    position: 'absolute',
    fontFamily: 'Inter-300',
    letterSpacing: 0.5,
  },
  inputIconPassword: {
    height: 20,
    width: 20,
    marginRight: 12,
  },
  borderNone: {
    borderWidth: 0,
    borderRadius: 6,
  },
  inputFlat: {
    paddingHorizontal: 0,
  },
  titleText: {
    fontSize: 15,
    fontFamily: 'Inter-500',
  },
});
