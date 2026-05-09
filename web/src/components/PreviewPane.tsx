import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Copy, Check, Download, FileText, Eye } from "lucide-react";

interface PreviewPaneProps {
  readme: string;
}

export const PreviewPane: React.FC<PreviewPaneProps> = ({ readme }) => {
  const [activeTab, setActiveTab] = useState<"preview" | "raw">("preview");
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(readme);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text:", err);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([readme], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "README.md");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="w-full glass-panel rounded-2xl shadow-xl overflow-hidden flex flex-col min-h-[500px]">
      {/* Tab bar header */}
      <div className="px-6 py-4 border-b border-slate-800/60 bg-obsidian-900/30 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-1.5 p-1 bg-slate-950/60 border border-slate-800/60 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === "preview"
                ? "bg-brand-600 text-white shadow-glow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> Rendered
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("raw")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === "raw"
                ? "bg-brand-600 text-white shadow-glow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Raw Code
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            className="p-2.5 bg-obsidian-900 border border-slate-800 hover:border-brand-500 rounded-xl text-slate-400 hover:text-brand-400 transition-all flex items-center gap-1.5 text-xs font-medium focus:outline-none"
            title="Copy to Clipboard"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-500" />
                <span className="text-emerald-500">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </>
            )}
          </button>

          {/* Download Button */}
          <button
            type="button"
            onClick={handleDownload}
            className="p-2.5 bg-obsidian-900 border border-slate-800 hover:border-brand-500 rounded-xl text-slate-400 hover:text-brand-400 transition-all flex items-center gap-1.5 text-xs font-medium focus:outline-none"
            title="Download README.md locally"
          >
            <Download className="w-4 h-4" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Pane Content */}
      <div className="flex-1 p-6 md:p-8 bg-obsidian-900/10 overflow-y-auto max-h-[600px]">
        {activeTab === "preview" ? (
          <div className="markdown-body text-slate-300 leading-relaxed text-sm space-y-4">
            {readme ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{readme}</ReactMarkdown>
            ) : (
              <p className="text-slate-500 italic">No README generated yet. Start the pipeline above.</p>
            )}
          </div>
        ) : (
          <textarea
            value={readme}
            readOnly
            className="w-full h-[450px] bg-obsidian-950/60 border border-slate-800/40 rounded-xl p-4 text-slate-300 font-mono text-xs focus:outline-none focus:ring-0 leading-relaxed resize-none"
          />
        )}
      </div>
    </div>
  );
};
