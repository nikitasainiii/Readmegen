import React, { useState } from "react";
import { Link2, Key, Info } from "lucide-react";

interface UrlInputProps {
  repoUrl: string;
  setRepoUrl: (url: string) => void;
  token: string;
  setToken: (token: string) => void;
  onSubmit: () => void;
  loading: boolean;
  error: string | null;
}

export const UrlInput: React.FC<UrlInputProps> = ({
  repoUrl,
  setRepoUrl,
  token,
  setToken,
  onSubmit,
  loading,
  error
}) => {
  const [showToken, setShowToken] = useState(false);

  const isInvalid = !repoUrl.trim();

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isInvalid && !loading) {
      onSubmit();
    }
  };

  return (
    <div className="w-full glass-panel rounded-2xl p-6 md:p-8 shadow-xl relative overflow-hidden">
      {/* Abstract decorative graphic */}
      <div className="absolute -top-12 -right-12 w-32 h-32 bg-brand-500/10 rounded-full blur-2xl pointer-events-none"></div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-white mb-2 flex items-center gap-2">
          <span className="bg-gradient-to-r from-brand-400 to-brand-600 bg-clip-text text-transparent">readmegen</span>
        </h1>
        <p className="text-sm text-slate-400">
          Enter a public or private GitHub/GitLab URL. Our AI crawls the structural file tree and config setups to craft a detailed README.
        </p>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-5">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-brand-400" /> Repository URL
          </label>
          <div className="relative">
            <input
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repository"
              disabled={loading}
              className="w-full px-4 py-3.5 bg-obsidian-900 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30 transition-all font-sans text-sm"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800/60">
          <button
            type="button"
            onClick={() => setShowToken(!showToken)}
            className="text-xs text-brand-400 hover:text-brand-300 transition-colors font-medium flex items-center gap-1.5 focus:outline-none"
          >
            <Key className="w-3.5 h-3.5" />
            {showToken ? "Hide Authorization Details" : "Provide Access Token (Optional)"}
          </button>

          {showToken && (
            <div className="mt-3 p-4 bg-obsidian-900/40 border border-slate-800/40 rounded-xl space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1">
                  Secure Access Token
                </label>
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="github_pat_... or gitlab private-token"
                  disabled={loading}
                  className="w-full px-3.5 py-2.5 bg-obsidian-900 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-600 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/20 text-xs font-mono"
                />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed flex gap-1 items-start">
                <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                Providing a personal access token avoids GitHub/GitLab API rate limits and allows crawling of private repositories. Tokens are processed in-memory per request and never stored server-side.
              </p>
            </div>
          )}
        </div>

        {error && (
          <div className="p-4 bg-red-950/20 border border-red-900/30 rounded-xl text-red-200 text-xs leading-relaxed">
            <span className="font-bold uppercase tracking-wider block mb-1">Execution Error</span>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isInvalid || loading}
          className={`w-full py-4 rounded-xl font-semibold text-sm shadow-lg transition-all duration-300 flex items-center justify-center gap-2 ${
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
              Analyzing Repository Context...
            </div>
          ) : (
            "Analyze Repository"
          )}
        </button>
      </form>
    </div>
  );
};
