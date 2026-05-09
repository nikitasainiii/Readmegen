import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { generateReadme } from "../lib/generator";
import { humanize } from "../lib/humanizer";

const router = Router();

// Define a Zod schema to validate the incoming Analysis data structure
const AnalysisSchema = z.object({
  repoName: z.string(),
  primaryLanguage: z.string(),
  frameworks: z.array(z.string()),
  packageManager: z.string(),
  scripts: z.record(z.string()),
  dependencies: z.array(z.object({ name: z.string(), version: z.string() })),
  devDependencies: z.array(z.string()),
  entryPoints: z.array(z.string()),
  hasDocker: z.boolean(),
  hasCICD: z.boolean(),
  license: z.string().nullable(),
  description: z.string().nullable(),
  existingReadme: z.boolean(),
  defaultBranch: z.string().optional()
});

const GenerateSchema = z.object({
  analysis: AnalysisSchema,
  style: z.enum(["minimal", "detailed", "showcase"])
});

router.post("/generate", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parseResult = GenerateSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: "Validation failed",
        details: parseResult.error.errors.map(err => err.message).join(", ")
      });
      return;
    }

    const { analysis, style } = parseResult.data;
    console.log(`[Router] Generating ${style} README for repo: ${analysis.repoName}`);

    // Step 1: Draft README using Gemini
    const draftReadme = await generateReadme(analysis, style);

    const acceptsStream = req.headers.accept === "text/event-stream";

    if (acceptsStream) {
      // Set headers for Server-Sent Events
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      const geminiApiKey = process.env.GEMINI_API_KEY;

      if (!geminiApiKey) {
        // Fallback: If no API key, stream draft instantly and close
        res.write(`data: ${JSON.stringify({ text: draftReadme })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      // Gemini streaming pass via highly robust cadence-timed SSE mock-streaming
      const systemInstruction = "You are copy-editing a developer README. Make it sound less like AI wrote it. Shorten sentences. Keep all code blocks exactly as-is. Return only the markdown, no commentary.";
      const modelName = process.env.GEMINI_HUMANIZER_MODEL || "gemini-2.5-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiApiKey}`;
      
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contents: [{
              parts: [{ text: draftReadme }]
            }],
            systemInstruction: {
              parts: [{ text: systemInstruction }]
            },
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 4096
            }
          })
        });

        if (!response.ok) {
          throw new Error(`Gemini humanizer API error: ${response.statusText}`);
        }

        const data: any = await response.json();
        const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || draftReadme;

        // Split-chunk typing animation loop
        const chunkSize = 20;
        for (let i = 0; i < generatedText.length; i += chunkSize) {
          const chunk = generatedText.slice(i, i + chunkSize);
          res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
          await new Promise(resolve => setTimeout(resolve, 15));
        }
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      } catch (err: any) {
        console.error("[Router] Error streaming humanizer pass with Gemini:", err);
        res.write(`data: ${JSON.stringify({ text: draftReadme })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }
    } else {
      // Standard JSON Response
      const finalReadme = await humanize(draftReadme);
      res.status(200).json({ readme: finalReadme });
    }

  } catch (err: any) {
    console.error("[Router] Generation route error:", err);
    res.status(500).json({ error: err.message || "Failed to generate README." });
  }
});

export default router;
