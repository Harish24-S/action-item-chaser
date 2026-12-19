import { Presentation, PhoneCall, Users } from "lucide-react";

export function Header({ mock, teamCount, onTeam, presenter, onPresenter }: {
  mock: boolean; teamCount: number; onTeam: () => void; presenter: boolean; onPresenter: () => void;
}) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-4 sm:px-8 sm:py-6 [@media(max-height:820px)]:sm:py-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-800 text-white shadow-sm">
          <PhoneCall className="h-6 w-6" aria-hidden />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight sm:text-3xl">Action-Item Chaser</h1>
          <p className="text-base text-slate-600 sm:text-lg">Meetings end. Follow-ups don&apos;t.</p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        {mock && (
          <span
            title="MOCK_CALLS=true: calls are simulated, no phones ring"
            className="presenter-hide shrink-0 rounded-full bg-amber-100 px-3 py-1 text-sm font-bold tracking-wide text-amber-900 ring-1 ring-amber-300 sm:px-4 sm:text-base"
          >
            MOCK
          </span>
        )}
          <button
            onClick={onTeam}
            aria-label={`Team directory (${teamCount ? `${teamCount} members` : "using server directory"})`}
            className="presenter-hide flex items-center gap-2 rounded-xl px-3 py-2 text-base font-semibold text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-50"
          >
            <Users className="h-5 w-5" aria-hidden />
            <span className="hidden sm:inline">Team</span>
            {teamCount > 0 && <span className="rounded-full bg-indigo-100 px-2 text-sm font-bold tabular-nums">{teamCount}</span>}
          </button>
          <button
            onClick={onPresenter}
            aria-pressed={presenter}
            aria-keyshortcuts="P"
            title={presenter ? "Exit presenter mode (P)" : "Presenter mode (P)"}
            className={`flex items-center gap-2 rounded-xl px-3 py-2 text-base font-semibold ring-1 ${
              presenter ? "bg-indigo-800 text-white ring-indigo-800 hover:bg-indigo-900" : "text-indigo-800 ring-indigo-200 hover:bg-indigo-50"
            }`}
          >
            <Presentation className="h-5 w-5" aria-hidden />
            <span className="hidden sm:inline">{presenter ? "Exit presenter" : "Present"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
