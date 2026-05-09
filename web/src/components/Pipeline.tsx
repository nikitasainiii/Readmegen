import React from "react";
import { Check } from "lucide-react";

export type PipelineStage = "idle" | "analyzing" | "generating" | "previewing" | "pushing" | "done";

interface PipelineProps {
  currentStage: PipelineStage;
}

export const Pipeline: React.FC<PipelineProps> = ({ currentStage }) => {
  const steps = [
    { id: "fetch", label: "Crawling", stages: ["analyzing"] },
    { id: "analyze", label: "Analyzing", stages: ["generating"] },
    { id: "generate", label: "Drafting", stages: ["previewing"] },
    { id: "humanize", label: "Humanizing", stages: ["pushing", "done"] },
    { id: "push", label: "Pushed", stages: [] }
  ];

  const getStepStatus = (index: number) => {
    const stageOrder: PipelineStage[] = ["idle", "analyzing", "generating", "previewing", "pushing", "done"];
    const currentIndex = stageOrder.indexOf(currentStage);

    // Current step in progress
    if (currentStage === "done") return "done";
    if (currentIndex === index + 1) return "active";
    if (currentIndex > index + 1) return "done";
    return "pending";
  };

  return (
    <div className="w-full glass-panel rounded-2xl p-6 mb-8 shadow-lg relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-0 left-1/4 w-40 h-40 bg-brand-500/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="flex flex-col md:flex-row justify-between items-center gap-4 relative z-10">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold tracking-wide text-brand-400 uppercase">A.I. Assembly</h2>
          <p className="text-xs text-slate-400">Step-by-step documentation lifecycle progress</p>
        </div>

        <div className="flex items-center w-full md:w-auto flex-1 max-w-2xl justify-between relative mt-2 md:mt-0">
          {steps.map((step, idx) => {
            const status = getStepStatus(idx);
            const isLast = idx === steps.length - 1;

            return (
              <React.Fragment key={step.id}>
                <div className="flex flex-col items-center flex-1 relative z-10">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 border ${
                      status === "done"
                        ? "bg-brand-600 border-brand-500 text-white shadow-glow"
                        : status === "active"
                        ? "bg-obsidian-800 border-brand-400 text-brand-400 shadow-glow-strong animate-pulse"
                        : "bg-obsidian-900 border-slate-800 text-slate-500"
                    }`}
                  >
                    {status === "done" ? (
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    ) : (
                      <span className="text-xs font-semibold">{idx + 1}</span>
                    )}
                  </div>
                  <span
                    className={`text-xs mt-2 font-medium transition-all duration-300 ${
                      status === "done"
                        ? "text-brand-300 font-semibold"
                        : status === "active"
                        ? "text-brand-400 font-bold"
                        : "text-slate-500"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>

                {!isLast && (
                  <div className="flex-1 h-[2px] bg-slate-800 self-center -mt-6 mx-2 relative overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r from-brand-500 to-brand-400 transition-all duration-700 ease-out ${
                        status === "done" ? "w-full" : "w-0"
                      }`}
                    ></div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};
