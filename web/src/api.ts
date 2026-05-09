import axios from "axios";
import { Analysis, ReadmeStyle, PushParams, PushResult } from "@readmegen/shared";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

const client = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json"
  }
});

export async function analyzeRepo(repoUrl: string, token?: string): Promise<Analysis> {
  const res = await client.post<Analysis>("/api/analyze", { repoUrl, token });
  return res.data;
}

export async function generateReadme(
  analysis: Analysis,
  style: ReadmeStyle,
  onChunk?: (text: string) => void
): Promise<string> {
  if (onChunk) {
    // Implement SSE Streaming via global fetch
    const response = await fetch(`${API_URL}/api/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "text/event-stream"
      },
      body: JSON.stringify({ analysis, style })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Failed to generate README: ${response.statusText} (${errText})`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error("Failed to initialize text stream reader on the browser client.");
    }

    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const cleanLine = line.trim();
        if (!cleanLine) continue;

        if (cleanLine.startsWith("data: ")) {
          const dataStr = cleanLine.slice(6);
          if (dataStr === "[DONE]") {
            break;
          }

          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.text) {
              fullText += parsed.text;
              onChunk(parsed.text);
            } else if (parsed.error) {
              throw new Error(parsed.error);
            }
          } catch (err) {
            // Quietly catch malformed chunks
          }
        }
      }
    }
    return fullText;
  } else {
    // Fallback Standard JSON request
    const res = await client.post<{ readme: string }>("/api/generate", { analysis, style });
    return res.data.readme;
  }
}

export async function pushReadme(params: PushParams): Promise<PushResult> {
  const res = await client.post<PushResult>("/api/push", params);
  return res.data;
}
