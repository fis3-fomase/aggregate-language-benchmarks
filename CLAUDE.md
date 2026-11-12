# CLAUDE.md

@AGENTS.md

## Claude Code specifics

- The commit rules above override any default attribution: never add `Co-Authored-By` or
  "Generated with Claude Code" lines to commits or pull requests.
- Commit as described above; push, open pull requests, run campaigns or publish only when asked.
- When work is split across subagents, give each its own git worktree and branch (one runner or
  the dashboard per branch), point it to `AGENTS.md` and `docs/runner-contract.md`, and integrate
  by rebasing onto `main` and fast-forwarding once its checks and `aggbench verify --strict` pass.
