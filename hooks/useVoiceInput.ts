import { useCallback, useEffect, useRef, useState } from 'react';

import { getSpeechModule } from '@/lib/speechRecognition';

type Subscription = { remove: () => void };

const ERROR_MESSAGES: Record<string, string> = {
  'no-speech': "Didn't catch that. Tap the mic and try again.",
  'speech-timeout': "Didn't catch that. Tap the mic and try again.",
  'not-allowed': 'Microphone permission is needed to add by voice.',
  'service-not-allowed': 'Speech recognition is turned off on this device.',
  'language-not-supported': "Your phone's speech recognition doesn't support this language.",
  network: 'Speech recognition needs an internet connection.',
  busy: 'The microphone is busy. Try again in a moment.',
};
const GENERIC_ERROR = "Voice input didn't work. Try again or type it instead.";

/**
 * Speech -> text using the phone's own speech recognition (no audio is sent
 * to our server, no AI call). The transcript only fills the text box; the
 * user still submits it, so a misheard sentence never costs a parse call.
 * `available` is false on builds without the native module.
 */
export function useVoiceInput(onTranscript: (text: string) => void) {
  const speech = getSpeechModule();
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState('');
  const subsRef = useRef<Subscription[]>([]);
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const cleanup = useCallback(() => {
    subsRef.current.forEach((s) => s.remove());
    subsRef.current = [];
  }, []);

  useEffect(
    () => () => {
      if (subsRef.current.length) speech?.abort();
      cleanup();
    },
    [speech, cleanup],
  );

  const start = useCallback(async () => {
    if (!speech || isListening) return;
    setError('');
    try {
      if (!speech.isRecognitionAvailable()) {
        setError("Speech recognition isn't available on this device.");
        return;
      }
      const permission = await speech.requestPermissionsAsync();
      if (!permission.granted) {
        setError(ERROR_MESSAGES['not-allowed']);
        return;
      }

      cleanup();
      subsRef.current = [
        speech.addListener('result', (event) => {
          const text = event.results[0]?.transcript?.trim();
          if (text) onTranscriptRef.current(text);
        }),
        speech.addListener('error', (event) => {
          if (event.error !== 'aborted') {
            setError(ERROR_MESSAGES[event.error] ?? GENERIC_ERROR);
          }
        }),
        speech.addListener('end', () => {
          setIsListening(false);
          cleanup();
        }),
      ];

      setIsListening(true);
      speech.start({
        lang: 'en-IN',
        interimResults: true,
        continuous: false,
      });
    } catch {
      cleanup();
      setIsListening(false);
      setError(GENERIC_ERROR);
    }
  }, [speech, isListening, cleanup]);

  const stop = useCallback(() => {
    speech?.stop();
  }, [speech]);

  return {
    available: !!speech,
    isListening,
    error,
    clearError: () => setError(''),
    start,
    stop,
  };
}
