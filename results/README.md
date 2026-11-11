# Results

`aggbench run` writes one JSON-lines file per campaign here
(`<suite>-<UTC timestamp>.jsonl`, schema in `spec/schemas/measurement-record.schema.json`)
plus a report directory with the same name (`summary.csv`, `summary.md`, `summary.tex`,
`dashboard.html`).

Raw runs are not versioned. Curated reference runs can be committed under `baselines/`.
