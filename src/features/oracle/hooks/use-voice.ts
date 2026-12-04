import { useEffect, useRef, useState } from 'react';

import { loadSpeech, RULES_VOCABULARY, type SpeechModule } from '../speech';

export type VoiceProblem = 'denied' | 'no-speech' | 'failed';

/**
 * Speak a question: the words appear as they are heard and `onQuestion` gets the final sentence.
 * `available` is false where the phone or the build cannot do speech recognition, so the caller can
 * simply not show a microphone. On phones that can recognise speech on the device itself, no sound
 * leaves the phone.
 */
export function useVoiceQuestion(onQuestion: (text: string) => void) {
  const [speech] = useState<SpeechModule | null>(() => loadSpeech());
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [problem, setProblem] = useState<VoiceProblem | null>(null);

  // Always call the latest callback without re-attaching the listeners.
  const latest = useRef(onQuestion);
  useEffect(() => {
    latest.current = onQuestion;
  });

  useEffect(() => {
    if (!speech) return;
    const subs = [
      speech.addListener('start', () => setListening(true)),
      speech.addListener('end', () => setListening(false)),
      speech.addListener('result', (e) => {
        const text = e.results[0]?.transcript ?? '';
        setHeard(text);
        if (e.isFinal && text.trim()) latest.current(text.trim());
      }),
      speech.addListener('error', (e) => {
        setListening(false);
        setProblem(
          e.error === 'not-allowed' ? 'denied' : e.error === 'no-speech' ? 'no-speech' : 'failed',
        );
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [speech]);

  const start = async () => {
    if (!speech) return;
    setProblem(null);
    setHeard('');
    try {
      const permission = await speech.requestPermissionsAsync();
      if (!permission.granted) {
        setProblem('denied');
        return;
      }
      speech.start({
        lang: 'en-US',
        interimResults: true,
        // Keep the sound on the phone whenever it can do the recognising itself.
        requiresOnDeviceRecognition: speech.supportsOnDeviceRecognition(),
        contextualStrings: RULES_VOCABULARY,
      });
    } catch {
      setProblem('failed');
    }
  };

  const stop = () => {
    try {
      speech?.stop();
    } catch {
      // Already stopped.
    }
  };

  return { available: speech !== null, listening, heard, problem, start, stop };
}
