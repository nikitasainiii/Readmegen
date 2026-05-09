import { RepoData, RepoFile } from "@readmegen/shared";

interface GitHubTreeItem {
  path: string;
  type: string;
  size?: number;
}

interface GitLabTreeItem {
  path: string;
  type: string;
  name: string;
}

export function parseRepoUrl(url: string) {
  const cleanUrl = url.trim().replace(/\/$/, "");
  
  const githubRegex = /github\.com\/([^\/]+)\/([^\/]+)(?:\/tree\/([^\/]+))?/;
  const gitlabRegex = /gitlab\.com\/([^\/]+)\/([^\/]+)(?:\/tree\/([^\/]+))?/;
  
  let match = cleanUrl.match(githubRegex);
  if (match) {
    const owner = match[1];
    let repo = match[2];
    if (repo.endsWith(".git")) repo = repo.slice(0, -4);
    const branch = match[3] || "";
    return { provider: "github" as const, owner, repo, branch };
  }
  
  match = cleanUrl.match(gitlabRegex);
  if (match) {
    const owner = match[1];
    let repo = match[2];
    if (repo.endsWith(".git")) repo = repo.slice(0, -4);
    const branch = match[3] || "";
    return { provider: "gitlab" as const, owner, repo, branch };
  }
  
  throw new Error("Invalid repository URL. Must be a GitHub or GitLab URL.");
}

function getFilePriority(path: string): number {
  const p = path.toLowerCase();
  
  // Package definitions & lockfiles
  if (p === "package.json") return 1;
  if (["package-lock.json", "pnpm-lock.yaml", "yarn.lock"].includes(p)) return 2;
  
  // Python configuration
  if (["pyproject.toml", "requirements.txt", "setup.py", "pipfile"].includes(p)) return 3;
  
  // Rust
  if (["cargo.toml", "cargo.lock"].includes(p)) return 4;
  
  // Go
  if (["go.mod", "go.sum"].includes(p)) return 5;
  
  // PHP
  if (p === "composer.json") return 6;
  
  // Ruby
  if (p === "gemfile") return 7;
  
  // Java/JVM
  if (["build.gradle", "pom.xml"].includes(p)) return 8;
  
  // Docker
  if (["dockerfile", "docker-compose.yml", "docker-compose.yaml"].includes(p)) return 9;
  
  // CI/CD
  if (p.startsWith(".github/workflows/") && p.endsWith(".yml")) return 10;
  if (p === ".gitlab-ci.yml") return 10;
  
  // Build system
  if (p === "makefile") return 11;
  
  // Config files
  if (p.endsWith(".config.ts") || p.endsWith(".config.js") || p.endsWith(".config.mjs") || p.endsWith(".config.cjs")) return 12;
  
  // Key Entrypoints (top level or inside src)
  if (
    p === "src/main.ts" || p === "src/main.js" || p === "src/main.tsx" || p === "src/main.jsx" ||
    p === "src/index.ts" || p === "src/index.js" || p === "src/index.tsx" || p === "src/index.jsx" ||
    p === "app.ts" || p === "app.js" || p === "main.py" || p === "main.go" || p === "main.rs" ||
    p === "index.ts" || p === "index.js" || p === "app.py"
  ) return 13;
  
  // Metadata
  if (["license", "license.md", "license.txt"].includes(p)) return 14;
  if (["readme.md", "readme.txt"].includes(p)) return 15;
  
  return 999; // Non-priority file
}

export async function fetchRepo(repoUrl: string, token?: string): Promise<RepoData> {
  const { provider, owner, repo, branch: inputBranch } = parseRepoUrl(repoUrl);
  
  const headers: Record<string, string> = {
    "User-Agent": "readmegen-backend"
  };
  
  if (token) {
    if (provider === "github") {
      headers["Authorization"] = `Bearer ${token}`;
    } else {
      headers["PRIVATE-TOKEN"] = token;
    }
  }

  let branch = inputBranch;
  const files: RepoFile[] = [];
  let treePaths: string[] = [];

  if (provider === "github") {
    // 1. Resolve default branch if empty
    if (!branch) {
      const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
      if (repoRes.status === 401) throw new Error("Unauthorized GitHub access token. Please verify your credentials.");
      if (repoRes.status === 403) throw new Error("GitHub API forbidden. This is likely due to rate limits or private repo permissions.");
      if (repoRes.status === 404) throw new Error("Repository not found. Double check the owner and repo name.");
      if (!repoRes.ok) throw new Error(`Failed to fetch repo info from GitHub: ${repoRes.statusText}`);
      
      const rateRemaining = repoRes.headers.get("x-ratelimit-remaining");
      if (rateRemaining && parseInt(rateRemaining) < 10) {
        throw new Error("GitHub API rate limit is critically low (< 10 remaining). Please provide a personal access token to proceed.");
      }

      const repoData = await repoRes.json() as any;
      branch = repoData.default_branch || "main";
    }

    // 2. Fetch the recursive git tree
    const treeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`, { headers });
    if (!treeRes.ok) throw new Error(`Failed to fetch repository tree: ${treeRes.statusText} (${treeRes.status})`);
    
    const treeData = await treeRes.json() as { tree: GitHubTreeItem[] };
    treePaths = treeData.tree.map(item => item.path);

    // 3. Filter tree files based on our priority list
    let workflowCount = 0;
    const priorityItems = treeData.tree
      .filter(item => {
        if (item.type !== "blob") return false;
        const score = getFilePriority(item.path);
        if (score === 999) return false;
        if (item.path.startsWith(".github/workflows/")) {
          workflowCount++;
          if (workflowCount > 3) return false;
        }
        return true;
      })
      .map(item => ({
        path: item.path,
        priority: getFilePriority(item.path),
        size: item.size || 0
      }))
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 30); // Max 30 files

    // 4. Download file content
    for (const item of priorityItems) {
      if (item.size > 102400) {
        console.warn(`[Fetcher] Skipping file ${item.path} as it exceeds 100KB (${item.size} bytes).`);
        continue;
      }

      try {
        const fileRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${item.path}?ref=${branch}`, { headers });
        if (!fileRes.ok) continue;

        const fileData = await fileRes.json() as { encoding: string; content: string };
        if (fileData.encoding === "base64" && fileData.content) {
          const content = Buffer.from(fileData.content.replace(/\s/g, ""), "base64").toString("utf-8");
          files.push({ path: item.path, content });
        }
      } catch (err) {
        console.error(`[Fetcher] Error downloading ${item.path} from GitHub:`, err);
      }
    }

  } else {
    // GitLab Implementation
    const projectId = encodeURIComponent(`${owner}/${repo}`);
    
    // 1. Resolve default branch if empty
    if (!branch) {
      const projectRes = await fetch(`https://gitlab.com/api/v4/projects/${projectId}`, { headers });
      if (projectRes.status === 401) throw new Error("Unauthorized GitLab access token. Please verify your credentials.");
      if (projectRes.status === 404) throw new Error("GitLab repository not found. Check the project URL.");
      if (!projectRes.ok) throw new Error(`Failed to fetch project info from GitLab: ${projectRes.statusText}`);

      const projectData = await projectRes.json() as any;
      branch = projectData.default_branch || "main";
    }

    // 2. Fetch repo tree recursively (pages up to 100 items)
    const treeRes = await fetch(`https://gitlab.com/api/v4/projects/${projectId}/repository/tree?recursive=true&per_page=100`, { headers });
    if (!treeRes.ok) throw new Error(`Failed to fetch GitLab repository tree: ${treeRes.statusText} (${treeRes.status})`);
    
    const treeData = await treeRes.json() as GitLabTreeItem[];
    treePaths = treeData.map(item => item.path);

    // 3. Filter tree files
    let workflowCount = 0;
    const priorityItems = treeData
      .filter(item => {
        if (item.type !== "blob") return false;
        const score = getFilePriority(item.path);
        if (score === 999) return false;
        if (item.path.startsWith(".github/workflows/")) {
          workflowCount++;
          if (workflowCount > 3) return false;
        }
        return true;
      })
      .map(item => ({
        path: item.path,
        priority: getFilePriority(item.path)
      }))
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 30);

    // 4. Download file content
    for (const item of priorityItems) {
      try {
        // Fetch raw file to bypass JSON decoding and size issues
        const rawUrl = `https://gitlab.com/api/v4/projects/${projectId}/repository/files/${encodeURIComponent(item.path)}/raw?ref=${branch}`;
        const fileRes = await fetch(rawUrl, { headers });
        if (!fileRes.ok) continue;

        const sizeHeader = fileRes.headers.get("content-length");
        if (sizeHeader && parseInt(sizeHeader) > 102400) {
          console.warn(`[Fetcher] Skipping GitLab file ${item.path} as it exceeds 100KB.`);
          continue;
        }

        const content = await fileRes.text();
        files.push({ path: item.path, content });
      } catch (err) {
        console.error(`[Fetcher] Error downloading ${item.path} from GitLab:`, err);
      }
    }
  }

  return {
    owner,
    repo,
    branch,
    provider,
    files,
    tree: treePaths
  };
}
