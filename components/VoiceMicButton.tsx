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
  const [notice, setNotice] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  function toggleVoice() {
    if (disabled) return;
    setNotice(null);

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setNotice(
        lang === "HI"
          ? "वॉइस इनपुट के लिए Chrome, Edge या Safari ब्राउज़र आवश्यक है।"
          : "Voice input requires Chrome, Edge, or Safari.",
      );
      setTimeout(() => setNotice(null), 3500);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang === "HI" ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => {
      setListening(false);
      setNotice(
        lang === "HI"
          ? "माइक्रोफ़ोन अनुमति नहीं मिली या उपलब्ध नहीं है।"
          : "Microphone permission denied or unavailable.",
      );
      setTimeout(() => setNotice(null), 3000);
    };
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
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={toggleVoice}
        disabled={disabled}
        aria-label={
          listening
            ? lang === "HI"
              ? "वॉइस इनपुट रोकें"
              : "Stop Voice Input"
            : lang === "HI"
              ? "हिंदी में बोलें"
              : "Speak in English"
        }
        title={
          listening
            ? lang === "HI"
              ? "वॉइस इनपुट रोकें"
              : "Stop Voice Input"
            : lang === "HI"
              ? "हिंदी में बोलें (hi-IN)"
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
      {notice && (
        <div
          role="status"
          className="absolute bottom-full right-0 mb-2 w-52 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 shadow-lg z-30"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
