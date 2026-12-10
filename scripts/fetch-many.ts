/* eslint-disable @typescript-eslint/no-explicit-any */
// Fetches many tickers, one after the other, with scripts/fetch-company-data.ts. It replaces check-fmp-coverage.ts for a big list:
// a ticker that FMP does not cover costs one call (the quote), a covered ticker is saved at once (about 14 calls), so nothing is fetched twice.
//
// Run:  npx tsx --env-file=.env.local scripts/fetch-many.ts --file data/sp500.txt
//       npx tsx --env-file=.env.local scripts/fetch-many.ts COST WMT KO CAT LLY ADBE
//       npx tsx --env-file=.env.local scripts/fetch-many.ts --file data/sp500.txt --limit 25 --pause 3000
//
// Options:
//   --file <path>   tickers separated by spaces, commas or new lines (a # starts a comment)
//   --limit <n>     stop after n tickers that were actually fetched or blocked (skipped ones do not count)
//   --pause <ms>    wait between two tickers (default 1500). Set it from the limits of your FMP plan.
//   --force         fetch again even when data/raw/<TICKER>.json exists (default: skip it, so a stopped run can be started again)
//
// It writes data/coverage/fetch-many.json (every result) and data/coverage/fetch-blocked.txt (the blocked tickers).
// Exit code 1 only when a ticker FAILED (a call failed, nothing saved). Blocked and skipped tickers are not failures.
// The tickers are not checked for being a standard company. scripts/new-company.ts does that, one company at a time.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

type Result = { ticker: string; status: "saved" | "blocked" | "failed" | "skipped"; note: string };

function parse(argv: string[]) {
  const tickers: string[] = [];
  let file: string | null = null;
  let limit = Infinity;
  let pause = 1500;
  let force = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--file") file = argv[++i] ?? null;
    else if (a === "--limit") limit = Number(argv[++i]);
    else if (a === "--pause") pause = Number(argv[++i]);
    else if (a === "--force") force = true;
    else if (a.startsWith("--")) throw new Error(`Unknown option ${a}`);
    else tickers.push(a);
  }
  if (!(limit > 0)) throw new Error("--limit must be a positive number");
  if (!(pause >= 0)) throw new Error("--pause must be a number of milliseconds");
  if (file) {
    if (!existsSync(file)) throw new Error(`File not found: ${file}`);
    const text = readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.replace(/#.*$/, ""))
      .join(" ");
    tickers.push(...text.split(/[\s,]+/));
  }
  const list = [...new Set(tickers.map((t) => t.trim().toUpperCase()).filter(Boolean))];
  if (list.length === 0) throw new Error("Give tickers (for example COST WMT) or --file data/sp500.txt");
  const bad = list.filter((t) => !/^[A-Z0-9.\-]+$/.test(t));
  if (bad.length) throw new Error(`Not tickers: ${bad.join(", ")}`);
  return { tickers: list, limit, pause, force };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const lastLines = (s: string, n = 2) => s.trim().split("\n").filter(Boolean).slice(-n).join(" | ");

async function main() {
  const { tickers, limit, pause, force } = parse(process.argv.slice(2));
  console.log(`${tickers.length} tickers. Pause ${pause} ms between tickers. A covered ticker uses about 14 FMP calls, a blocked one 1.\n`);

  const results: Result[] = [];
  let worked = 0;
  for (const t of tickers) {
    if (worked >= limit) break;
    if (!force && existsSync(`data/raw/${t}.json`)) {
      results.push({ ticker: t, status: "skipped", note: "data/raw file exists (use --force to fetch again)" });
      console.log(`SKIP     ${t}`);
      continue;
    }
    const r = spawnSync("npx", ["tsx", "--env-file=.env.local", "scripts/fetch-company-data.ts", t], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    worked++;
    const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`;
    if (r.status === 0) {
      const profile = /Profile: (.*)/.exec(out)?.[1] ?? "";
      results.push({ ticker: t, status: "saved", note: profile });
      console.log(`SAVED    ${t}  ${profile}`);
    } else if (r.status === 2) {
      results.push({ ticker: t, status: "blocked", note: "FMP says Premium" });
      console.log(`BLOCKED  ${t}`);
    } else {
      const note = lastLines(out) || `exit code ${r.status}`;
      results.push({ ticker: t, status: "failed", note });
      console.log(`FAILED   ${t}  ${note}`);
    }
    await sleep(pause);
  }

  const by = (s: Result["status"]) => results.filter((x) => x.status === s);
  mkdirSync("data/coverage", { recursive: true });
  writeFileSync("data/coverage/fetch-many.json", JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
  writeFileSync("data/coverage/fetch-blocked.txt", by("blocked").map((r) => r.ticker).join("\n") + "\n");
  console.log(`\n${by("saved").length} saved, ${by("blocked").length} blocked, ${by("failed").length} failed, ${by("skipped").length} skipped, ${tickers.length - results.length} not reached.`);
  if (by("failed").length) console.log("Failed: " + by("failed").map((r) => r.ticker).join(", ") + ". Run again later: saved tickers are skipped.");
  console.log("Saved: data/coverage/fetch-many.json and data/coverage/fetch-blocked.txt");
  if (by("failed").length) process.exit(1);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});