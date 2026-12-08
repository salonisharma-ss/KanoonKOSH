"use client";

import { useEffect, useState } from "react";
import FormattedMessage from "@/components/FormattedMessage";

interface TypingMessageProps {
  content: string;
  animate?: boolean;
  onTick?: () => void;
}

export default function TypingMessage({
  content,
  animate = false,
  onTick,
}: TypingMessageProps) {
  const [visibleLength, setVisibleLength] = useState(animate ? 0 : content.length);

  useEffect(() => {
    if (!animate) {
      setVisibleLength(content.length);
      return;
    }

    setVisibleLength(0);
    let current = 0;
    const total = content.length;
    // Adaptive step so short replies feel smooth and long replies finish in ~1.8s
    const step = Math.max(4, Math.ceil(total / 85));

    const timer = setInterval(() => {
      current = Math.min(total, current + step);
      setVisibleLength(current);
      onTick?.();
      if (current >= total) {
        clearInterval(timer);
      }
    }, 18);

    return () => clearInterval(timer);
  }, [content, animate]);

  const displayed = visibleLength >= content.length ? content : content.slice(0, visibleLength);

  return (
    <div>
      <FormattedMessage content={displayed} />
      {animate && visibleLength < content.length && (
        <span className="inline-block h-3.5 w-1.5 ml-0.5 align-middle bg-blue-600 animate-pulse" />
      )}
    </div>
  );
}
