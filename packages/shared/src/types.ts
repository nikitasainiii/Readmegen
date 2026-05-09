export interface RepoFile {
  path: string;
  content: string;
}

export interface RepoData {
  owner: string;
  repo: string;
  branch: string;
  provider: 'github' | 'gitlab';
  files: RepoFile[];
  tree: string[];
}

export interface Analysis {
  repoName: string;
  primaryLanguage: string;
  frameworks: string[];
  packageManager: string;
  scripts: Record<string, string>;
  dependencies: { name: string; version: string }[];
  devDependencies: string[];
  entryPoints: string[];
  hasDocker: boolean;
  hasCICD: boolean;
  license: string | null;
  description: string | null;
  existingReadme: boolean;
  defaultBranch?: string;
}

export type ReadmeStyle = 'minimal' | 'detailed' | 'showcase';

export interface PushParams {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  readmeContent: string;
  commitMessage: string;
  openPR: boolean;
  prBranch?: string;
}

export interface PushResult {
  success: boolean;
  url: string;
}
