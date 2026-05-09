import { Analysis, ReadmeStyle } from "@readmegen/shared";

const SYSTEM_PROMPT = `You are a senior developer writing a README.md for your own open source project.
You write like a real person, not a documentation bot.

RULES — follow every one:
- Opening line: one punchy sentence that says what the project does. Not "This is a..." or "Welcome to...". Just the thing.
- Use professional title casing for section headers (e.g., "## Getting Started" or "## Key Features") with bold emphasis where relevant.
- Write in imperative mood: "run npm install", not "you can run npm install" or "to install, run".
- Short sentences. If a sentence has more than 20 words, split it.
- No filler: no "it's worth noting", "notably", "importantly", "please note", "feel free".
- No AI words: never use "seamless", "robust", "leverage", "delve", "cutting-edge", "state-of-the-art", "utilize", "facilitate", "straightforward", "intuitive", "powerful", "flexible", "scalable", "innovative", "revolutionary", "game-changing", "comprehensive", "streamline", "empower".
- For installation steps, use a code block. Every command goes in a code block.
- Use a markdown table for scripts/commands, not a bullet list.
- Do NOT include a Contributing section unless the style is "detailed".
- Do NOT include a License section — it's already in the repo.
- Do NOT end with a call to action, tagline, or inspirational note.
- Customize the README completely around the analyzed repository's files, scripts, and technical stack. Do not output generic placeholders. Tailor instructions specifically to how this project is structured.
- The README should feel like it was written by the senior engineer who built it, who knows it deeply and wants other developers to understand it instantly.`;

export async function generateReadme(analysis: Analysis, style: ReadmeStyle): Promise<string> {
  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (!geminiApiKey) {
    throw new Error("Missing GEMINI_API_KEY in server configuration. Please provide your Google AI Studio Gemini API key.");
  }

  const userPrompt = `
Generate a README.md for my repository named "${analysis.repoName}" in the style: "${style}".

Here is the JSON representation of the repository analysis data:
${JSON.stringify(analysis, null, 2)}

Ensure you include these exact elements and sections based on the requested style:
${style === "minimal" ? `
1. Title (h1)
2. One-line description (opening line - punchy, direct sentence)
3. Prerequisites (e.g., node, python version, dependencies, package manager etc.)
4. Getting started (subsections: installation steps, running the project)
5. Environment variables (if applicable)
6. Scripts/Commands table (columns: Command, Action)
` : style === "detailed" ? `
1. Title (h1)
2. One-line description (opening line - punchy, direct sentence)
3. How it works (2-3 descriptive sentences maximum)
4. Prerequisites
5. Getting started (installation steps, running the project)
6. Environment variables (if applicable)
7. Scripts/Commands table (columns: Command, Action)
8. Project structure (ASCII folder structure tree, maximum 2 levels deep)
9. API routes (if backend code is present)
10. Tech stack list (list of tools/libraries utilized)
11. Contributing (instructions for other developers to submit issues or PRs)
` : `
1. Badges (Language badge, license badge, last commit badge)
2. Title (h1)
3. One-line description (opening line - punchy, direct sentence)
4. Demo link placeholder
5. How it works (2-3 descriptive sentences maximum)
6. Screenshots placeholder section
7. Prerequisites
8. Getting started (installation steps, running the project)
9. Environment variables (if applicable)
10. Scripts/Commands table (columns: Command, Action)
11. Project structure (ASCII folder structure tree, maximum 2 levels deep)
12. API routes (if backend code is present)
13. Tech stack list (list of tools/libraries utilized)
14. Contributing (instructions for other developers to submit issues or PRs)
`}

Return only the raw markdown text of the README.md. Do not wrap the output in markdown code fence blocks (\`\`\`markdown ... \`\`\`). Begin directly with the markdown title or badge definitions. Keep the output clean.
`;

  const modelName = process.env.GEMINI_GENERATOR_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiApiKey}`;
  
  console.log(`[Generator] Generating README using Gemini model: ${modelName}`);
  
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: userPrompt }]
      }],
      systemInstruction: {
        parts: [{ text: SYSTEM_PROMPT }]
      },
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 4096
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error during generation: ${response.statusText} (${errText})`);
  }

  const data: any = await response.json();
  const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  
  if (!generatedText) {
    throw new Error("Gemini API returned an empty response during generation.");
  }
  
  return generatedText;
}
