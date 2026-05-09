import { RepoData, Analysis } from "@readmegen/shared";

export function analyzeRepo(repoData: RepoData): Analysis {
  const filesMap = new Map<string, string>();
  for (const f of repoData.files) {
    filesMap.set(f.path, f.content);
  }

  const lowercaseTree = repoData.tree.map(t => t.toLowerCase());

  // 1. Detect Has Docker & CI/CD
  const hasDocker = lowercaseTree.some(t => 
    ["dockerfile", "docker-compose.yml", "docker-compose.yaml"].includes(t) ||
    t.includes("/dockerfile")
  );
  
  const hasCICD = lowercaseTree.some(t => 
    t.startsWith(".github/workflows/") || 
    t === ".gitlab-ci.yml" ||
    t === "azure-pipelines.yml" ||
    t === "jenkinsfile"
  );

  const existingReadme = lowercaseTree.some(t => 
    ["readme.md", "readme.txt", "readme"].includes(t)
  );

  // 2. Initialize Language Counts for fallback detection
  const langCounts: Record<string, number> = {
    TypeScript: 0,
    JavaScript: 0,
    Python: 0,
    Rust: 0,
    Go: 0,
    PHP: 0,
    Ruby: 0,
    Java: 0,
    "C#": 0
  };

  for (const path of repoData.tree) {
    const ext = path.split(".").pop()?.toLowerCase();
    if (ext === "ts" || ext === "tsx") langCounts["TypeScript"]++;
    else if (ext === "js" || ext === "jsx" || ext === "mjs" || ext === "cjs") langCounts["JavaScript"]++;
    else if (ext === "py") langCounts["Python"]++;
    else if (ext === "rs") langCounts["Rust"]++;
    else if (ext === "go") langCounts["Go"]++;
    else if (ext === "php") langCounts["PHP"]++;
    else if (ext === "rb") langCounts["Ruby"]++;
    else if (ext === "java") langCounts["Java"]++;
    else if (ext === "cs") langCounts["C#"]++;
  }

  // 3. Extract Language, Description, License, Scripts, Dependencies, PackageManager
  let primaryLanguage = "other";
  let packageManager = "unknown";
  let description: string | null = null;
  let license: string | null = null;
  let scripts: Record<string, string> = {};
  const dependencies: { name: string; version: string }[] = [];
  const devDependencies: string[] = [];
  const frameworksSet = new Set<string>();

  // Filter helper for dev dependencies and test tools
  const isSkipDependency = (name: string): boolean => {
    const lower = name.toLowerCase();
    return (
      lower.includes("eslint") ||
      lower.includes("prettier") ||
      lower.includes("@types/") ||
      lower.includes("jest") ||
      lower.includes("mocha") ||
      lower.includes("chai") ||
      lower.includes("vitest") ||
      lower.includes("cypress") ||
      lower.includes("husky") ||
      lower.includes("lint-staged") ||
      lower === "typescript"
    );
  };

  // Node (package.json) analysis
  const packageJsonContent = filesMap.get("package.json");
  if (packageJsonContent) {
    try {
      const pkg = JSON.parse(packageJsonContent);
      primaryLanguage = (pkg.dependencies?.typescript || pkg.devDependencies?.typescript || lowercaseTree.some(t => t.endsWith(".ts")))
        ? "TypeScript"
        : "JavaScript";
      
      description = pkg.description || null;
      license = pkg.license || null;
      
      if (pkg.scripts) {
        scripts = pkg.scripts;
      }

      // Read package manager from workspace locks
      if (lowercaseTree.includes("pnpm-lock.yaml")) {
        packageManager = "pnpm";
      } else if (lowercaseTree.includes("yarn.lock")) {
        packageManager = "yarn";
      } else {
        packageManager = "npm";
      }

      // Map dependencies
      if (pkg.dependencies) {
        for (const [name, version] of Object.entries(pkg.dependencies)) {
          if (!isSkipDependency(name)) {
            dependencies.push({ name, version: String(version) });
          }
          // Detect Frameworks from packages
          detectFrameworkFromNodeDep(name, frameworksSet);
        }
      }

      if (pkg.devDependencies) {
        for (const [name] of Object.entries(pkg.devDependencies)) {
          if (!isSkipDependency(name)) {
            devDependencies.push(name);
          }
          detectFrameworkFromNodeDep(name, frameworksSet);
        }
      }

    } catch (e) {
      console.error("[Analyzer] Failed to parse package.json:", e);
    }
  }

  // Python analysis
  if (lowercaseTree.includes("pyproject.toml") || lowercaseTree.includes("requirements.txt") || lowercaseTree.includes("setup.py") || lowercaseTree.includes("pipfile")) {
    primaryLanguage = "Python";
    packageManager = lowercaseTree.includes("pipfile") ? "pipenv" : "pip";
    
    // Parse requirements.txt
    const reqs = filesMap.get("requirements.txt");
    if (reqs) {
      const lines = reqs.split("\n");
      for (const line of lines) {
        const clean = line.trim();
        if (!clean || clean.startsWith("#")) continue;
        const match = clean.match(/^([a-zA-Z0-9_\-]+)([>=<~!]+[0-9a-zA-Z\.\-]+)?/);
        if (match) {
          const name = match[1];
          const version = match[2] || "latest";
          dependencies.push({ name, version });
          detectFrameworkFromPythonDep(name, frameworksSet);
        }
      }
    }

    // Parse pyproject.toml dependencies if present
    const pyproject = filesMap.get("pyproject.toml");
    if (pyproject) {
      // Very simple regex-based dependency extraction for pyproject.toml
      const depsSection = pyproject.match(/dependencies\s*=\s*\[([\s\S]*?)\]/);
      if (depsSection) {
        const matches = depsSection[1].match(/"([^"]+)"|'([^']+)'/g);
        if (matches) {
          for (const m of matches) {
            const raw = m.replace(/['"]/g, "");
            const parts = raw.split(/[>=<~!]/);
            const name = parts[0].trim();
            const version = parts[1] ? parts[1].trim() : "latest";
            dependencies.push({ name, version });
            detectFrameworkFromPythonDep(name, frameworksSet);
          }
        }
      }
    }
  }

  // Rust analysis
  if (lowercaseTree.includes("cargo.toml")) {
    primaryLanguage = "Rust";
    packageManager = "cargo";
    const cargoToml = filesMap.get("Cargo.toml");
    if (cargoToml) {
      // Simple regex parser for Cargo dependencies
      const lines = cargoToml.split("\n");
      let inDeps = false;
      for (const line of lines) {
        const clean = line.trim();
        if (clean.startsWith("[dependencies]")) {
          inDeps = true;
          continue;
        } else if (clean.startsWith("[")) {
          inDeps = false;
        }
        
        if (inDeps && clean && !clean.startsWith("#")) {
          const parts = clean.split("=");
          if (parts.length >= 2) {
            const name = parts[0].trim();
            const version = parts[1].trim().replace(/['"]/g, "");
            dependencies.push({ name, version });
            detectFrameworkFromRustDep(name, frameworksSet);
          }
        }
      }
    }
  }

  // Go analysis
  if (lowercaseTree.includes("go.mod")) {
    primaryLanguage = "Go";
    packageManager = "go";
    const goMod = filesMap.get("go.mod");
    if (goMod) {
      const lines = goMod.split("\n");
      let inRequire = false;
      for (const line of lines) {
        const clean = line.trim();
        if (clean.startsWith("require (")) {
          inRequire = true;
          continue;
        } else if (clean === ")") {
          inRequire = false;
          continue;
        }

        if (clean.startsWith("require ") && !inRequire) {
          const parts = clean.replace("require ", "").trim().split(/\s+/);
          if (parts.length >= 2) {
            dependencies.push({ name: parts[0], version: parts[1] });
            detectFrameworkFromGoDep(parts[0], frameworksSet);
          }
        } else if (inRequire && clean) {
          const parts = clean.split(/\s+/);
          if (parts.length >= 2) {
            dependencies.push({ name: parts[0], version: parts[1] });
            detectFrameworkFromGoDep(parts[0], frameworksSet);
          }
        }
      }
    }
  }

  // PHP analysis
  if (lowercaseTree.includes("composer.json")) {
    primaryLanguage = "PHP";
    packageManager = "composer";
    const composer = filesMap.get("composer.json");
    if (composer) {
      try {
        const data = JSON.parse(composer);
        if (data.require) {
          for (const [name, version] of Object.entries(data.require)) {
            if (name !== "php") {
              dependencies.push({ name, version: String(version) });
              detectFrameworkFromPHPDep(name, frameworksSet);
            }
          }
        }
      } catch (e) {
        console.error("[Analyzer] Failed to parse composer.json");
      }
    }
  }

  // Ruby analysis
  if (lowercaseTree.includes("gemfile")) {
    primaryLanguage = "Ruby";
    packageManager = "bundler";
    const gemfile = filesMap.get("Gemfile");
    if (gemfile) {
      const lines = gemfile.split("\n");
      for (const line of lines) {
        const clean = line.trim();
        if (clean.startsWith("gem ")) {
          const match = clean.match(/gem\s+['"]([^'"]+)['"](?:,\s*['"]([^'"]+)['"])?/);
          if (match) {
            const name = match[1];
            const version = match[2] || "latest";
            dependencies.push({ name, version });
            if (name === "rails") frameworksSet.add("Rails");
            else if (name === "sinatra") frameworksSet.add("Sinatra");
          }
        }
      }
    }
  }

  // Fallback language detection based on workspace extensions
  if (primaryLanguage === "other") {
    let maxCount = 0;
    let selectedLang = "other";
    for (const [lang, count] of Object.entries(langCounts)) {
      if (count > maxCount) {
        maxCount = count;
        selectedLang = lang;
      }
    }
    if (maxCount > 0) {
      primaryLanguage = selectedLang;
    }
  }

  // Makefile integration to extract additional scripts
  const makefile = filesMap.get("Makefile");
  if (makefile) {
    const lines = makefile.split("\n");
    for (const line of lines) {
      const match = line.match(/^([a-zA-Z0-9_\-]+):/);
      if (match && match[1] !== ".PHONY" && !match[1].startsWith("_")) {
        scripts[match[1]] = `make ${match[1]}`;
      }
    }
  }

  // 4. Identify Entry Points
  const entryPoints: string[] = [];
  const entryPointCandidates = [
    "src/main.ts", "src/main.tsx", "src/index.ts", "src/index.tsx", "src/main.js", "src/index.js",
    "app.ts", "app.js", "main.py", "app.py", "main.go", "main.rs", "index.js", "index.ts"
  ];
  for (const candidate of entryPointCandidates) {
    if (lowercaseTree.includes(candidate.toLowerCase())) {
      entryPoints.push(candidate);
    }
  }

  // 5. Parse License from LICENSE file if package.json didn't provide one
  if (!license) {
    const licenseFile = repoData.files.find(f => 
      ["license", "license.md", "license.txt"].includes(f.path.toLowerCase())
    );
    if (licenseFile) {
      const content = licenseFile.content.trim();
      if (content.includes("MIT License") || content.includes("MIT LICENSE")) {
        license = "MIT";
      } else if (content.includes("Apache License") || content.includes("APACHE LICENSE")) {
        license = "Apache-2.0";
      } else if (content.includes("GNU General Public") || content.includes("GPL")) {
        license = "GPL";
      } else {
        const firstLine = content.split("\n")[0].trim();
        license = firstLine.length < 30 ? firstLine : "Custom";
      }
    }
  }

  return {
    repoName: repoData.repo,
    primaryLanguage,
    frameworks: Array.from(frameworksSet),
    packageManager,
    scripts,
    dependencies: dependencies.slice(0, 20),
    devDependencies: devDependencies.slice(0, 10),
    entryPoints,
    hasDocker,
    hasCICD,
    license,
    description,
    existingReadme
  };
}

// Dep framework matchers
function detectFrameworkFromNodeDep(name: string, set: Set<string>) {
  const map: Record<string, string> = {
    react: "React",
    vue: "Vue",
    next: "Next.js",
    express: "Express.js",
    "@nestjs/core": "NestJS",
    nuxt: "Nuxt",
    svelte: "Svelte",
    "@angular/core": "Angular",
    fastify: "Fastify",
    koa: "Koa",
    gatsby: "Gatsby",
    vite: "Vite"
  };
  if (map[name]) set.add(map[name]);
}

function detectFrameworkFromPythonDep(name: string, set: Set<string>) {
  const map: Record<string, string> = {
    django: "Django",
    flask: "Flask",
    fastapi: "FastAPI",
    tornado: "Tornado",
    pyramid: "Pyramid",
    bottle: "Bottle"
  };
  if (map[name.toLowerCase()]) set.add(map[name.toLowerCase()]);
}

function detectFrameworkFromRustDep(name: string, set: Set<string>) {
  const map: Record<string, string> = {
    "actix-web": "Actix-web",
    axum: "Axum",
    rocket: "Rocket",
    warp: "Warp",
    tide: "Tide"
  };
  if (map[name.toLowerCase()]) set.add(map[name.toLowerCase()]);
}

function detectFrameworkFromGoDep(name: string, set: Set<string>) {
  if (name.includes("github.com/gin-gonic/gin")) set.add("Gin");
  else if (name.includes("github.com/labstack/echo")) set.add("Echo");
  else if (name.includes("github.com/gofiber/fiber")) set.add("Fiber");
  else if (name.includes("github.com/beego/beego")) set.add("Beego");
}

function detectFrameworkFromPHPDep(name: string, set: Set<string>) {
  if (name === "laravel/framework") set.add("Laravel");
  else if (name === "symfony/symfony") set.add("Symfony");
  else if (name === "yiisoft/yii2") set.add("Yii");
}
