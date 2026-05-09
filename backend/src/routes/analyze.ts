import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { fetchRepo } from "../lib/fetcher";
import { analyzeRepo } from "../lib/analyzer";

const router = Router();

const AnalyzeSchema = z.object({
  repoUrl: z.string().trim().url({ message: "Invalid repository URL format" }),
  token: z.string().trim().optional()
});

router.post("/analyze", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parseResult = AnalyzeSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parseResult.error.errors.map(err => err.message).join(", ")
      });
      return;
    }

    const { repoUrl, token } = parseResult.data;

    try {
      console.log(`[Router] Starting analysis for: ${repoUrl}`);
      const repoData = await fetchRepo(repoUrl, token);
      const analysis = analyzeRepo(repoData);
      
      res.status(200).json({
        ...analysis,
        defaultBranch: repoData.branch
      });
    } catch (err: any) {
      console.error("[Router] Fetcher/Analyzer error:", err);
      const msg = err.message || "";
      
      if (msg.includes("not found") || msg.includes("Repository not found")) {
        res.status(404).json({ error: "Repository not found. Double-check the URL or ensure it's not a private repository without a valid token." });
      } else if (msg.includes("Unauthorized") || msg.includes("forbidden") || msg.includes("rate limit")) {
        res.status(403).json({ error: msg || "Access forbidden. Check your API token or rate limits." });
      } else {
        res.status(400).json({ error: msg || "Failed to process repository." });
      }
    }
  } catch (err) {
    next(err);
  }
});

export default router;
