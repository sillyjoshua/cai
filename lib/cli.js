// cai CLI entry logic
import { createInterface } from "node:readline";
import { resolveProvider, loadConfig, saveConfig } from "./config.js";
import { chat } from "./api.js";
import { PROVIDERS } from "./providers.js";
import { ansi as C, banner, hint, spinner, replyFooter, enterFullscreen, exitFullscreen, bigHeader, hline } from "./ui.js";

const HELP = `
cai — chat with any AI from your terminal

Officially supported providers:
  navyai      NavyAI          (env: NAVYAI_API_KEY)
  openrouter  OpenRouter      (env: OPENROUTER_API_KEY)
  b.ai        b.ai            (env: BAI_API_KEY)

Usage:
  npm run cli                       # interactive chat (default provider)
  npm run cli -- -p <provider>      # pick a provider for this session
  npm run cli -- "your question"    # one-shot prompt
  npm run cli -- -p openrouter "hi" # one-shot with a specific provider

Commands (inside a chat session):
  /help        show commands
  /exit        quit
  /reset       clear conversation history
  /provider    show current provider & model

Config commands:
  npm run cli -- config set-default <provider>
  npm run cli -- config set-model <provider> <model>
  npm run cli -- config set-key <provider> [key]   # stores key in ~/.config/cai/config.json
  npm run cli -- config add <name> <baseUrl> [model]   # register ANY OpenAI-compatible provider
  npm run cli -- config list
`;

function parseArgs(argv) {
  const args = { provider: null, prompt: null, command: null, rest: [] };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "-p" || argv[i] === "--provider") {
      args.provider = argv[++i];
    } else if (argv[i] === "-h" || argv[i] === "--help" || argv[i] === "help") {
      args.command = "help";
    } else {
      rest.push(argv[i]);
    }
  }
  if (!args.command && rest.length) {
    if (rest[0] === "config") {
      args.command = "config";
      args.rest = rest.slice(1);
    } else {
      args.prompt = rest.join(" ");
    }
  }
  return args;
}

async function oneShot(provider, prompt) {
  let full = "";
  const spin = spinner();
  try {
    for await (const delta of chat(provider, [{ role: "user", content: prompt }])) {
      spin.stop();
      process.stdout.write(delta);
      full += delta;
    }
  } finally {
    spin.stop();
  }
  process.stdout.write("\n");
  return full;
}

async function repl(provider) {
  enterFullscreen();

  // Ctrl+C exits cleanly and restores the terminal
  process.on("SIGINT", () => {
    exitFullscreen();
    hint("\n  interrupted — goodbye ✦\n");
    process.exit(0);
  });

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const history = [];
  let running = true;

  rl.on("SIGINT", () => {
    running = false;
    exitFullscreen();
    console.log("\n  goodbye ✦\n");
    process.exit(0);
  });

  bigHeader(provider);
  hline();

  while (running) {
    let line;
    try {
      line = await new Promise((r) => rl.question(`${C.green}${C.bold}>${C.reset} `, r));
    } catch {
      break; // stdin closed
    }
    const input = line.trim();
    if (!input) continue;

    if (input === "/exit" || input === "/quit" || input === "/bye") break;
    if (input === "/clear" || input === "/reset") {
      history.length = 0;
      // repaint a clean screen with the header
      process.stdout.write("\x1b[2J\x1b[H");
      bigHeader(provider);
      hline();
      continue;
    }
    if (input === "/provider") {
      console.log(`\n${C.magenta}${provider.name}${C.reset} ${C.gray}·${C.reset} ${C.cyan}${provider.model}${C.reset}\n`);
      continue;
    }
    if (input === "/help") {
      hint("\n  /exit       quit cai\n  /reset      clear the screen and start a new chat\n  /provider   show current provider & model\n");
      continue;
    }

    history.push({ role: "user", content: input });
    let reply = "";
    const spin = spinner();
    try {
      let first = true;
      for await (const delta of chat(provider, history)) {
        if (first) {
          spin.stop();
          process.stdout.write(`${C.cyan}${C.bold}✻${C.reset} `);
          first = false;
        }
        process.stdout.write(delta);
        reply += delta;
      }
      spin.stop();
      if (!reply.trim()) throw new Error(`${provider.name} returned an empty response — check your model name (${provider.model})`);
      history.push({ role: "assistant", content: reply });
      replyFooter(spin.elapsed, reply.length);
      console.log();
    } catch (err) {
      spin.stop();
      history.pop();
      console.error(`${C.red}${C.bold}✗ error${C.reset} ${err.message ?? err}\n`);
    }
    hline(C.dim);
  }

  exitFullscreen();
  hint("\n  goodbye ✦\n");
  rl.close();
}

async function configCmd(rest) {
  const cfg = loadConfig();
  const [sub, ...args] = rest;
  switch (sub) {
    case "set-default": {
      cfg.defaultProvider = args[0];
      saveConfig(cfg);
      console.log(`default provider set to ${args[0]}`);
      break;
    }
    case "set-model": {
      cfg.models = { ...cfg.models, [args[0]]: args[1] };
      saveConfig(cfg);
      console.log(`${args[0]} model set to ${args[1]}`);
      break;
    }
    case "set-key": {
      const provider = args[0];
      if (!provider) throw new Error("usage: cai config set-key <provider> [key]");
      let key = args[1] || "";
      if (!key) {
        const { createInterface } = await import("node:readline/promises");
        const rl = createInterface({ input: process.stdin, output: process.stdout });
        key = await rl.question(`API key for ${provider}: `);
        rl.close();
      }
      cfg.apiKeys = { ...cfg.apiKeys, [provider]: key.trim() };
      saveConfig(cfg);
      console.log(`key for ${provider} saved to ~/.config/cai/config.json`);
      break;
    }
    case "add": {
      const [name, baseUrl, model] = args;
      if (!name || !baseUrl) throw new Error("usage: cai config add <name> <baseUrl> [model]");
      cfg.customProviders = {
        ...cfg.customProviders,
        [name]: { baseUrl, model: model || "", apiKeyEnv: `CAI_${name.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY` },
      };
      saveConfig(cfg);
      console.log(`custom provider "${name}" added (${baseUrl}) — use with: npm run cli -- -p ${name} "..."`);
      break;
    }
    case "list": {
      console.log("official:", Object.keys(PROVIDERS).join(", "));
      const custom = Object.keys(cfg.customProviders || {});
      console.log("custom: ", custom.length ? custom.join(", ") : "(none)");
      console.log("default:", cfg.defaultProvider || "navyai");
      break;
    }
    default:
      console.log("usage: cai config <set-default|set-model|set-key|add|list>");
  }
}

export async function runCli(argv) {
  const args = parseArgs(argv);

  if (args.command === "help") return console.log(HELP);

  if (args.command === "config") {
    if (!args.rest.length) return console.log("usage: cai config <set-default|set-model|set-key|add|list>");
    return configCmd(args.rest);
  }

  const provider = resolveProvider(args.provider);
  if (args.prompt) return oneShot(provider, args.prompt);
  return repl(provider);
}
