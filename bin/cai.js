#!/usr/bin/env node
// cai — a CLI for talking to (almost) any AI provider.
// Officially supported providers: NavyAI, OpenRouter, b.ai
// Any other OpenAI-compatible endpoint can be used via `cai config add`.

import { runCli } from "../lib/cli.js";

runCli(process.argv.slice(2)).catch((err) => {
  console.error(`\x1b[31m[error]\x1b[0m ${err.message ?? err}`);
  process.exit(1);
});
