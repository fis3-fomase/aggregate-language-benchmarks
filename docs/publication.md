# Local benchmarks and GitHub Pages

Source code lives on `main`. GitHub Actions checks code, builds the container and verifies runner
semantics, but never runs a timing, memory or communication campaign. All published measurements
come from campaigns selected and executed on the reference machine.

## Publish an existing campaign

Install Node.js, npm, uv and Git locally, then install the dashboard dependencies once:

```bash
npm --prefix dashboard ci
```

Build a local preview using explicit results files:

```bash
./bench publish results/full-<timestamp>.jsonl --prepare-only
```

Open `results/site/index.html`. Several `.jsonl` arguments can be supplied to compare runs in the
same page. Publication never picks up files implicitly from `results/` and never reruns benchmarks.

When ready to publish:

```bash
./bench publish results/full-<timestamp>.jsonl
```

This rebuilds the single-file dashboard on your machine, embeds the selected records, generates the
CSV, Markdown and LaTeX summaries, and pushes a normal commit to `origin/gh-pages`. A temporary Git
checkout keeps the source branch and working tree unchanged; no force push is used. You can select
another Git remote with `--remote <name>` or another preview directory with `-o <directory>`.

The published files are:

- `index.html`: the interactive dashboard, with the measurements embedded.
- `measurements.jsonl`: the exact published measurement snapshot.
- `summary.csv`, `summary.md`, `summary.tex`: downloadable reports.
- `publication.json`: publication time, dashboard revision, input filenames, run IDs, record count
  and SHA-256 of `measurements.jsonl`. The original machine, source revision and framework versions
  remain inside each measurement record. Rebuilding the dashboard does not change that provenance.
- `.nojekyll`: GitHub Pages serves the already-built static files.

Only these files are copied to the publication branch. Repeated publications retain the branch's
history, so previous snapshots remain available through Git. The source repository does not grow
with every raw run.

## One-time repository setup

Create a dedicated repository, add it as `origin`, and push `main`. After the first local publication
creates `gh-pages`, configure **Settings → Pages → Deploy from a branch → gh-pages → /(root)**.
GitHub handles serving the static snapshot; the build and all measurements happen locally.

Enable the existing Renovate GitHub App for the repository. Merely committing `renovate.json` does
not grant the app access to a new repository when the organization installation uses selected
repositories. The configuration disables automerge and marks runtime/framework PRs with
`benchmark-required` and local review instructions.

## Review runtime and framework updates

1. Check out the dependency PR locally, using `gh pr checkout <number>`.
2. Rebuild its image with `./bench build` and run `./bench verify --strict`.
3. Run `./bench run --cpuset <cpu> --suite full` on the same reference machine and CPU allocation as
   the baseline. Keep other load and the measurement protocol comparable.
4. Compare the new `.jsonl` with the published baseline locally. Check missing values and failed
   modes as well as performance. Record the comparison in the PR before merging.
5. Merge the reviewed update, return to the updated `main` branch, and publish the accepted `.jsonl`
   with `./bench publish`. The measured source revision in the records continues to identify the
   PR revision that actually produced them.

Renovate tracks framework manifests and annotated Containerfile toolchain versions, including
CPython (standard and free-threaded interpreters share one pin), MicroPython, Node.js, Java, Rust and
Wasmtime. GCC and Clang come from Ubuntu packages, so their updates follow the pinned base image and
its package repositories rather than independent compiler-version PRs. Native benchmark builds
outside the container use installed tools; updating a Containerfile pin does not upgrade the host.
