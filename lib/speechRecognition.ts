import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type SpeechModule = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

let cached: SpeechModule | null | undefined;

/**
 * expo-speech-recognition resolves its native module at *import* time with
 * requireNativeModule, which throws on any binary built before it was added
 * (an OTA update landing on an older build). So never import it statically -
 * load it through here, which returns null (voice input hidden) when the
 * native module isn't in this build, instead of crashing the app.
 */
export function getSpeechModule(): SpeechModule | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS === 'web') return cached;
  try {
    if (requireOptionalNativeModule('ExpoSpeechRecognition')) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cached = (require('expo-speech-recognition') as typeof import('expo-speech-recognition'))
        .ExpoSpeechRecognitionModule;
    }
  } catch {
    cached = null;
  }
  return cached;
}
