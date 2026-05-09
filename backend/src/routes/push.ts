import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { pushReadme } from "../lib/gitPush";

const router = Router();

const PushSchema = z.object({
  owner: z.string().trim().min(1, { message: "Owner is required" }),
  repo: z.string().trim().min(1, { message: "Repository name is required" }),
  branch: z.string().trim().min(1, { message: "Branch is required" }),
  token: z.string().trim().min(1, { message: "GitHub access token is required" }),
  readmeContent: z.string().min(1, { message: "README content is required" }),
  commitMessage: z.string().trim().min(1, { message: "Commit message is required" }),
  openPR: z.boolean(),
  prBranch: z.string().trim().optional()
});

router.post("/push", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parseResult = PushSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parseResult.error.errors.map(err => err.message).join(", ")
      });
      return;
    }

    const {
      owner,
      repo,
      branch,
      token,
      readmeContent,
      commitMessage,
      openPR,
      prBranch
    } = parseResult.data;

    console.log(`[Router] Initiating push of README.md to ${owner}/${repo} (PR: ${openPR})`);

    const result = await pushReadme({
      owner,
      repo,
      branch,
      token,
      readmeContent,
      commitMessage,
      openPR,
      prBranch
    });

    res.status(200).json(result);
  } catch (err: any) {
    console.error("[Router] Push route error:", err);
    res.status(500).json({ error: err.message || "Failed to commit and push README.md." });
  }
});

export default router;
