import { Check } from "lucide-react";

const STEPS = ["Paste notes", "Review action items", "Chase & track"];

export function Stepper({ current }: { current: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Progress" className="presenter-hide mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-8 sm:pt-8 [@media(max-height:820px)]:sm:pt-4">
      <ol className="flex items-center gap-2 sm:gap-4">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const state = n < current ? "done" : n === current ? "current" : "todo";
          return (
            <li key={label} className={`flex items-center gap-2 sm:gap-4 ${n < STEPS.length ? "flex-1" : ""}`}>
              <div className="flex items-center gap-2 sm:gap-3" aria-current={state === "current" ? "step" : undefined}>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-bold ${
                    state === "current"
                      ? "bg-indigo-800 text-white ring-4 ring-indigo-100"
                      : state === "done"
                        ? "bg-indigo-100 text-indigo-800"
                        : "bg-white text-slate-500 ring-1 ring-slate-300"
                  }`}
                >
                  {state === "done" ? <Check className="h-5 w-5" aria-hidden /> : n}
                </span>
                <span
                  className={`whitespace-nowrap text-base sm:text-lg ${
                    state === "current" ? "font-bold text-slate-900" : "hidden font-medium text-slate-500 md:inline"
                  }`}
                >
                  {label}
                </span>
              </div>
              {n < STEPS.length && <span className={`h-0.5 flex-1 rounded ${n < current ? "bg-indigo-300" : "bg-slate-200"}`} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
