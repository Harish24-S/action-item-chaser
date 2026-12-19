import { ChevronRight, ClipboardPaste, LayoutDashboard, PhoneCall, Sparkles, type LucideIcon } from "lucide-react";

const STEPS: { Icon: LucideIcon; label: string }[] = [
  { Icon: ClipboardPaste, label: "Paste notes" },
  { Icon: Sparkles, label: "AI extracts owners" },
  { Icon: PhoneCall, label: "Bolna voice agent calls" },
  { Icon: LayoutDashboard, label: "Dashboard updates" },
];

export function HowItWorks() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-5 sm:px-8 md:flex-row md:items-center md:gap-6">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">How it works</h2>
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
          {STEPS.map(({ Icon, label }, i) => (
            <li key={label} className="flex items-center gap-2">
              <span className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-base font-semibold text-slate-800">
                <Icon className="h-4 w-4 text-indigo-800" aria-hidden />
                <span className="sr-only">{i + 1}. </span>
                {label}
              </span>
              {i < STEPS.length - 1 && <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />}
            </li>
          ))}
        </ol>
      </div>
    </footer>
  );
}
