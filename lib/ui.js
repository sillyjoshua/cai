// cai terminal UI helpers — no dependencies, just ANSI escapes.

const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  italic: "\x1b[3m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  magenta: "\x1b[35m",
  gray: "\x1b[90m",
  red: "\x1b[31m",
};

export const ansi = C;

export function banner(provider) {
  const lines = [
    `${C.bold}${C.cyan}✳ cai${C.reset} ${C.dim}v1.0.0${C.reset}`,
    "",
    `${C.gray}provider${C.reset}  ${C.magenta}${provider.name}${C.reset}`,
    `${C.gray}model${C.reset}     ${C.cyan}${provider.model}${C.reset}`,
  ];
  const width = Math.max(...lines.map(stripLen)) + 4;
  const top = `${C.gray}╭${"─".repeat(width)}╮${C.reset}`;
  const bot = `${C.gray}╰${"─".repeat(width)}╯${C.reset}`;
  console.log(top);
  for (const l of lines) {
    console.log(`${C.gray}│${C.reset}  ${l}${" ".repeat(Math.max(0, width - stripLen(l) - 2))}${C.gray}│${C.reset}`);
  }
  console.log(bot);
}

function stripLen(s) {
  // eslint-disable-next-line no-control-regex
  return s.replace(/\x1b\[[0-9;]*m/g, "").length;
}

export function hint(text) {
  console.log(`${C.gray}${text}${C.reset}`);
}

/** Animated braille spinner that stops on first token. Returns { tick(text), stop(finalText) } */
export function spinner(label = "thinking") {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  const start = Date.now();
  let i = 0;
  let stopped = false;

  const timer = setInterval(() => {
    if (stopped) return;
    const secs = ((Date.now() - start) / 1000).toFixed(1);
    process.stdout.write(`\r${C.gray}${frames[i++ % frames.length]} ${label}… ${secs}s${C.reset}\x1b[K`);
  }, 80);

  return {
    /** call when the first token arrives */
    stop() {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      process.stdout.write("\r\x1b[K");
    },
    get elapsed() {
      return (Date.now() - start) / 1000;
    },
  };
}

/** Footer line printed under each reply, Claude Code style */
export function replyFooter(elapsed, chars) {
  console.log(`\n${C.gray}──────────${C.reset} ${C.dim}${elapsed.toFixed(1)}s · ${chars} chars · /exit to quit${C.reset}`);
}
