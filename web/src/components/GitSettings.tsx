import React from "react";
import { GitBranch, GitCommit, ShieldCheck, Key } from "lucide-react";

interface GitSettingsProps {
  token: string;
  setToken: (t: string) => void;
  branch: string;
  setBranch: (b: string) => void;
  commitMessage: string;
  setCommitMessage: (m: string) => void;
  openPR: boolean;
  setOpenPR: (v: boolean) => void;
  prBranch: string;
  setPrBranch: (b: string) => void;
  onSubmit: () => void;
  loading: boolean;
  error: string | null;
}

export const GitSettings: React.FC<GitSettingsProps> = ({
  token,
  setToken,
  branch,
  setBranch,
  commitMessage,
  setCommitMessage,
  openPR,
  setOpenPR,
  prBranch,
  setPrBranch,
  onSubmit,
  loading,
  error
}) => {
  const isInvalid = !token.trim() || !branch.trim() || !commitMessage.trim() || (openPR && !prBranch.trim());

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isInvalid && !loading) {
      onSubmit();
    }
  };

  return (
    <div className="w-full glass-panel rounded-2xl p-6 md:p-8 shadow-xl space-y-6 relative overflow-hidden">
      {/* Visual neon backglow */}
      <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-brand-500/10 rounded-full blur-2xl pointer-events-none"></div>

      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-400 shrink-0">
          <GitBranch className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-100">Publish README to Repository</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Commit the generated markdown directly to your host repo. Enter an authorized token with <code className="text-brand-300 font-semibold px-1 bg-brand-950/40 rounded font-mono">repo</code> permissions.
          </p>
        </div>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Write Token */}
          <div className="space-y-1.5 col-span-1 md:col-span-2">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Key className="w-3.5 h-3.5 text-brand-400" /> Write-Authorized Personal Access Token
            </label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="github_pat_... (Requires write/repo permissions)"
              disabled={loading}
              className="w-full px-3.5 py-2.5 bg-obsidian-900 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-600 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/20 text-xs font-mono"
            />
          </div>

          {/* Base Branch */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              Target Branch
            </label>
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="main"
              disabled={loading}
              className="w-full px-3.5 py-2.5 bg-obsidian-900 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/20 text-xs"
            />
          </div>

          {/* PR Trigger */}
          <div className="flex items-center justify-between p-3.5 bg-obsidian-900/40 border border-slate-800/40 rounded-xl">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-slate-200 block">Open Pull Request</span>
              <span className="text-[10px] text-slate-500 block">Create branch and submit a PR instead of committing directly</span>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => setOpenPR(!openPR)}
              className={`w-11 h-6 rounded-full p-1 transition-all duration-300 focus:outline-none ${
                openPR ? "bg-brand-500" : "bg-slate-800"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-all duration-300 ${
                  openPR ? "translate-x-5" : "translate-x-0"
                }`}
              ></div>
            </button>
          </div>

          {/* PR Branch Name */}
          {openPR && (
            <div className="space-y-1.5 col-span-1 md:col-span-2">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                Feature PR Branch Name
              </label>
              <input
                type="text"
                value={prBranch}
                onChange={(e) => setPrBranch(e.target.value)}
                placeholder="docs-readme-patch"
                disabled={loading}
                className="w-full px-3.5 py-2.5 bg-obsidian-900 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/20 text-xs font-mono"
              />
            </div>
          )}

          {/* Commit Message */}
          <div className="space-y-1.5 col-span-1 md:col-span-2">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <GitCommit className="w-3.5 h-3.5 text-brand-400" /> Commit Message
            </label>
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder="docs: generate humanized README"
              disabled={loading}
              className="w-full px-3.5 py-2.5 bg-obsidian-900 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/20 text-xs"
            />
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-950/20 border border-red-900/30 rounded-xl text-red-200 text-xs leading-relaxed">
            <span className="font-bold uppercase tracking-wider block mb-1">Push Error</span>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isInvalid || loading}
          className={`w-full py-3.5 rounded-xl font-semibold text-xs shadow-lg transition-all duration-300 flex items-center justify-center gap-2 ${
            isInvalid
              ? "bg-slate-800/40 text-slate-500 border border-slate-800/40 cursor-not-allowed"
              : loading
              ? "bg-brand-600/50 text-brand-200 border border-brand-500/30 cursor-wait animate-shimmer"
              : "bg-gradient-to-r from-brand-600 to-brand-500 text-white hover:opacity-95 active:scale-[0.99] border border-brand-400/20 hover:shadow-glow-strong"
          }`}
        >
          {loading ? (
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
              {openPR ? "Opening Pull Request on GitHub..." : "Committing README.md directly..."}
            </div>
          ) : openPR ? (
            "Create GitHub Pull Request"
          ) : (
            "Commit Directly to Repo"
          )}
        </button>

        <p className="text-[10px] text-slate-500 leading-relaxed text-center flex items-center justify-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          Secure transmission: your Git credentials are encrypted in transit and discarded immediately after use.
        </p>
      </form>
    </div>
  );
};
