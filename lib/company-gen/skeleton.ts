/* eslint-disable @typescript-eslint/no-explicit-any */
// The first draft of content/companies/<slug>.json for a new company (used by scripts/new-company.ts).
//
// Two kinds of text are written here:
//   - generic wording that is true for any standard company, built from {{placeholders}} (so the numbers come from the data)
//   - "TODO" for everything only a person or an AI can know: what the company sells, guidance, news, risks, rivals, sources.
// The build refuses to finish while any "TODO" is left in the page, and says where it is.
// Keys that are not used (for example valuation.history.exName when there is no one-time item) can stay as they are.
//
// Template "energy": the same skeleton, with the fair value starting from the average yearly free cash flow (dcf.startFcf "avg5y"),
// the valuation texts written for that, and extra TODO lines for the numbers that FMP does not have (production, reserves, realized prices).

const T = "TODO";

export type SkeletonInfo = {
  ticker: string;
  shortName: string;
  priceDate: string;
  updated: string;
  latestQuarterName: string;
  /** The last 4 quarters, oldest first. */
  bars: { quarter: string; fy: string }[];
  /** "standard" (default) or "energy". */
  template?: string;
};

const todoItems = (n: number, make: (i: number) => any) => Array.from({ length: n }, (_, i) => make(i));

export function buildSkeleton(i: SkeletonInfo): any {
  const template = i.template ?? "standard";
  const sk = {
    _todo: [
      "Replace every TODO. The build stops while one is left, and says where.",
      "meta.kind: a few words, for example 'software and cloud'. Confirm this is a standard company (not a bank, insurer, energy or real estate company).",
      "meta.latestReportDate: the date the company published its latest quarter (YYYY-MM-DD).",
      "meta.priceDate: the date of the share price in data/raw. It was set from the fetch time, check it.",
      "dcf.cases: decide bear, base and bull (0.08 means 8%). The three numbers on the Apple page are 4%/3%/2.5%/9%, 8%/6%/3%/8%, 12%/8%/3.5%/8% (growth years 1-5, years 6-10, after year 10, discount rate).",
      "oneTimeItems: add every one-time gain or charge in the last 12 months that the company itself discloses (amount, quarter, tax rate or per-share effect, source). If none, leave the list empty.",
      "balanceLatest: add it only when the latest quarter's cash, debt and diluted shares are newer than the annual balance sheet.",
      "data.regions and data.products: from the latest filing. Give current and prior (or yoy). Region amounts should add up to the period's revenue.",
      "scoreInputs.topProductShare: the largest product's share of sales in percent (the API does not have it).",
      "Delete any key you do not need (for example hero.logo). Numbers typed in text must come from a filing or a press source, or say 'to confirm'.",
    ] as string[],
    meta: {
      ticker: i.ticker,
      shortName: i.shortName,
      kind: T,
      template,
      priceDate: i.priceDate,
      updated: i.updated,
      latestQuarterName: i.latestQuarterName,
      latestReportDate: T,
    },
    numbers: {},
    oneTimeItems: [],
    data: {
      regions: [
        { name: `${T} region 1`, current: null, prior: null },
        { name: `${T} region 2`, current: null, prior: null },
      ],
      products: [{ name: `${T} product 1`, valueB: null, priorB: null, note: T }],
    },
    calc: {},
    scoreInputs: { topProductShare: { value: null, label: T } },
    dcf: { cases: todoItems(3, () => ({ g1: null, g2: null, gt: null, r: null })) } as any,
    traceNotes: {},
    formulaOverrides: {},
    sections: {
      hero: {
        name: `${T} full company name`,
        sector: T,
        logo: `${T} (a file under /public/logos, or delete this key)`,
        description: `${T} two sentences: what it sells and how it earns its money`,
        factsOver: {},
        source:
          "Financials from {{co.short}}’s {{fy.last}} Form 10-K (year ended {{fy.endDate}}) and the {{dates.qName}} results (quarter ended {{dates.qEnd}}, reported {{dates.report}}). Market data as of {{priceDate}}. Next report: TODO date, and whether it is confirmed.",
      },
      summary: {
        title: "{{co.short}} in 30 seconds",
        label: "AI summary",
        text: `In the last 12 months sales grew {{ttmGrowth|1}}% to {{revLtm|money}}, and {{co.short}} kept \${{opMarginLtm|1}} of every $100 as operating profit. ${T} one or two sentences: what it sells, the growth lever and the main worry.`,
        highlight: { eyebrow: "Where the sales come from", caption: `${T} (for example: from X, FY26)`, from: "products" },
      },
      scoreReasons: {
        takeaway:
          "{{co.short}} scores {{score.total|1}} overall. Its strongest category is {{score.bestName}} ({{score.bestValue|1}} out of 10) and its weakest is {{score.worstName}} ({{score.worstValue|1}}).",
        reasons: [
          { name: "Quality", value: "{{profit.roic}}%", label: "return on invested capital in {{fy.last}}, with free cash flow at {{si.cashConversion|0}}% of net income over five years and an operating margin that moved by {{si.marginRange|1}} points", href: "#history" },
          { name: "Scale", value: "{{mcap}}", label: "market cap, with ${{revLtm|0}}B of revenue in the last 12 months", href: "#competitors" },
          { name: "Profitability", value: "{{opMarginLtm|pct1}}", label: "operating margin in the last 12 months, and {{fcfMarginRep|pct1}} of sales kept as free cash flow", href: "#highlights" },
          { name: "Revenue growth", value: "{{ttmGrowth|signed}}", label: "growth in the last 12 months, and {{a.revCagr|1}}% a year from {{fy.first}} to {{fy.last}}", href: "#latest" },
          { name: "Risk", value: "{{si.topProductShare|1}}%", label: "of sales from its largest product line ({{top.label}}). Net debt divided by EBITDA is {{si.netDebtEbitda|2}}, and the worst year of sales growth was {{si.worstGrowth|1}}%", href: "#strengths-risks" },
          { name: "Valuation", value: "{{pe|1}}×", label: "P/E, against its own 5-year average of {{peAvg|1}}×", href: "#valuation" },
        ],
      },
      whatChanged: {
        title: {
          if: "q.yoy.4",
          then: `Sales grew {{q.yoy.4|1}}% to {{q.rev.4|money}} in {{dates.qName}}, and the operating margin was {{q.opm.4|1}}% (${T} the main reason)`,
          else: `Sales fell {{abs(q.yoy.4)|1}}% to {{q.rev.4|money}} in {{dates.qName}}, and the operating margin was {{q.opm.4|1}}% (${T} the main reason)`,
        },
        lead: "What changed since the last report: {{dates.qName}}, the quarter ended {{dates.qEnd}} (reported {{dates.report}}). The next report is on the calendar under Signals to watch.",
        metricNotes: {
          Revenue: "Sales for the quarter, {{q.yoy.4|signed}} from a year earlier.",
          "Operating income": "The operating margin was {{q.opm.4|1}}% against {{q.opm.0|1}}% a year ago.",
          "Net income": "Net income for the quarter. When one-time items are present, operating income is the cleaner measure.",
          "Free cash flow": "Operating cash flow minus spending on equipment and buildings, calculated by Scope.",
        },
        growth: {
          bars: i.bars,
          verdictLabel: { if: "q.yoy.4 - q.yoy.3", then: "Picking up", else: "Slowing" },
          verdict: {
            if: "q.yoy.4 - q.yoy.3",
            then: "Sales growth picked up to {{q.yoy.4|1}}% from {{q.yoy.3|1}}% a quarter earlier.",
            else: "Sales growth eased to {{q.yoy.4|1}}% from {{q.yoy.3|1}}% a quarter earlier.",
          },
          watch: `${T} what the company guides for the next quarter (revenue and margin), with the source`,
        },
        estimates: [],
        good: todoItems(2, () => ({ title: T, detail: T, meaning: T })),
        watch: todoItems(2, () => ({ title: T, detail: T, meaning: T })),
        source:
          "Sources: {{co.short}} {{dates.qName}} results (reported {{dates.report}}). Quarterly revenue, net income and free cash flow come from the saved API data; operating income is calculated by Scope from the operating margin. TODO add the press sources used.",
      },
      signalsToWatch: {
        title: `${T} next report headline: what has to hold, with the guided numbers`,
        lead: "A few numbers will show whether {{co.short}}’s next quarter is good or not. Each one shows where last quarter, a year ago and the company’s own guidance sit, and what counts as strong or weak.",
        next: { date: `${T} for example: Around Tuesday, Jan 19, 2027 (tentative)`, note: T },
        signals: [
          {
            name: "Revenue growth",
            question: T,
            guidance: T,
            format: "signedPercent",
            range: [null, null],
            weakBelow: null,
            strongFrom: null,
            yearAgo: "{{q.yoy.1|1}}",
            lastQuarter: "{{q.yoy.4|1}}",
          },
        ],
        source:
          "Sources: {{co.short}} {{dates.qName}} results for the guidance and the year-ago values. The next report date is tentative. Red and green zones are Scope’s own thresholds and are not a forecast. TODO name the guidance source.",
      },
      whereMoneyComes: {
        title: T,
        lead: T,
        labels: [T],
        periodLabel: T,
        comparedWith: T,
        donutHowToRead:
          "Each slice is what {{co.short}} sells, sized by its share of sales. Hover or tap a slice or a row to see its dollars. The pill shows growth versus the earlier period.",
        profit: {
          title: T,
          explain: T,
          revenueTotal: T,
          profitTotal: T,
          groupNames: { a: T, b: T },
          profitLabel: T,
          revenueShareA: null,
          revenueShareB: null,
          profitShareA: null,
          profitShareB: null,
          marginA: T,
          marginB: T,
          historyTitleB: T,
          historyB: [{ year: T, share: null }],
        },
        regions: {
          title: T,
          lead: T,
          focus: { name: T, value: null, yoy: null, historyTitle: T, history: [{ year: T, share: null }], note: T },
          howToRead: "Each box’s area is the region’s share of sales. The pill shows growth versus the earlier period.",
        },
        source: T,
      },
      financialHighlights: {
        title: "Sales are up {{a.revUp}}% since {{fy.first}} and operating profit {{a.opUp}}%, and free cash flow {{a.fcfStartWord}} {{a.fcfLast|money}}",
        lead: "Fiscal year {{fy.last}} (ended {{fy.endDate}}) compared with {{fy.prev}} and the four years before it.",
        source:
          "Source: {{co.short}} Form 10-K for {{fy.last}} (year ended {{fy.endDate}}), income statement and cash flow statement. Free cash flow is calculated by Scope as operating cash flow minus capital spending (purchases of property and equipment).",
      },
      valuation: {
        title: {
          above: "{{co.short}} trades about {{val.premiumAbs}}% above our base-case fair value",
          below: "{{co.short}} trades about {{val.premiumAbs}}% below our base-case fair value",
        },
        lead: "Is the share price high or low compared with what {{co.short}}’s future cash is worth, what it used to trade at, and what analysts expect?",
        field: {
          howToRead:
            "Each bar is the range of value per share from one reference point, and the dot is its middle estimate. The dashed line is today’s price: where it sits to the right of the dot, the price looks high by that measure, and to the left, low.",
        },
        implied: {
          title: "To justify ${{price|0}} from {{val.fcfBase|money}} of free cash flow, it would have to grow about {{val.needed|0}}% a year for five years",
          text: "That is {{val.needed|1}}% a year for the next 5 years, then 6% a year for 5 more and 3% after that, discounted at 8% a year. Free cash flow grew {{val.fcfGrowth|1}}% a year from {{val.fcfGrowthLabel}}.",
          note: {
            if: "bal.netCash",
            then: "About {{val.terminalSharePct}}% of the base-case value comes from after year 10, so a small change in growth or the discount rate moves the answer a lot. All three cases start from {{val.fcfBase|money}} of free cash flow in the last 12 months, add {{bal.netCash|money}} of net cash and divide by {{bal.sharesB|2}}B diluted shares. Important limit: this is the same method used for every company.",
            else: "About {{val.terminalSharePct}}% of the base-case value comes from after year 10, so a small change in growth or the discount rate moves the answer a lot. All three cases start from {{val.fcfBase|money}} of free cash flow in the last 12 months, subtract {{bal.netDebt|money}} of net debt and divide by {{bal.sharesB|2}}B diluted shares. Important limit: this is the same method used for every company.",
          },
        },
        history: {
          title: "{{co.short}}’s P/E of {{pe|1}}× is {{peGapPct}}% {{peDir}} its own 5-year average of about {{peAvgAbout}}×",
          exName: `${T} only needed when there are one-time items: the name of the P/E row without them`,
          peHowToRead:
            "P/E is the price you pay for each $1 of yearly profit. The blue bar is now, and the dashed line is the 5-year average, taken at fiscal year ends.",
          multiplesHowToRead:
            "Each bar shows how far the multiple is above or below its own 5-year average, taken at fiscal year ends. A full bar means 50% or more away from it.",
        },
        source:
          "Sources: share price ${{price|2}} ({{priceDate}}), the P/E average and analyst targets (low ${{val.targetLow}}, high ${{val.targetHigh}}, average ${{val.targetAvg}}) from Financial Modeling Prep; {{co.short}} filings for cash, debt, free cash flow and diluted shares. Fair value is Scope’s own discounted cash flow estimate under the assumptions shown, not a price target or investment advice.",
      },
      profitHistory: {
        title: "Sales grew {{a.revCagr|1}}% a year and operating profit {{a.opCagr|1}}% a year over four years",
        lead: "Five years of results, {{fy.first}} to {{fy.last}}: how fast {{co.short}} grew, how much profit it keeps from each sale, and how well it uses its money.",
        growth: {
          title: "Sales growth by year: {{a.revG.0|1}}%, {{a.revG.1|1}}%, {{a.revG.2|1}}% and {{a.revG.3|1}}%",
          note: "Sales grew {{a.revG.0|1}}% in {{fy.list.1}}, {{a.revG.1|1}}% in {{fy.list.2}}, {{a.revG.2|1}}% in {{fy.list.3}} and {{a.revG.3|1}}% in {{fy.list.4}}. The operating margin went from {{a.opMarginFirst|1}}% to {{a.opMarginLast|1}}%.",
        },
        margins: {
          title: "Operating margin is {{a.opMarginChangeAbs|1}} points {{a.opMarginDir}} than in {{fy.first}}, and {{a.opMarginLowYear}} was the low point at {{a.opMarginLow|1}}%",
          howToRead: "Each line is one margin over five years, with the ring on {{fy.last}}. The pill is the change in percentage points since {{fy.first}}.",
        },
        returns: {
          title: {
            if: "profit.roic - 8",
            then: "{{co.short}} earns more on its money than the money costs{{profit.roicTail}}",
            else: "{{co.short}} earns less on its money than the money costs{{profit.roicTail}}",
          },
          note: "ROIC is operating profit after tax divided by average shareholders’ equity plus debt. Cost of capital (8%) is Scope’s own assumption, the same as in the other company pages. Lease obligations are not counted as debt here.",
        },
        source:
          "Source: {{co.short}} Form 10-K for {{fy.first}} to {{fy.last}} (income statement, balance sheet and cash flow statement). Margins, growth rates, free cash flow and returns are calculated by Scope.",
      },
      cashAndReturns: {
        title: "{{co.short}} returned {{cash.returned5|money}} to shareholders in five years, about {{cash.returned5Pct}}% of its free cash flow",
        lead: "How much cash {{co.short}} makes, how much it gives back through buybacks and dividends, and whether it holds more cash than debt.",
        returned: {
          title: "In five years {{co.short}} returned {{cash.returned5|money}}, about {{cash.returned5Pct}}% of the {{cash.fcf5y|money}} of free cash flow it earned",
          howToRead:
            "Each year has two bars: the free cash flow {{co.short}} earned and what it paid out as dividends and buybacks. The pill is payout as a share of free cash flow, and turns dark blue above 100%.",
          fcfNote:
            "Free cash flow is cash from operations ({{a.ocfLast|money}} in {{fy.last}}) minus spending on equipment and buildings ({{a.capexLast|money}}), which leaves {{a.fcfLast|money}}.",
        },
        how: {
          title: "Dividends and buybacks took {{cash.returnedLastPct}}% of {{fy.last}} free cash flow",
          stats: [
            { label: "Returned in {{fy.last}}", value: "{{cash.returnedLast|money}}", note: "{{cash.returnedLastPct}}% of free cash flow" },
            { label: "Dividends paid in {{fy.last}}", value: "{{cash.divLast|money}}", note: "Cash paid to shareholders as dividends" },
            { label: "Buybacks in {{fy.last}}", value: "{{cash.buyLast|money}}", note: "Cash paid to buy back shares" },
          ],
        },
        cushion: {
          title: {
            if: "bal.netCashFy",
            then: "{{co.short}} held {{bal.netCashFy|money}} more cash than debt at the end of {{fy.last}}",
            else: "{{co.short}} had {{bal.netDebtFy|money}} more debt than cash at the end of {{fy.last}}",
          },
          currentRatioNote: "A ratio above 1 means current assets cover bills due within a year. At the end of {{fy.last}} the ratio was about {{cur.ratio|1}}.",
          howToRead:
            "Net cash is cash and short-term investments minus interest-bearing debt, so a negative number is net debt. Leases are not counted as debt.",
        },
        source:
          "Sources: {{co.short}} Form 10-K for {{fy.first}} to {{fy.last}} (cash flow statement and balance sheet). Buybacks are the cash paid in the year. Debt is short-term plus long-term debt, without leases. Free cash flow is calculated by Scope.",
      },
      strengthsRisks: {
        title: T,
        strengths: todoItems(3, () => ({ icon: `${T} ti-shield-check`, name: `${T} strength`, finding: T, evidence: [{ value: T, label: T }], why: T })),
        risks: todoItems(3, () => ({ icon: `${T} ti-alert-triangle`, name: `${T} risk`, level: 2, finding: T, evidence: [{ value: T, label: T }], why: T })),
        source: T,
      },
      moatEcosystem: {
        title: T,
        lead: T,
        sources: ["Network effects", "Switching costs", "Intangible assets", "Cost advantage", "Brand power"].map((name) => ({
          name,
          score: null,
          weight: null,
          test: T,
          answer: T,
          evidence: { value: T, label: T },
          wear: T,
          trend: "stable",
        })),
        notCounted: { name: "Efficient scale", text: T },
        narrowing: T,
        loop: { title: T, steps: todoItems(5, () => ({ title: T, text: T })), note: "This is a loop that can happen, not a result that is guaranteed." },
        reliance: { rows: todoItems(4, () => ({ group: `${T} group`, level: 2, who: T, gives: T, gets: T, note: T })) },
        source: T,
      },
      competitors: {
        title: T,
        lead: T,
        overviewIntro: T,
        companies: [
          { peer: i.ticker, id: i.ticker.toLowerCase(), kind: "self", desc: T },
          { id: "rival1", name: T, ticker: T, kind: "direct", desc: T, chartNote: T },
        ],
        compareIntro: T,
        caveatTickers: [i.ticker],
        source: T,
      },
      sourcesMethod: {
        sources: [
          { title: "SEC filings", topic: "Reported financials", text: "Annual (10-K) and quarterly (10-Q) reports and event reports (8-K) for {{co.short}} and its rivals. The primary source for financial figures." },
          { title: "Company investor relations", topic: "Outlook and guidance", text: "Earnings releases, slides and call transcripts published by {{co.short}}. Management’s outlook and comments come from here." },
          { title: "Market data providers", topic: "Share price, market cap, estimates and price targets", text: "Share price, market cap, fiscal-year-end multiples and analyst targets from Financial Modeling Prep. Prices are closing prices, and Scope shows the date." },
        ],
        documents: [
          { name: "{{fy.last}} annual report", date: T, type: "10-K", source: "SEC filings", use: "Business, risks and annual financials" },
          { name: "{{dates.qName}} results", date: "{{dates.report}}", type: "8-K", source: "SEC filings", use: "Latest quarter, guidance, balance sheet and cash flow" },
        ],
        freshness: [
          { dataset: "Income statement", period: "{{dates.qName}} (ended {{dates.qEnd}})", sourceDate: "{{dates.report}}", updated: "{{updated}}", status: "Verified", limit: "GAAP basis. Annual figures use {{fy.last}}. Last-12-month figures add the last four quarters." },
          { dataset: "Balance sheet", period: "{{fy.last}} year end", sourceDate: T, updated: "{{updated}}", status: "Verified", limit: "Charts and the Score use the year-end snapshot." },
          { dataset: "Cash flow", period: "{{fy.last}} plus the latest quarters", sourceDate: "{{dates.report}}", updated: "{{updated}}", status: "Verified", limit: "Last-12-month free cash flow is Scope’s calculation: operating cash flow minus capital spending." },
          { dataset: "Share price and market cap", period: "Not applicable", sourceDate: "{{priceDate}} close", updated: "{{updated}}", status: "Verified", limit: "Closing price only. It moves every trading day." },
          { dataset: "Analyst estimates and targets", period: "Next 12 months", sourceDate: T, updated: "{{updated}}", status: "Pending", limit: "Consensus differs between providers. Scope shows the range from Financial Modeling Prep." },
        ],
        source:
          "Sources: {{co.short}} filings and earnings materials and Financial Modeling Prep market data, as of {{updated}}. The score, fair value and ratings are Scope’s own methods, shown in full above.",
      },
      bottomLine: {
        title: T,
        scoreSummary: T,
        items: [
          { icon: "ti-briefcase", label: "The business", verdict: T, tone: "positive", text: T, href: "#moat", hrefLabel: "See the moat" },
          {
            icon: "ti-tag",
            label: "The price",
            verdict: { above: "Full", below: "Below our estimate" },
            tone: { above: "caution", below: "positive" },
            text: {
              above: "A P/E of {{pe|1}}× against {{peAvg|1}}× on average, and about {{val.premiumAbs}}% above our base-case fair value of ${{val.fair}}.",
              below: "A P/E of {{pe|1}}× against {{peAvg|1}}× on average, and about {{val.premiumAbs}}% below our base-case fair value of ${{val.fair}}.",
            },
            href: "#valuation",
            hrefLabel: "See the valuation",
          },
          { icon: "ti-alert-triangle", label: "What to watch", verdict: T, tone: "caution", text: T, href: "#strengths-risks", hrefLabel: "See the risks" },
        ],
        note: "This is Scope’s summary of the evidence above, not a call to buy or sell. A great business can still be a poor purchase at the wrong price.",
      },
      closing: {
        companies: todoItems(3, () => ({ name: T, ticker: T, reason: T, href: `/company/${T}`, logo: `${T} or delete this key` })),
      },
    } as Record<string, any>,
  };

  if (template === "energy") {
    sk.dcf.startFcf = "avg5y";
    sk._todo.push(
      "ENERGY: meta.kind (for example 'integrated oil and gas'). Check that the company is an energy company (the profile in data/raw says sector and industry).",
      "ENERGY: dcf.startFcf is 'avg5y': the fair value starts from the average yearly free cash flow of the saved fiscal years (a Scope estimate). Five years can include a price peak and no trough. Say so in the valuation texts, and do not write 'last 12 months' next to the starting cash flow.",
      "ENERGY: the numbers FMP does not have must be typed from the filing or the earnings release, each with a source in _sources or 'to confirm': production (barrels of oil equivalent a day), proved reserves and years of reserves, realized prices against the benchmark, the oil price at which free cash flow is zero (if the company gives one), capital spending against operating cash flow. Put them in strengthsRisks evidence, signalsToWatch or a spotlight.",
      "ENERGY: the Scope Score uses the standard cut-offs. The scoring note on the page already says so. In scoreReasons, avoid sentences that read a margin or growth figure as a lasting trend.",
    );
    const v = sk.sections.valuation;
    v.implied.title = { if: "val.needed", then: "To justify ${{price|0}} from {{val.fcfBase|money}} of average yearly free cash flow, it would have to grow about {{val.needed|0}}% a year for five years", else: "To justify ${{price|0}} from {{val.fcfBase|money}} of average yearly free cash flow, it could shrink about {{abs(val.needed)|0}}% a year for five years" };
    v.implied.text =
      { if: "val.fcfGrowth", then: "That is {{val.needed|1}}% a year for the next 5 years, then {{val.impliedG2|0}}% a year for 5 more and {{val.impliedGt|1}}% after that, discounted at {{val.impliedR|0}}% a year (the base case). The starting cash flow is the average of {{fy.first}} to {{fy.last}} (a Scope estimate). Free cash flow grew {{val.fcfGrowth|1}}% a year from {{val.fcfGrowthLabel}}, but it moves with commodity prices, so past growth says little about the future.", else: "That is {{val.needed|1}}% a year for the next 5 years, then {{val.impliedG2|0}}% a year for 5 more and {{val.impliedGt|1}}% after that, discounted at {{val.impliedR|0}}% a year (the base case). The starting cash flow is the average of {{fy.first}} to {{fy.last}} (a Scope estimate). Free cash flow fell {{abs(val.fcfGrowth)|1}}% a year from {{val.fcfGrowthLabel}}, but it moves with commodity prices, so past growth says little about the future." };
    v.implied.note = {
      if: "bal.netCash",
      then: "About {{val.terminalSharePct}}% of the base-case value comes from after year 10, so a small change in growth or the discount rate moves the answer a lot. All three cases start from {{val.fcfBase|money}}, the average yearly free cash flow of {{fy.first}} to {{fy.last}}, add {{bal.netCash|money}} of net cash and divide by {{bal.sharesB|2}}B diluted shares. Important limits: the average covers only the saved years, which may not include a full price cycle, and this is the same method used for every company.",
      else: "About {{val.terminalSharePct}}% of the base-case value comes from after year 10, so a small change in growth or the discount rate moves the answer a lot. All three cases start from {{val.fcfBase|money}}, the average yearly free cash flow of {{fy.first}} to {{fy.last}}, subtract {{bal.netDebt|money}} of net debt and divide by {{bal.sharesB|2}}B diluted shares. Important limits: the average covers only the saved years, which may not include a full price cycle, and this is the same method used for every company.",
    };
    v.source =
      "Sources: share price ${{price|2}} ({{priceDate}}), the P/E average and analyst targets (low ${{val.targetLow}}, high ${{val.targetHigh}}, average ${{val.targetAvg}}) from Financial Modeling Prep; {{co.short}} filings for cash, debt, free cash flow and diluted shares. Fair value is Scope’s own discounted cash flow estimate (Scope estimate) from the average yearly free cash flow of {{fy.first}} to {{fy.last}}, under the assumptions shown. It is not a price target or investment advice.";
  }
  return sk;
}