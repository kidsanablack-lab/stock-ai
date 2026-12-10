# Drafting a company page with an AI (one AI, one company)

The numbers come from `data/raw` (fetched). The words and the typed numbers come from `content/companies/<slug>.json`.
This guide is for whoever writes that file: first the steps a person runs, then the brief to give the AI, then the human gate before `seed`.
Read `docs/quarterly-update.md` too: it covers events, price dates and what the build does not notice.

## Before the AI starts (a person or a script, no AI)

1. Coverage and data: `npx tsx --env-file=.env.local scripts/fetch-many.ts <TICKER>` (or `--file data/<list>.txt` for a batch).
   A ticker that FMP does not cover answers "Premium": it is skipped for now, one call used. Do not guess its numbers.
2. Start the file: `npx tsx --env-file=.env.local scripts/new-company.ts <TICKER> <slug> [--template energy]`.
   - Use the slug that the old version of the site uses for that company. A different slug leaves the old page on screen.
   - A FAIL stops the file. Standard (non-financial, USD) companies and `energy` are built. Banks, insurers, REITs and companies that report in another currency are not: write the reason down and leave them.
   - Read the "Possible one-time items" hints and the data sheet it prints. They are places to look, not facts.
3. Set `meta.priceDate` to the date of the quote timestamp (`update-company.ts <slug> --short` prints it), not the fetch day.

## The brief for the AI

Give the AI: the ticker, the slug, the printed data sheet, the skeleton file, this section, and `content/companies/nvidia.json` and `exxon-mobil.json` as examples of the format.

> You write `content/companies/<slug>.json` for one company. Replace every `TODO`. Follow these rules exactly.
>
> **Never invent.** Every number you type must come from a document you opened in this task, and its source goes in `_sources`.
> If you cannot find a number, or you only saw it on a secondary site, write the words `to confirm` next to it. If you cannot find it at all, leave the item out
> and say so in your reply. Do not fill gaps from memory. Do not write a cause for a change (why profit fell, why a margin rose) unless the document says it.
>
> **Sources, in this order.** (1) The company's own documents on sec.gov: the earnings release (8-K, Exhibit 99.1 or 99.2), the 10-Q and the 10-K.
> For the annual breakdown of sales by segment and region, the XBRL page of the note (`R<n>.htm`) is short and exact. (2) The company's investor relations press releases.
> (3) Major news outlets for events. Do not use the copied pages of other sites for a filing when the sec.gov page exists.
> The only source for prices and statements in `data/raw` is Financial Modeling Prep. Do not type a share price, market cap, P/E or analyst target yourself.
>
> **Budget: at most 8 searches or page fetches.** Suggested use:
> 1. The filing list since the last report: 8-K, 12b-25, NT 10-Q, a change of CEO or CFO, an investigation, a restatement, a new auditor, a big acquisition, a dividend or buyback change.
> 2. The earnings release (and its data exhibit): sales by product and region, guidance, the balance sheet at the quarter end (cash, debt, diluted shares), one-time items.
> 3. The 10-K segment note (annual sales by product and region, this year and the year before).
> 4. News since the release (one or two searches).
> 5. Rivals: use rivals whose `data/raw` file exists. For others use `peerIfAvailable` with a `chartNote`.
> Stop reading a page once you have the numbers you need. Do not read menus or long call transcripts.
>
> **Typed numbers.** Put every number from a filing in `numbers`, named for what it is (`DEBT_LATEST`, `GUIDE_REV`), never for the quarter (`DEBT_Q3`).
> One `_sources` line can cover several names (`"A, B, C": "the document and what it says"`). Use `{{n.NAME}}` and `{{c.NAME}}` in texts. Use placeholders (`{{pe|1}}`, `{{q.yoy.4|1}}`)
> instead of typing any number that the data already gives. Do not type a number into a text when a placeholder can give it.
>
> **Words.** English, plain, short sentences. Use ’ for the apostrophe. Say "Scope estimate" for anything Scope calculates itself. Evidence for a strength or a risk is one or two numbers.
> A risk level is 1, 2 or 3 and is Scope's own judgement. Do not write advice to buy or sell.
>
> **Events.** If the filing list shows something that changes what a reader should believe (a late filing, an investigation, a change of CEO, a guidance cut), it goes in the risks,
> the bottom line and the freshness table, not only in the numbers.
>
> **Do not run or claim tests you did not see.** Finish by listing: the files you wrote, every number that says `to confirm` and why, anything you could not find, and the documents you opened.

## What the person runs after the AI

```
npx tsx --env-file=.env.local scripts/build-company.ts <slug>
npx tsx --env-file=.env.local scripts/review-company.ts <slug> --list
npx tsx --env-file=.env.local scripts/gate-company.ts <slug>
```

The build stops on a missing number, a leftover `TODO`, a region total that is not the revenue, and similar. The gate says PASS, REVIEW or FAIL.

## The human gate before `seed`

`gate-company.ts` checks what a script can: it builds, no TODO, every typed constant has a source line and is used, "to confirm" is not too frequent, the data is not stale, the price date is recent.
It cannot see events or whether a typed number is right. A person does these:

1. Open the filing list (SEC EDGAR) and the investor relations news since `meta.updated`. Anything new that is not on the page?
2. Check `meta.priceDate` against the quote timestamp, and `meta.latestReportDate` against the release (the 10-Q can be filed later).
3. Check typed numbers against their sources:
   - the first 20 companies: every number in `review-company --list` part 3, and every `to confirm`;
   - after that: the 10 largest numbers (sales by product, guidance, debt, shares, one-time items) and every `to confirm`, for one company in five;
   - always in full: a company where the gate says REVIEW, a company with a new 8-K or 12b-25, and any company in a new industry.
4. Read the valuation: is the fair value within about a quarter to four times the price? If not, check the three DCF cases and the starting cash flow.
5. Then `seed-company.ts --dry-run <slug>`, then without `--dry-run`.

A page that is seeded with a number nobody checked is worse than a page that is not seeded yet.

## Why the file should stay small

Every quarter the same work comes back: about 60% of the file is rewritten (the first update, NVIDIA). So every typed number and every sentence about the latest quarter is paid for four times a year.
Prefer placeholders to typed numbers, put annual figures in `data` with `lastFiscalYear`, and keep the quarter-specific text short.