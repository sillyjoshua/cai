# cai

`cai` is a **CLI** (not an app) for chatting with any AI provider from your terminal.

Officially supported providers:
- **NavyAI** (`NAVYAI_API_KEY`)
- **OpenRouter** (`OPENROUTER_API_KEY`)
- **b.ai** (`BAI_API_KEY`)

Plus *any* other OpenAI-compatible endpoint via `cai config add`.

## Run it

```bash
npm run cli                        # interactive chat with the default provider
npm run cli -- -p openrouter       # chat using OpenRouter
npm run cli -- "explain closures"  # one-shot prompt
```

Set your API key as an environment variable, or store it:

```bash
npm run cli -- config set-key navyai
```

## Config commands

```bash
npm run cli -- config set-default openrouter   # change default provider
npm run cli -- config set-model openrouter meta-llama/llama-3-70b-instruct
npm run cli -- config add myai https://api.example.com/v1 my-model
npm run cli -- config list
```

Custom keys are stored in `~/.config/cai/config.json`. Requires Node.js ≥ 18. No dependencies.
