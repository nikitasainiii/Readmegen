import { useState, useEffect } from "react";
import {
  Pipeline,
  PipelineStage
} from "./components/Pipeline";
import { UrlInput } from "./components/UrlInput";
import { StylePicker } from "./components/StylePicker";
import { ToggleOptions } from "./components/ToggleOptions";
import { PreviewPane } from "./components/PreviewPane";
import { GitSettings } from "./components/GitSettings";
import {
  analyzeRepo,
  generateReadme,
  pushReadme
} from "./api";
import { Analysis, ReadmeStyle } from "@readmegen/shared";
import {
  Terminal,
  ShieldCheck,
  FileCode,
  Globe,
  ArrowRight,
  RefreshCw,
  Clock
} from "lucide-react";

export default function App() {
  // 1. Pipeline and Core State
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [error, setError] = useState<string | null>(null);

  // 2. Input and Credential Configuration
  const [repoUrl, setRepoUrl] = useState("");
  const [token, setToken] = useState("");

  // 3. Analysis Context State
  const [analysis, setAnalysis] = useState<Analysis | null>(null);

  // 4. Customization Toggles
  const [selectedStyle, setSelectedStyle] = useState<ReadmeStyle>("detailed");
  const [includeBadges, setIncludeBadges] = useState(true);
  const [autoPush, setAutoPush] = useState(false);
  const [openPR, setOpenPR] = useState(false);

  // 5. Pushing State Options
  const [commitMessage, setCommitMessage] = useState("docs: add AI-crafted README");
  const [prBranch, setPrBranch] = useState("");
  const [defaultBranch, setDefaultBranch] = useState("main");

  // 6. Outputs
  const [readme, setReadme] = useState("");
  const [pushUrl, setPushUrl] = useState<string | null>(null);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  // 7. Subscribe to VS Code Webview messages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const message = event.data;
      if (message && message.type === "prefill") {
        console.log("[WebUI] Received prefill data from VS Code context:", message);
        if (message.remoteUrl) {
          setRepoUrl(message.remoteUrl);
        }
        if (message.token) {
          setToken(message.token);
        }
      };
    };

    window.addEventListener("message", handleMessage);
    
    // Proactively alert the extension we are mounted so it can send down the initial context
    if (typeof window !== "undefined" && window.parent) {
      window.parent.postMessage({ type: "ready" }, "*");
    }

    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // 8. Pipeline Methods
  const handleAnalyze = async () => {
    setStage("analyzing");
    setError(null);
    setAnalysis(null);
    setPushUrl(null);
    setReadme("");

    try {
      const data = await analyzeRepo(repoUrl, token || undefined);
      setAnalysis(data);
      if (data.defaultBranch) {
        setDefaultBranch(data.defaultBranch);
      }
      setStage("idle"); // Keep in configuration/idle stage until generation is clicked
      
      // Auto-prefill PR branch name based on repo
      setPrBranch(`docs-readme-patch`);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || "Failed to analyze repository.");
      setStage("idle");
    }
  };

  const handleGenerate = async () => {
    if (!analysis) return;
    setStage("generating");
    setError(null);
    setReadme("");

    try {
      // Use SSE word-by-word streaming
      await generateReadme(analysis, selectedStyle, (chunk) => {
        setReadme((prev) => prev + chunk);
      });
      setStage("previewing");
    } catch (err: any) {
      setError(err.message || "Failed to generate README.");
      setStage("idle");
    }
  };

  const handlePush = async () => {
    if (!analysis) return;
    setPushLoading(true);
    setPushError(null);
    setPushUrl(null);

    // Extract owner/repo from URL or use parsed analysis
    const parts = repoUrl.trim().replace(/\/$/, "").split("/");
    const repoName = parts.pop()?.replace(".git", "") || analysis.repoName;
    const ownerName = parts.pop() || "";

    try {
      const result = await pushReadme({
        owner: ownerName,
        repo: repoName,
        branch: defaultBranch, // Use analyzed default branch
        token,
        readmeContent: readme,
        commitMessage,
        openPR,
        prBranch: openPR ? prBranch : undefined
      });

      setPushUrl(result.url);
      setStage("done");
    } catch (err: any) {
      setPushError(err.response?.data?.error || err.message || "Commit pipeline failed.");
    } finally {
      setPushLoading(false);
    }
  };

  const handleRestart = () => {
    setStage("idle");
    setAnalysis(null);
    setReadme("");
    setPushUrl(null);
    setError(null);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 md:py-12 space-y-8 relative">
      {/* Visual background lights */}
      <div className="absolute top-10 left-10 w-72 h-72 bg-brand-500/5 rounded-full blur-3xl pointer-events-none animate-glow-pulse"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-brand-600/5 rounded-full blur-3xl pointer-events-none animate-glow-pulse"></div>

      {/* Header Bar */}
      <header className="flex justify-between items-center pb-6 border-b border-slate-900/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center text-white shadow-glow">
            <Terminal className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
              ReadmeGen <span className="text-[10px] bg-brand-500/20 text-brand-300 px-1.5 py-0.5 rounded font-mono font-medium">A.I.</span>
            </h1>
            <p className="text-[11px] text-slate-500">Universal Workspace Documentation Engine</p>
          </div>
        </div>

        {analysis && (
          <button
            type="button"
            onClick={handleRestart}
            className="px-3.5 py-2 bg-slate-950 border border-slate-800 hover:border-brand-500/40 rounded-xl text-slate-400 hover:text-brand-300 text-xs font-semibold transition-all flex items-center gap-2 focus:outline-none"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Start New
          </button>
        )}
      </header>

      {/* Main Flow Grid */}
      <main className="space-y-6">
        {/* Pipeline Step Tracker */}
        <Pipeline currentStage={stage} />

        {stage === "idle" && !analysis && (
          <UrlInput
            repoUrl={repoUrl}
            setRepoUrl={setRepoUrl}
            token={token}
            setToken={setToken}
            onSubmit={handleAnalyze}
            loading={false}
            error={error}
          />
        )}

        {stage === "analyzing" && (
          <div className="w-full glass-panel rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400 animate-spin">
              <RefreshCw className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-slate-200">Crawling Remote Repo Tree</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Scanning file structures, lock files, configurations, and environment scripts to assemble a codebase blueprint.
              </p>
            </div>
          </div>
        )}

        {analysis && (stage === "idle" || stage === "generating") && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Repository Diagnostics Card */}
            <div className="lg:col-span-1 glass-panel rounded-2xl p-6 space-y-6 self-start relative">
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-brand-400 uppercase tracking-widest block">Blueprint Diagnostics</span>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  {analysis.primaryLanguage === "TypeScript" || analysis.primaryLanguage === "JavaScript" ? (
                    <FileCode className="w-5 h-5 text-yellow-500" />
                  ) : (
                    <Globe className="w-5 h-5 text-brand-400" />
                  )}
                  {analysis.repoName}
                </h3>
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-800/60">
                {/* Language Info */}
                <div className="flex justify-between items-center py-1.5 border-b border-slate-900/60">
                  <span className="text-xs text-slate-500">Language</span>
                  <span className="text-xs font-semibold text-slate-200 bg-slate-950 px-2.5 py-1 rounded-md border border-slate-800">
                    {analysis.primaryLanguage}
                  </span>
                </div>

                {/* Package Manager */}
                <div className="flex justify-between items-center py-1.5 border-b border-slate-900/60">
                  <span className="text-xs text-slate-500">Package Manager</span>
                  <span className="text-xs font-semibold text-slate-300 font-mono">
                    {analysis.packageManager}
                  </span>
                </div>

                {/* License */}
                <div className="flex justify-between items-center py-1.5 border-b border-slate-900/60">
                  <span className="text-xs text-slate-500">License</span>
                  <span className="text-xs font-semibold text-emerald-400">
                    {analysis.license || "None detected"}
                  </span>
                </div>

                {/* Entrypoints */}
                <div className="space-y-1">
                  <span className="text-xs text-slate-500 block">Detected Entrypoint</span>
                  <div className="bg-slate-950 px-3 py-2 rounded-lg border border-slate-900/80 text-[11px] font-mono text-brand-300 truncate">
                    {analysis.entryPoints[0] || "No standard entry point found"}
                  </div>
                </div>

                {/* Frameworks List */}
                {analysis.frameworks.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Framework Ecosystem</span>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.frameworks.map((fw, i) => (
                        <span key={i} className="text-[10px] bg-brand-500/5 text-brand-300 border border-brand-500/10 px-2.5 py-1 rounded-md font-semibold">
                          {fw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Deployment Indicators */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="p-3 bg-obsidian-900/40 border border-slate-800/40 rounded-xl space-y-1">
                    <span className="text-[10px] text-slate-500 block">Docker Stack</span>
                    <span className={`text-xs font-semibold ${analysis.hasDocker ? "text-emerald-400" : "text-slate-600"}`}>
                      {analysis.hasDocker ? "Evidence Found" : "Not Detected"}
                    </span>
                  </div>
                  <div className="p-3 bg-obsidian-900/40 border border-slate-800/40 rounded-xl space-y-1">
                    <span className="text-[10px] text-slate-500 block">CI/CD Pipeline</span>
                    <span className={`text-xs font-semibold ${analysis.hasCICD ? "text-emerald-400" : "text-slate-600"}`}>
                      {analysis.hasCICD ? "Evidence Found" : "Not Detected"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Layout Picker and Customizers */}
            <div className="lg:col-span-2 space-y-6">
              <StylePicker selectedStyle={selectedStyle} setSelectedStyle={setSelectedStyle} disabled={stage === "generating"} />
              <ToggleOptions
                includeBadges={includeBadges}
                setIncludeBadges={setIncludeBadges}
                autoPush={autoPush}
                setAutoPush={setAutoPush}
                openPR={openPR}
                setOpenPR={setOpenPR}
                disabled={stage === "generating"}
              />

              {error && (
                <div className="p-4 bg-red-950/20 border border-red-900/30 rounded-xl text-red-200 text-xs">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={stage === "generating"}
                onClick={handleGenerate}
                className="w-full py-4 bg-gradient-to-r from-brand-600 to-brand-500 hover:opacity-95 text-white rounded-xl font-bold text-sm shadow-lg border border-brand-400/20 hover:shadow-glow-strong transition-all flex items-center justify-center gap-2"
              >
                {stage === "generating" ? (
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    Synthesizing README with AI Engine...
                  </div>
                ) : (
                  <>
                    Assemble Document Draft <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Real-time Generator Display */}
        {stage === "generating" && readme && (
          <div className="space-y-3">
            <div className="flex justify-between items-center text-xs text-brand-400 font-semibold px-1">
              <span className="flex items-center gap-1.5 animate-pulse">
                <Clock className="w-4 h-4 animate-spin" /> Stream Synthesis Active
              </span>
              <span>{readme.split(/\s+/).length} words compiled</span>
            </div>
            <div className="w-full h-80 bg-slate-950/60 border border-slate-800/60 rounded-2xl p-6 font-mono text-xs text-slate-300 overflow-y-auto leading-relaxed">
              <pre className="whitespace-pre-wrap">{readme}</pre>
            </div>
          </div>
        )}

        {/* Preview Pane & Commit Settings */}
        {(stage === "previewing" || stage === "pushing" || stage === "done") && readme && (
          <div className="space-y-6">
            <PreviewPane readme={readme} />

            {/* Commit Pipeline Forms */}
            {autoPush && stage === "previewing" && (
              <GitSettings
                token={token}
                setToken={setToken}
                branch={defaultBranch}
                setBranch={setDefaultBranch}
                commitMessage={commitMessage}
                setCommitMessage={setCommitMessage}
                openPR={openPR}
                setOpenPR={setOpenPR}
                prBranch={prBranch}
                setPrBranch={setPrBranch}
                onSubmit={handlePush}
                loading={pushLoading}
                error={pushError}
              />
            )}

            {stage === "done" && pushUrl && (
              <div className="w-full glass-panel border-emerald-500/30 rounded-2xl p-6 md:p-8 space-y-4 shadow-xl text-center">
                <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-slate-100">Document Successfully Published</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    The AI-generated and copy-edited README.md file is now live in your remote repository.
                  </p>
                </div>
                <div className="pt-2">
                  <a
                    href={pushUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-semibold transition-all shadow-glow hover:shadow-glow-strong"
                  >
                    View Remote Change <ArrowRight className="w-4 h-4" />
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
