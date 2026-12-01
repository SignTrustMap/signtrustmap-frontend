import * as Speech from 'expo-speech';

export type SpeakOptions = {
  language?: string;
  pitch?: number;
  rate?: number;
  onDone?: () => void;
  onError?: (error: Error) => void;
};

type QueuedUtterance = {
  text: string;
  options?: SpeakOptions;
};

let isSpeechServiceEnabled = true;
const unsupportedLanguages = new Set<string>();
let isWarmedUp = false;
const speechQueue: QueuedUtterance[] = [];
let currentUtterance: QueuedUtterance | null = null;
let utteranceToken = 0;

function clearQueueAndStop() {
  utteranceToken += 1;
  speechQueue.length = 0;
  currentUtterance = null;
  try {
    Speech.stop();
  } catch {
    // Ignore
  }
}

function advanceQueue(token: number) {
  if (token !== utteranceToken) return;
  currentUtterance = null;
  playNextInQueue();
}

function playNextInQueue() {
  if (!isSpeechServiceEnabled || currentUtterance || speechQueue.length === 0) {
    return;
  }

  const next = speechQueue.shift()!;
  currentUtterance = next;
  const token = ++utteranceToken;

  const { text, options } = next;
  const pitch = options?.pitch ?? 1.0;
  const rate = options?.rate ?? 0.95;

  const requestedLanguage =
    options?.language && !unsupportedLanguages.has(options.language)
      ? options.language
      : undefined;

  const handleDone = () => {
    if (token !== utteranceToken) return;
    options?.onDone?.();
    advanceQueue(token);
  };

  const handleStopped = () => {
    advanceQueue(token);
  };

  const speakFallback = () => {
    try {
      Speech.speak(text, {
        pitch,
        rate,
        onDone: handleDone,
        onStopped: handleStopped,
        onError: (fallbackError) => {
          if (token !== utteranceToken) return;
          options?.onError?.(fallbackError);
          advanceQueue(token);
        },
      });
    } catch (fallbackException) {
      console.warn('[Speech] TTS fallback speak exception:', fallbackException);
      advanceQueue(token);
    }
  };

  try {
    console.log('[Speech] Speaking:', text, 'language:', requestedLanguage ?? 'default');
    Speech.speak(text, {
      language: requestedLanguage,
      pitch,
      rate,
      onDone: handleDone,
      onStopped: handleStopped,
      onError: (error) => {
        if (token !== utteranceToken) return;
        console.warn('[Speech] Error speaking with language', requestedLanguage, error);
        if (requestedLanguage) {
          unsupportedLanguages.add(requestedLanguage);
          // Fallback: try speaking with device default voice if specific language failed
          console.log('[Speech] Attempting fallback with system default voice...');
          speakFallback();
        } else {
          options?.onError?.(error);
          advanceQueue(token);
        }
      },
    });
  } catch (e) {
    console.warn('[Speech] TTS speak exception:', e);
    advanceQueue(token);
  }
}

/**
 * Service providing queued text-to-speech helpers via expo-speech with safe fallbacks and controls.
 */
export const speechService = {
  /**
   * Pre-warms native TTS engine and caches available voices so the first spoken alert plays without cold-start lag.
   */
  async warmup() {
    if (!isSpeechServiceEnabled || isWarmedUp) return;
    isWarmedUp = true;
    try {
      const voices = await (Speech as { getAvailableVoicesAsync?: () => Promise<{ language?: string }[]> }).getAvailableVoicesAsync?.();
      if (Array.isArray(voices) && voices.length > 0) {
        const hasVi = voices.some((v) => v.language?.toLowerCase().startsWith('vi'));
        if (!hasVi) {
          unsupportedLanguages.add('vi-VN');
        }
      }
    } catch {
      // Ignore if engine does not support voice listing
    }
  },

  /**
   * Check if speech service is currently enabled.
   */
  isEnabled(): boolean {
    return isSpeechServiceEnabled;
  },

  /**
   * Enable or disable speech service.
   */
  setEnabled(enabled: boolean) {
    isSpeechServiceEnabled = enabled;
    if (enabled) {
      unsupportedLanguages.clear();
    } else {
      clearQueueAndStop();
    }
  },

  /**
   * Enqueue a text message to be spoken sequentially.
   * Skips duplicate messages that are currently speaking or already waiting in the queue.
   */
  speak(text: string, options?: SpeakOptions) {
    if (!isSpeechServiceEnabled) {
      return;
    }
    const normalizedText = text.trim();
    if (!normalizedText) {
      return;
    }
    if (
      currentUtterance?.text.trim() === normalizedText ||
      speechQueue.some((item) => item.text.trim() === normalizedText)
    ) {
      return;
    }

    speechQueue.push({ text, options });
    playNextInQueue();
  },

  /**
   * Stop any currently playing speech and clear the pending queue.
   */
  stop() {
    clearQueueAndStop();
  },

  /**
   * Check if speech engine is speaking.
   */
  async isSpeaking(): Promise<boolean> {
    try {
      return await Speech.isSpeakingAsync();
    } catch {
      return false;
    }
  },
};
