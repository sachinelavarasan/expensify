import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import ModalCard from '@/components/ModalCard';
import PinPad from '@/components/PinPad';
import { showToast } from '@/components/ToastMessage';
import { useAppLock } from '@/contexts/AppLockContext';
import { useThemeContext } from '@/contexts/ThemedContext';
import { PIN_LENGTH } from '@/lib/appLock';
import { FontSize } from '@/utils/Typography';

export type PinSetupMode = 'enable' | 'change' | 'disable';
type Step = 'current' | 'new' | 'confirm';

interface Props {
  mode: PinSetupMode | null;
  onClose: () => void;
}

const TITLES: Record<PinSetupMode, string> = {
  enable: 'Set up app lock',
  change: 'Change PIN',
  disable: 'Turn off app lock',
};

const PROMPTS: Record<Step, string> = {
  current: 'Enter your current PIN',
  new: `Choose a ${PIN_LENGTH}-digit PIN`,
  confirm: 'Enter it again to confirm',
};

/**
 * enable:  new -> confirm
 * change:  current -> new -> confirm
 * disable: current
 */
export default function PinSetupModal({ mode, onClose }: Props) {
  return (
    <ModalCard visible={!!mode} onClose={onClose} title={mode ? TITLES[mode] : ''}>
      {/* Mounted per opening, so every flow starts from a clean state. */}
      {mode && <PinSetupFlow mode={mode} onClose={onClose} />}
    </ModalCard>
  );
}

function PinSetupFlow({ mode, onClose }: { mode: PinSetupMode; onClose: () => void }) {
  const { colors } = useThemeContext();
  const { verifyPin, enable, disable } = useAppLock();
  const [step, setStep] = useState<Step>(mode === 'enable' ? 'new' : 'current');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fail = (msg: string) => {
    setError(msg);
    setErrorKey((k) => k + 1);
    setPin('');
  };

  const goTo = (next: Step) => {
    setError(null);
    setPin('');
    setStep(next);
  };

  const handleComplete = async (entered: string) => {
    setBusy(true);
    try {
      if (step === 'current') {
        if (!(await verifyPin(entered))) return fail('Wrong PIN');
        if (mode === 'disable') {
          await disable();
          showToast({ text1: 'App lock turned off', type: 'success', position: 'bottom' });
          return onClose();
        }
        goTo('new');
      } else if (step === 'new') {
        setFirstPin(entered);
        goTo('confirm');
      } else {
        if (entered !== firstPin) {
          setFirstPin('');
          setStep('new');
          return fail('PINs didn’t match, try again');
        }
        await enable(entered);
        showToast({
          text1: mode === 'enable' ? 'App lock is on' : 'PIN changed',
          type: 'success',
          position: 'bottom',
        });
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Text style={[styles.prompt, { color: colors.title }]}>{PROMPTS[step]}</Text>
      <Text style={[styles.error, { color: colors.expense }]}>{error ?? ' '}</Text>
      <PinPad
        value={pin}
        onChange={setPin}
        onComplete={handleComplete}
        errorKey={errorKey}
        disabled={busy}
      />
    </>
  );
}

const styles = StyleSheet.create({
  prompt: { fontSize: FontSize.base, fontFamily: 'Inter-600', textAlign: 'center' },
  error: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
});
