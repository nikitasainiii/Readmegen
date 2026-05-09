import React from "react";
import { Sparkles, Terminal, Layers } from "lucide-react";
import { ReadmeStyle } from "@readmegen/shared";

interface StylePickerProps {
  selectedStyle: ReadmeStyle;
  setSelectedStyle: (style: ReadmeStyle) => void;
  disabled?: boolean;
}

export const StylePicker: React.FC<StylePickerProps> = ({
  selectedStyle,
  setSelectedStyle,
  disabled = false
}) => {
  const options = [
    {
      id: "minimal" as ReadmeStyle,
      name: "Minimalist",
      icon: Terminal,
      description: "Short and direct. Best for command line tools, scripting utilities, and basic libraries.",
      includes: ["title", "one-line intro", "prerequisites", "installation steps", "run commands", "scripts table"]
    },
    {
      id: "detailed" as ReadmeStyle,
      name: "Developer Core",
      icon: Layers,
      description: "Deep codebase context. Perfect for full-stack, enterprise services, and multi-component packages.",
      includes: ["minimal items", "how it works", "2-level folder structure", "API endpoints", "tech stack breakdown", "contribution instructions"]
    },
    {
      id: "showcase" as ReadmeStyle,
      name: "Showcase Portfolio",
      icon: Sparkles,
      description: "Eye-catching visual focus. Ideal for front-ends, public packages, and portfolio assets.",
      includes: ["detailed items", "badges suite", "live demo link", "image/screenshot placeholders"]
    }
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1 mb-2">
        <h3 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">B. Layout Selection</h3>
        <p className="text-xs text-slate-500">Choose an documentation style customized to your codebase scope</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {options.map((opt) => {
          const Icon = opt.icon;
          const isActive = selectedStyle === opt.id;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              onClick={() => setSelectedStyle(opt.id)}
              className={`text-left p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between ${
                disabled
                  ? "bg-slate-900/10 border-slate-900/40 text-slate-600 cursor-not-allowed"
                  : isActive
                  ? "glass-card-active border-brand-500/80"
                  : "glass-panel glass-panel-hover"
              }`}
            >
              <div className="space-y-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                    isActive
                      ? "bg-brand-500/10 border-brand-500 text-brand-400"
                      : "bg-slate-950/40 border-slate-800 text-slate-400"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-semibold text-sm text-slate-100">{opt.name}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{opt.description}</p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-800/40 w-full">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">Includes</span>
                <div className="flex flex-wrap gap-1">
                  {opt.includes.map((inc, i) => (
                    <span
                      key={i}
                      className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${
                        isActive
                          ? "bg-brand-500/10 text-brand-300 border border-brand-500/20"
                          : "bg-slate-950/60 text-slate-500 border border-slate-800/30"
                      }`}
                    >
                      {inc}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
