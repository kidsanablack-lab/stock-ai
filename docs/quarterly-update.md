# Updating company pages after an earnings report

One company at a time. The numbers come from `data/raw` (fetched), the words and typed numbers come from
`content/companies/<slug>.json` (a person or an AI writes them). A fetch moves the numbers at once; the content file
does not move until someone edits it. Until then the page says one thing and counts another. This routine closes that gap.

## The steps

0. **Commit** `data/raw` and `data/computed` (and the content files). A fetch overwrites them, and a commit is the way back.
1. **Fetch**: `npx tsx --env-file=.env.local scripts/fetch-company-data.ts <TICKER>`
   - It prints what changed against the saved file: `NEW QUARTER`, `NEW FISCAL YEAR` (the 10-K is in), and the price.
   - If a call the page needs fails, nothing is saved and the old files stay. Run it again later. `--force` saves anyway.
   - Fetch after the US market has closed, and not on a weekend, so the price in the file is a close.
2. **See what is out of date**: `npx tsx --env-file=.env.local scripts/status.ts --problems`
   - `STALE` means `data/raw` has a quarter that ends after `meta.latestReportDate`: the page describes an older quarter than its numbers.
   - A company with no new quarter does not show as STALE. It still needs a price refresh (see below) because its price date gets old.
3. **Get the checklist**: `npx tsx --env-file=.env.local scripts/update-company.ts <slug>` (`--short` or `--text` change how much it prints).
4. **Edit** `content/companies/<slug>.json` for the items in the checklist. Every typed number needs a source in `_sources` or the words "to confirm".
5. **Build**: `npx tsx --env-file=.env.local scripts/build-all.ts <slug>`. Fix what it stops on.
6. **Review**: `npx tsx --env-file=.env.local scripts/review-company.ts <slug> --list`. Check each typed number against the filing.
7. **Dry run**: `npx tsx --env-file=.env.local scripts/seed-company.ts --dry-run <slug>`, then without `--dry-run` to save.
8. **Commit** the new data and the content file.

## Price-only refresh (no new quarter)

Set `meta.priceDate` (the date of the quote) and `meta.updated`. Then read the texts that quote a price, a P/E, a market cap or an
analyst target (the valuation texts, `hero.source`, `bottomLine`), and the typed items the checklist lists under part 6
(`options.analystTargets`, `valuation.history.extraMultiples`, `valuation.field.max`). Everything else follows the data.

## What the build stops on, and what it does not

The build stops when: `priceDate` is more than 5 days from the fetch; `updated` is before `priceDate`; `data.regions` do not add up to the revenue of the
period they name; a one-time item names a quarter that is not in `data/raw`; a placeholder, `NaN` or `TODO` is left in the page; a required key is missing.

The build does **not** notice, so the checklist lists them:

- The quarter and year labels of `whatChanged.growth.bars` are typed. The values come from the newest quarters in `data/raw`. If the quarters move and the labels do not, a bar carries the wrong name.
- `meta.latestQuarterName` is not compared with the dates in `data/raw`.
- A one-time item that has left the last 12 months stops changing P/E and the fair value, but the texts that talk about it stay.
- `balanceLatest` that is older than the new annual balance sheet is still used.
- A typed number in a text (guidance, backlog, debt, shares) is true for the quarter it was typed in. Nothing compares it with a source.
- A typed `valuation.field.max` that is too small for the new price.
- Constants in `numbers` that have a quarter in their name (`DEBT_Q3`) keep the name after the value changes.

## Which parts of the content file change when

**Every quarter**

- `meta` (price date, updated, quarter name, report date), `numbers`, `oneTimeItems`, `balanceLatest`
- `data.regions` and `data.products` when their period is `latestQuarter`
- `hero.source` (next report date), `summary`, `scoreReasons` (typed parts), `spotlight`, `whatChanged` (all of it), `signalsToWatch` (all of it)
- `valuation` texts that quote typed multiples, targets or sources, `bottomLine`, `closing` (typed numbers in the reasons)
- `strengthsRisks` evidence that is typed, `competitors.shares` and `caveatExtra` when they hold numbers
- `sourcesMethod.documents` and `freshness` (typed dates and periods)

**Once a year, when the 10-K is in** (the checklist shows `NEW FISCAL YEAR` at fetch time)

- `data.regions` and `data.products` when their period is `lastFiscalYear` or `previousFiscalYear`
- `valuation.history.peBars` if typed, and typed notes in `financialHighlights`, `profitHistory`, `cashAndReturns` (for example prior-year ROIC, share counts, dividend per share)
- `balanceLatest`: remove it when the annual balance sheet is newer
- Evidence numbers in `moatEcosystem`

**Only by decision**: `dcf.cases`, `formulaOverrides`, the moat and reliance wording, `scoreInputs.overrides`.

## Conventions that make the next update easier

- In `numbers`, name a constant for what it is (`DEBT_LATEST`, `AWS_YEAR_AGO`), not for the quarter it was typed in.
- Put every typed number's source in `_sources`, keyed by the constant names. The checklist prints the source next to each constant.
- When a text can use a placeholder (`{{q.yoy.4|1}}`) instead of a typed number, use the placeholder: it follows the data.