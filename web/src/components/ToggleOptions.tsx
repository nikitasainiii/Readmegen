import React from "react";
import { Sparkles, GitPullRequest, Settings } from "lucide-react";

interface ToggleOptionsProps {
  includeBadges: boolean;
  setIncludeBadges: (v: boolean) => void;
  autoPush: boolean;
  setAutoPush: (v: boolean) => void;
  openPR: boolean;
  setOpenPR: (v: boolean) => void;
  disabled?: boolean;
}

export const ToggleOptions: React.FC<ToggleOptionsProps> = ({
  includeBadges,
  setIncludeBadges,
  autoPush,
  setAutoPush,
  openPR,
  setOpenPR,
  disabled = false
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1 mb-2">
        <h3 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">C. Customization Toggles</h3>
        <p className="text-xs text-slate-500">Fine-tune pipeline configurations and push behavior</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Badges Toggle */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setIncludeBadges(!includeBadges)}
          className={`p-4 rounded-xl border text-left flex items-start gap-3.5 transition-all duration-200 ${
            disabled
              ? "opacity-40 cursor-not-allowed"
              : includeBadges
              ? "glass-card-active border-brand-500/40"
              : "glass-panel glass-panel-hover"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 ${
              includeBadges
                ? "bg-brand-500/10 border-brand-500 text-brand-400"
                : "bg-slate-950/40 border-slate-800 text-slate-400"
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-200 block">Deploy Badges</span>
            <span className="text-[11px] text-slate-400 block leading-normal">
              Appends language, license, and dynamic build badges.
            </span>
          </div>
        </button>

        {/* Auto Push Toggle */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setAutoPush(!autoPush)}
          className={`p-4 rounded-xl border text-left flex items-start gap-3.5 transition-all duration-200 ${
            disabled
              ? "opacity-40 cursor-not-allowed"
              : autoPush
              ? "glass-card-active border-brand-500/40"
              : "glass-panel glass-panel-hover"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 ${
              autoPush
                ? "bg-brand-500/10 border-brand-500 text-brand-400"
                : "bg-slate-950/40 border-slate-800 text-slate-400"
            }`}
          >
            <Settings className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-200 block">Commit Pipeline</span>
            <span className="text-[11px] text-slate-400 block leading-normal">
              Directly integrate push triggers to commit generated docs.
            </span>
          </div>
        </button>

        {/* PR Workflow Toggle */}
        <button
          type="button"
          disabled={disabled || !autoPush}
          onClick={() => setOpenPR(!openPR)}
          className={`p-4 rounded-xl border text-left flex items-start gap-3.5 transition-all duration-200 ${
            disabled || !autoPush
              ? "opacity-25 cursor-not-allowed"
              : openPR
              ? "glass-card-active border-brand-500/40"
              : "glass-panel glass-panel-hover"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 ${
              openPR
                ? "bg-brand-500/10 border-brand-500 text-brand-400"
                : "bg-slate-950/40 border-slate-800 text-slate-400"
            }`}
          >
            <GitPullRequest className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-200 block">Open Pull Request</span>
            <span className="text-[11px] text-slate-400 block leading-normal">
              Commit code to a feature branch and open a review PR.
            </span>
          </div>
        </button>
      </div>
    </div>
  );
};
