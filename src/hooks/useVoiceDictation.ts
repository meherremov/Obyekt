import {useCallback, useEffect, useRef, useState} from 'react';

export type DictationTarget = 'area' | 'note';
export type DictationLang = 'az-AZ' | 'ru-RU' | 'tr-TR';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface VoiceTranscriptPayload {
  target: DictationTarget;
  text: string;
  isFinal: boolean;
}

function mapSpeechError(errorCode?: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Mikrofon icazəsi verilmədi. Brauzer ayarlarından icazə verin.';
    case 'no-speech':
      return 'Səs eşidilmədi. Mikrofona yaxın danışıb yenidən yoxlayın.';
    case 'audio-capture':
      return 'Mikrofon tapılmadı və ya başqa tətbiq tərəfindən istifadə olunur.';
    case 'network':
      return 'Səs tanıma üçün internet bağlantısı tələb olunur.';
    default:
      return 'Səs qəbul edilmədi. Yenidən yoxlayın və ya əllə yazın.';
  }
}

export function useVoiceDictation(onTranscript: (payload: VoiceTranscriptPayload) => void) {
  const [activeTarget, setActiveTarget] = useState<DictationTarget | null>(null);
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lang, setLang] = useState<DictationLang>('az-AZ');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const targetRef = useRef<DictationTarget | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const isSupported = getSpeechRecognitionCtor() !== null;

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    targetRef.current = null;
    setActiveTarget(null);
    setInterimText('');
  }, []);

  const start = useCallback(
    (target: DictationTarget, overrideLang?: DictationLang) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setErrorMessage('Bu brauzerdə səsli yazı (SpeechRecognition) dəstəklənmir.');
        return;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // Ignore prior session abort errors
        }
        recognitionRef.current = null;
      }

      setErrorMessage(null);
      setInterimText('');

      const recognition = new Ctor();
      recognition.lang = overrideLang ?? lang;
      recognition.interimResults = true;
      recognition.continuous = false;

      targetRef.current = target;

      recognition.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const chunk = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalTranscript += chunk;
          } else {
            interimTranscript += chunk;
          }
        }

        const combined = `${finalTranscript} ${interimTranscript}`.trim();
        const currentTarget = targetRef.current;
        if (!combined || !currentTarget) return;

        setInterimText(interimTranscript.trim());
        onTranscriptRef.current({
          target: currentTarget,
          text: combined,
          isFinal: finalTranscript.trim().length > 0 && interimTranscript.trim().length === 0,
        });
      };

      recognition.onerror = (event) => {
        if (event.error === 'aborted') return;
        setErrorMessage(mapSpeechError(event.error));
        targetRef.current = null;
        setActiveTarget(null);
        setInterimText('');
      };

      recognition.onend = () => {
        targetRef.current = null;
        setActiveTarget(null);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        setActiveTarget(target);
      } catch {
        targetRef.current = null;
        setActiveTarget(null);
        setErrorMessage('Mikrofon başladıla bilmədi.');
      }
    },
    [lang],
  );

  return {
    isSupported,
    isListening: activeTarget !== null,
    activeTarget,
    interimText,
    errorMessage,
    lang,
    setLang,
    start,
    stop,
  };
}
