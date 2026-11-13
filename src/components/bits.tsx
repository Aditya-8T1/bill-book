import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { rupees } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Number box you can clear and retype; the value is applied as you type when valid. */
export function NumField({
  value,
  onValue,
  min,
  max,
  label,
  prefix,
  className,
}: {
  value: number;
  onValue: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
  prefix?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const ok = (n: number) => Number.isFinite(n) && (min === undefined || n >= min) && (max === undefined || n <= max);
  return (
    <span className={cn("relative inline-flex items-center", className)}>
      {prefix && <span className="pointer-events-none absolute left-2.5 text-sm text-muted-foreground">{prefix}</span>}
      <input
        inputMode="decimal"
        aria-label={label}
        className={cn(
          "tnum h-10 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-right text-[15px] font-medium shadow-xs outline-none transition-[box-shadow,border-color] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40",
          prefix && "pl-6",
        )}
        value={draft ?? String(Math.round(value * 1000) / 1000)}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number(e.target.value.replace(/,/g, ""));
          if (e.target.value.trim() !== "" && ok(n)) onValue(n);
        }}
        onBlur={() => setDraft(null)}
        onFocus={(e) => e.target.select()}
      />
    </span>
  );
}

/** Rupee amount that rolls to its new value. The exact value is also kept in plain text for screen readers and tests. */
export function RollingAmount({ paise, className, testId }: { paise: number; className?: string; testId?: string }) {
  const text = rupees(paise);
  return (
    <span className={cn("relative inline-flex overflow-hidden", className)}>
      <span className="sr-only" data-testid={testId}>
        {text}
      </span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text}
          aria-hidden
          className="tnum inline-block"
          initial={{ y: "70%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-70%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 36 }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function SumRow({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div className={cn("flex justify-between text-sm text-muted-foreground", className)}>
      <span>{label}</span>
      <span className="tnum">{value < 0 ? "−" + rupees(-value) : rupees(value)}</span>
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="11" fill="#fff8f3" />
      <path d="M12 8.5h16v23l-2.7-1.8-2.6 1.8-2.7-1.8-2.7 1.8-2.6-1.8L12 31.5z" fill="#b3261e" />
      <rect x="15" y="13.5" width="10" height="2.2" rx="1.1" fill="#f0a92e" />
      <rect x="15" y="18.5" width="7" height="2" rx="1" fill="#fff8f3" opacity=".75" />
      <rect x="15" y="22.5" width="9" height="2" rx="1" fill="#fff8f3" opacity=".75" />
    </svg>
  );
}

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const a = () => setOn(true);
    const b = () => setOn(false);
    window.addEventListener("online", a);
    window.addEventListener("offline", b);
    return () => {
      window.removeEventListener("online", a);
      window.removeEventListener("offline", b);
    };
  }, []);
  return on;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}
/** Chrome on Android offers an install prompt; this exposes it as a button. */
export function useInstallPrompt() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      setEvt(e as BeforeInstallPromptEvent);
    };
    const done = () => setEvt(null);
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", on);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return evt
    ? () => {
        evt.prompt();
        setEvt(null);
      }
    : null;
}

/** A short buzz on phones that support it, so taps feel physical. */
export const tick = () => {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* not supported */
  }
};
