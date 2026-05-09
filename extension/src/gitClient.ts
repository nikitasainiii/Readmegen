import * as vscode from "vscode";

export async function getRemoteUrl(workspaceRoot: string): Promise<string | null> {
  try {
    const configUri = vscode.Uri.file(`${workspaceRoot}/.git/config`);
    const fileBytes = await vscode.workspace.fs.readFile(configUri);
    const content = Buffer.from(fileBytes).toString("utf-8");

    const lines = content.split("\n");
    let inOriginSection = false;

    for (const line of lines) {
      const cleanLine = line.trim();
      if (cleanLine.startsWith('[remote "origin"]')) {
        inOriginSection = true;
        continue;
      } else if (cleanLine.startsWith("[")) {
        inOriginSection = false;
      }

      if (inOriginSection && cleanLine.startsWith("url =")) {
        const urlMatch = cleanLine.match(/url\s*=\s*(.+)$/);
        if (urlMatch) {
          const rawUrl = urlMatch[1].trim();
          // Clean SSH URLs (e.g. git@github.com:owner/repo.git -> https://github.com/owner/repo)
          if (rawUrl.startsWith("git@")) {
            const clean = rawUrl
              .replace("git@", "https://")
              .replace(":", "/");
            return clean.endsWith(".git") ? clean.slice(0, -4) : clean;
          }
          return rawUrl.endsWith(".git") ? rawUrl.slice(0, -4) : rawUrl;
        }
      }
    }
  } catch (err) {
    console.warn("[GitClient] .git/config read failed, workspace might not be a Git repository:", err);
  }
  return null;
}
