# ReadmeGen Monorepo

ReadmeGen is an AI-powered README generator that fetches GitHub or GitLab repositories, analyzes codebases, crafts highly personalized, developer-style READMEs, and pushes them back via Git.

It contains:
- `backend/` — Express server doing repository crawling and AI pipeline execution.
- `web/` — High-performance React & Tailwind v3 visual interface.
- `extension/` — Universal VS Code extension wrapping the web view and syncing git remotes.
- `packages/shared/` — Common TypeScript types and schemas.

## Getting Started

1. Install pnpm dependencies:
   ```bash
   pnpm install
   ```

2. Run development servers:
   ```bash
   pnpm dev
   ```
