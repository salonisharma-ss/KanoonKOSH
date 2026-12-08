"use client";

import { Mic, MicOff } from "lucide-react";
import { useRef, useState } from "react";
import type { AppLanguage } from "@/components/LanguageProvider";

interface VoiceMicButtonProps {
  lang: AppLanguage;
  onTranscript: (text: string) => void;
  disabled?: boolean;
}

export default function VoiceMicButton({
  lang,
  onTranscript,
  disabled = false,
}: VoiceMicButtonProps) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  function toggleVoice() {
    if (disabled) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Voice input is supported in Chrome, Edge, or Safari browsers.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang === "HI" ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        onTranscript(transcript);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }

  return (
    <button
      type="button"
      onClick={toggleVoice}
      disabled={disabled}
      title={
        listening
          ? "Stop Voice Input"
          : lang === "HI"
            ? "Speak in Hindi (hi-IN)"
            : "Speak in English (en-IN)"
      }
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
        listening
          ? "border-red-400 bg-red-50 text-red-600 animate-pulse"
          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-[#081a33]"
      } disabled:opacity-40`}
    >
      {listening ? <MicOff size={15} /> : <Mic size={15} />}
    </button>
  );
}
