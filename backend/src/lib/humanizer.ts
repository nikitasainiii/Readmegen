export async function humanize(readme: string): Promise<string> {
  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (!geminiApiKey) {
    console.warn("[Humanizer] Missing GEMINI_API_KEY. Skipping Pass 2 rewrite and returning original text.");
    return readme;
  }

  const systemInstruction = "You are copy-editing a developer README. Make it sound less like AI wrote it. Shorten sentences. Keep all code blocks, tables, and markdown formatting exactly as-is. Remove words like 'seamless', 'robust', 'leverage'. Return only the markdown, no commentary.";

  const modelName = process.env.GEMINI_HUMANIZER_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiApiKey}`;
  
  console.log(`[Humanizer] Rewriting README using Gemini model: ${modelName}`);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: readme }]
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
      const errText = await response.text();
      console.error(`Gemini humanizer API error: ${response.statusText} (${errText})`);
      return readme;
    }

    const data: any = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    return generatedText || readme;
  } catch (err) {
    console.error("[Humanizer] Gemini Pass 2 copyedit request failed, returning original markdown:", err);
    return readme;
  }
}
