# cai

**cai** is a dependency-free CLI for chatting with any AI provider from your terminal — no app, no install, no npm packages. Just Node.js 18+ and one command.

Officially supported providers:

| Provider   | API key env var       | Default model       |
| ---------- | --------------------- | ------------------- |
| **NavyAI** | `NAVYAI_API_KEY`      | `navy-default`      |
| **OpenRouter** | `OPENROUTER_API_KEY` | `openrouter/auto` |
| **b.ai**   | `BAI_API_KEY`         | `b-default`         |

Any other OpenAI-compatible endpoint works too via [`cai config add`](#using-any-other-provider).

## Quick start

```bash
# 1. Set your API key for the provider you want
npm run cli -- config set-key openrouter sk-or-your-key-here

# 2. Chat!
npm run cli -- -p openrouter
```

That's it. cai streams responses live as they're generated.

## Usage

```bash
npm run cli                        # interactive chat with the default provider
npm run cli -- -p <provider>       # chat with a specific provider
npm run cli -- "your question"     # one-shot prompt, answer printed to stdout
npm run cli -- -p navyai "hi"      # one-shot with a specific provider
npm run cli -- help                # full help
```

### Inside a chat session

| Command   | Effect                        |
| --------- | ----------------------------- |
| `/exit`   | quit                          |
| `/reset`  | clear conversation history    |
| `/provider` | show current provider/model |

## Configuration

```bash
npm run cli -- config list                              # show everything
npm run cli -- config set-default openrouter            # change default provider
npm run cli -- config set-model openrouter <model-id>   # pick a model
npm run cli -- config set-key <provider> [key]          # store an API key
```

API keys can also come from environment variables (`NAVYAI_API_KEY`, `OPENROUTER_API_KEY`, `BAI_API_KEY`) — env vars take precedence over stored keys. Keys are saved to `~/.config/cai/config.json`.

### Picking a model on OpenRouter

```bash
npm run cli -- config set-model openrouter anthropic/claude-3.5-sonnet
npm run cli -- config set-model openrouter openai/gpt-4o-mini
npm run cli -- config set-model openrouter meta-llama/llama-3.1-70b-instruct
```

Browse all model IDs at [openrouter.ai/models](https://openrouter.ai/models).

### Using ANY other provider

cai speaks the OpenAI-compatible `/chat/completions` protocol, so you can point it at anything that does:

```bash
npm run cli -- config add myai https://api.example.com/v1 my-model
npm run cli -- config set-key myai your-key
npm run cli -- -p myai "hello"
```

Custom keys use the env var `CAI_<NAME>_API_KEY`.

## How it works

```
bin/cai.js        executable entry point
lib/cli.js        REPL, argument parsing, config commands
lib/api.js        streaming OpenAI-compatible chat client (SSE)
lib/providers.js  official provider registry
lib/config.js     settings store (~/.config/cai/config.json)
```

Zero runtime dependencies. Requires Node.js ≥ 18.

## License

MIT
