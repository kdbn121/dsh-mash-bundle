# mash-dsh-bundle

MASH rules for DeepSeek Harness (dsh). MIT, Copyright (c) 2026 MASH.

## What it adds

- A system prompt section that holds the MASH output rules: answer first, lists over
  paragraphs, British English, every fact kept, no em dashes and no en dashes, and a
  rule against spending Claude or Anthropic tokens while a free or local model can
  do the job.
- A `mash_mashwood` tool that rewrites a passage into MASHWOOD style at the `bare`,
  `standard` or `tight` level.
- A `mash_model_pick` tool that returns the model routing table for this machine,
  so a job goes to the free NVIDIA tier or a local Ollama model by default.

## Install

```sh
dsh plugin --profile web add github:kdbn121/dsh-mash-bundle
```

The package is plain JavaScript with no build step, so no build permission is needed.

## Layout

| File | Purpose |
|---|---|
| `package.json` | bundle manifest, declares `dsh.bundle.patch` and `engines.dsh` |
| `index.js` | the plugin: prompt section and two tools |
| `cordis.patch.yml` | the layer applied when a profile lists this bundle |

## Licence

MIT. Copyright (c) 2026 MASH.
