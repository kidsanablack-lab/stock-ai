// Save as lib/mock/business-model-details/professional-services.ts (rename .txt to .ts).
// Then register it the same way as the other models (check the export name against your registry).
// Slugs to check in the catalogs: companies "accenture", "cognizant", "booz-allen-hamilton"
// (guessed, not verified), related "financial-services", "saas", "ai" (these exist in MOCK_BUSINESS_MODELS).

import { SCOPE_DISCLAIMER, type BusinessModelDetail } from "./types";

export const professionalServicesDetail: BusinessModelDetail = {
  slug: "professional-services",

  headline: "Turn Specialized Expertise into Client Value",

  description:
    "Professional services companies sell specialized knowledge, skills, and judgment to help businesses and individuals solve problems. They may earn revenue from hourly fees, fixed-price projects, retainers, or outcome-based arrangements. Their results depend on pricing, the people they employ, and how fully those people's time is used.",

  characteristics: {
    tags: [
      "Expertise-Driven",
      "People-Intensive",
      "Client Relationships",
      "Fee-Based Revenue",
      "Reputation and Trust",
      "Asset-Light",
    ],
    note:
      "Professional services is a broad category, not one uniform business model. Consulting, accounting, legal, engineering, and IT services firms price their work and manage risk differently. Some mainly bill time, while others sell fixed-price projects, retainers, or managed services. Check how a company actually earns revenue instead of assuming every firm works the same way.",
  },

  whatIsIt: {
    sub: "Understand how selling expertise creates business value",
    paragraphs: [
      "Professional services companies sell specialized knowledge and skills. Clients may hire them because they lack the expertise in-house, want an independent opinion, or need extra capacity for a defined task. Common examples include management consulting, accounting and audit, legal work, engineering, and information technology services.",

      "What the client receives is the work of people: advice, analysis, reports, designs, or systems that are built and put into use. The firm's main resource is the time of its employees, and time that is not sold cannot be stored and sold later.",

      "Firms can charge in different ways. A client may pay for the hours worked, a fixed price for a defined project, a regular retainer, or a fee linked to an outcome. Each method shifts risk differently between the firm and the client.",

      "The cost structure is mostly people. A firm pays its staff whether or not they are working on a paid project, so the share of time that clients actually pay for matters a great deal. Firms also invest in hiring, training, and keeping skilled employees.",

      "The central business question is whether a firm can win valuable work, deliver it reliably, price it well, and keep its people busy on paid projects. A respected firm is not automatically a profitable one, and not automatically a good investment at every share price.",
    ],
  },

  flow: {
    sub: "From a client's problem to a delivered result",
    steps: [
      {
        title: "Identify the Client Need",
        text:
          "A business or individual needs expertise it lacks, an independent opinion, or extra capacity for a defined task.",
        icon: "ti-bulb",
        examples: [
          "Strategy question",
          "Audit requirement",
          "Technology project",
        ],
      },
      {
        title: "Agree the Scope and Price",
        text:
          "The firm and the client define the work, the deliverables, the timeline, and how fees will be charged.",
        icon: "ti-file-text",
        examples: [
          "Statement of work",
          "Fixed or hourly fee",
          "Monthly retainer",
        ],
      },
      {
        title: "Assign the Team",
        text:
          "The firm assigns people with suitable skills and balances their time across several clients.",
        icon: "ti-users",
        examples: [
          "Experienced lead",
          "Specialist team",
          "Junior support",
        ],
      },
      {
        title: "Deliver the Work",
        text:
          "The team performs the work, communicates with the client, and produces the agreed deliverables.",
        icon: "ti-briefcase",
        examples: [
          "Analysis and reports",
          "Implementation support",
          "Client workshops",
        ],
      },
      {
        title: "Bill and Build the Relationship",
        text:
          "The firm invoices according to the agreement, reviews the result, and tries to earn future work from the client.",
        icon: "ti-receipt",
        examples: [
          "Invoice by time or milestone",
          "Follow-on engagement",
          "Client referral",
        ],
      },
    ],
  },

  howItWorks: {
    sub: "How an engagement turns people's time into revenue",
    intro:
      "A professional services firm sells the work of its people. Revenue depends on how many people it has, how much of their time clients pay for, and the price charged for that time. The same people cost the firm money whether or not they are working on a paid project.",
    chain: [
      {
        title: "Win the Work",
        text:
          "The firm competes for an engagement using its expertise, reputation, relationships, and price.",
        tag: "Sales",
      },
      {
        title: "Set the Terms",
        text:
          "The scope, fees, deliverables, and responsibilities are agreed in a contract. The pricing method affects who carries the risk if the work takes longer than planned.",
        tag: "Pricing",
      },
      {
        title: "Staff the Engagement",
        text:
          "The firm assigns employees or partners with the right skills while balancing work across clients.",
        tag: "People",
      },
      {
        title: "Deliver and Manage",
        text:
          "The team completes the work, manages the client relationship, and tracks time and cost against the plan.",
        tag: "Delivery",
      },
      {
        title: "Bill and Collect",
        text:
          "The firm invoices under the contract. Revenue is recognized under the applicable accounting rules, and cash may arrive later.",
        tag: "Billing",
      },
    ],
    outro:
      "Time that is not sold cannot be stored for later. A firm with many unbilled hours still pays its people, so using time well matters as much as winning work. Fixed-price work also moves the risk of overruns from the client to the firm.",
  },

  whoPays: {
    sub: "The client that pays is not always the person who uses the advice.",
    items: [
      {
        title: "Large Corporations",
        text:
          "Large companies may hire firms for strategy, audit, technology, legal, or restructuring work. Contracts can be large and long, with detailed terms and several approval steps.",
        icon: "ti-building-skyscraper",
      },
      {
        title: "Small and Mid-Sized Businesses",
        text:
          "Smaller companies may pay for services they cannot justify employing full-time, such as accounting, legal advice, or specialist technology help.",
        icon: "ti-building-store",
      },
      {
        title: "Governments and Public Bodies",
        text:
          "Public organizations may buy consulting, engineering, or technology services under formal contracts. Public budgets and procurement rules affect timing and pricing.",
        icon: "ti-building-community",
      },
      {
        title: "Individuals and Families",
        text:
          "Individuals may pay for tax, legal, or financial advice. Fees may be charged by the hour, as a fixed price, or as an ongoing arrangement.",
        icon: "ti-user",
      },
    ],
  },

  makeMoney: {
    sub: "Fees can be structured in several ways, and each one shifts risk differently.",
    items: [
      {
        title: "Hourly or Time-Based Fees",
        text:
          "The client pays a rate for each hour or day worked. Revenue depends on how many hours are billed and the rate charged. The client usually carries more of the risk that the work takes longer than expected.",
        icon: "ti-clock",
      },
      {
        title: "Fixed-Price Projects",
        text:
          "The client pays an agreed price for a defined scope. The firm keeps more of the benefit if it works efficiently, but it also bears the cost if the work takes longer than planned.",
        icon: "ti-file-text",
      },
      {
        title: "Retainers and Subscriptions",
        text:
          "The client pays a recurring fee for ongoing access to advice or services. Revenue can be easier to predict, but the firm must manage how much work the fee is expected to cover.",
        icon: "ti-calendar-repeat",
      },
      {
        title: "Managed Services and Outsourcing",
        text:
          "The firm runs a function for a client under a longer contract, such as technology operations or back-office processing. Revenue can be recurring, but the firm takes on responsibility for service levels and costs.",
        icon: "ti-settings",
      },
      {
        title: "Outcome-Based or Success Fees",
        text:
          "Part of the fee depends on a result, such as a completed transaction or achieved savings. These fees can be uneven, and the firm may do the work without being paid in full.",
        icon: "ti-target",
      },
      {
        title: "Expenses and Other Services",
        text:
          "Some firms charge clients for travel, software, training, or publications. Whether these amounts are reimbursed, included in fees, or reported separately depends on the contract and accounting policies.",
        icon: "ti-receipt",
      },
    ],
  },
rateCompare: {
    caption:
      "Two firms can have the same people and the same prices and still earn different revenue, because clients pay for different shares of their time.",
    unit: "$",
    base: 1000,
    baseLabel: "Revenue if every hour were billed",
    rateLabel: "Utilization rate",
    resultLabel: "Revenue earned",
    cases: [
      { title: "Firm A", ratePct: 50 },
      { title: "Firm B", ratePct: 75 },
    ],
    summary: {
      title: "the revenue from the same {base} of billing capacity",
      text: "The higher utilization rate is {high} and the lower is {low}. Staff are paid whether or not their time is billed, so unbilled time reduces profit.",
    },
    note:
      "Illustration only. The firms and numbers are made up, and they are not real companies. It assumes both firms have the same people and charge the same prices. It leaves out costs and shows revenue only.",
  },
  moneyGoes: {
    sub: "People are usually the largest cost, so how well their time is used matters.",
    items: [
      {
        title: "Salaries and Bonuses",
        text:
          "Consultants, accountants, lawyers, engineers, and support staff are paid whether or not their time is billed. Variable pay can rise and fall with the firm's results.",
        icon: "ti-users",
      },
      {
        title: "Recruiting and Training",
        text:
          "Firms spend to hire, train, and certify skilled people. Replacing employees who leave can be costly and can disrupt client work.",
        icon: "ti-school",
      },
      {
        title: "Unbilled Time",
        text:
          "People spend time between projects, on internal work, and on winning new clients. This time is paid for but not billed, and it reduces the profit earned on billed hours.",
        icon: "ti-clock",
      },
      {
        title: "Technology and Tools",
        text:
          "Firms pay for software, data, security, and systems that let their people work and collaborate. Some tools are also used to deliver services to clients.",
        icon: "ti-device-laptop",
      },
      {
        title: "Offices, Travel, and Administration",
        text:
          "Costs include office space, client travel, finance and legal support, and other administration. The amounts depend on how much work is done on-site or remotely.",
        icon: "ti-building",
      },
      {
        title: "Insurance and Compliance",
        text:
          "Firms may carry professional liability insurance and follow licensing, ethics, and independence rules. Requirements vary by profession and country.",
        icon: "ti-shield-check",
      },
    ],
  },

  growth: {
    drivers: {
      title: "What Can Drive Growth?",
      items: [
        "More client demand for expertise in areas such as technology, regulation, or restructuring, when clients choose to buy outside help.",
        "Follow-on work from existing clients after a successful engagement.",
        "Hiring and training enough qualified people to take on more work without lowering quality.",
        "Raising prices when clients value the expertise and competitors cannot easily match it.",
        "Improving utilization so that more of each person's paid time is billed.",
        "Expanding into new industries, services, or regions where the firm can build credibility.",
      ],
    },
    opportunities: {
      title: "Where Can Opportunities Come From?",
      items: [
        "Clients that need specialized skills they cannot hire or keep in-house.",
        "Longer contracts, such as managed services, that can make revenue easier to plan.",
        "Regulatory or technology changes that create new problems for clients to solve.",
        "Reusable methods, tools, or data that help deliver work faster without lowering quality.",
        "Referrals and a strong reputation that reduce the cost of winning new clients.",
        "Technology that handles routine tasks, so people can focus on the judgment clients value.",
      ],
    },
    callout:
      "More revenue does not automatically mean more profit. A firm can grow quickly by hiring ahead of demand, discounting to win work, or taking fixed-price projects that run over budget. Check whether growth comes with healthy utilization, pricing, and cost control.",
  },

  strength: {
    title: "Potential Competitive Advantages",
    sub:
      "Advantages in professional services come from people and relationships, so they can leave when employees or clients do.",
    items: [
      {
        title: "Reputation and Trust",
        text:
          "Clients may prefer a firm with a record of reliable work, especially when mistakes are costly. Reputation takes years to build and can be damaged by one serious failure.",
        icon: "ti-award",
      },
      {
        title: "Specialized Expertise",
        text:
          "Deep knowledge of a profession, industry, or technology can help a firm solve problems that are hard for clients to solve alone. It only matters if clients recognize it and the firm delivers it consistently.",
        icon: "ti-bulb",
      },
      {
        title: "Client Relationships",
        text:
          "Long relationships can lead to repeat work and a better understanding of what clients need. Clients can still switch firms when price, quality, or their own needs change.",
        icon: "ti-users",
      },
      {
        title: "Talent and Culture",
        text:
          "A firm that attracts and keeps skilled people can take on better work and deliver it more reliably. Talent is also mobile, so this advantage must be renewed continuously.",
        icon: "ti-user-check",
      },
      {
        title: "Reusable Methods and Knowledge",
        text:
          "Proven approaches, templates, and accumulated data can help a firm deliver work faster and more consistently. Competitors can build similar tools, so the benefit depends on how well they are used.",
        icon: "ti-books",
      },
      {
        title: "Scale and Reach",
        text:
          "A larger firm may serve clients in several countries and bring more specialists to one problem. Size also adds complexity and cost, so scale does not guarantee better margins.",
        icon: "ti-world",
      },
    ],
  },

  competition: {
    compete: {
      title: "How Do Professional Services Firms Compete?",
      items: [
        "The quality and relevance of their expertise and advice.",
        "Reputation, references, and a record of delivered results.",
        "Fees and pricing structure compared with the value delivered.",
        "The ability to attract and keep skilled people.",
        "Speed, responsiveness, and consistency of delivery.",
        "Breadth of services and depth of industry knowledge.",
      ],
    },
    challenges: {
      title: "Why Can Competition Be Difficult?",
      items: [
        "Clients can compare firms and negotiate fees, especially for standard work.",
        "Skilled people can move to competitors and may take client relationships with them.",
        "Clients may build in-house teams or use software for routine work.",
        "Fixed-price work can lose money if the firm underestimates the effort.",
        "Demand for advisory work can fall when clients cut spending.",
        "Small specialist firms can start with little capital and compete for niche work.",
      ],
    },
  },

  risks: {
    sub:
      "Professional services firms carry few physical assets, but they still face significant risks.",
    items: [
      {
        title: "Dependence on People",
        text:
          "The firm's value sits largely in its employees. Losing key people can hurt delivery, client relationships, and the ability to win new work.",
        icon: "ti-user-minus",
      },
      {
        title: "Low Utilization",
        text:
          "If too little of staff time is billed, costs stay while revenue falls. Hiring ahead of demand can make this worse when work slows.",
        icon: "ti-clock",
      },
      {
        title: "Fixed-Price Overruns",
        text:
          "When a project takes more effort than the agreed price allows, the firm absorbs the extra cost. Poor estimates or unclear scope can turn a project into a loss.",
        icon: "ti-alert-triangle",
      },
      {
        title: "Client Concentration",
        text:
          "A firm that relies on a few large clients can be hurt if one reduces work, renegotiates fees, or moves to a competitor.",
        icon: "ti-users",
      },
      {
        title: "Cyclical Demand",
        text:
          "Clients may delay advisory and project work when budgets tighten. Work tied to regulation or compliance can be steadier, but this differs by service.",
        icon: "ti-trending-down",
      },
      {
        title: "Fee Pressure and Substitution",
        text:
          "Clients may push for lower fees, move work in-house, or use software for tasks that once needed people. The effect depends on how routine the service is.",
        icon: "ti-currency-dollar",
      },
      {
        title: "Liability and Reputation",
        text:
          "Errors, conflicts of interest, or poor advice can lead to legal claims, lost clients, and damage to the firm's name. Insurance does not remove reputational harm.",
        icon: "ti-shield-exclamation",
      },
      {
        title: "Regulation and Independence Rules",
        text:
          "Some professions are subject to licensing, ethics, and independence rules. A change in these rules can limit which services a firm may offer to certain clients.",
        icon: "ti-scale",
      },
    ],
  },

  metrics: {
    sub:
      "Choose measures that show how well the firm turns people's time into profit. Definitions vary, so compare like with like.",
    items: [
      {
        label: "Revenue Growth",
        fullName: "How Revenue Changes Over a Period",
        text:
          "Measures the change in reported revenue between comparable periods. It shows whether the business is expanding, but growth can come from price, volume, acquisitions, or currency effects. Check what drove it before drawing conclusions.",
        icon: "ti-chart-line",
      },
      {
        label: "Utilization Rate",
        fullName: "Share of Available Hours That Clients Pay For",
        text:
          "Compares billed time with the time staff are available to work. It helps show how well people are kept busy on paid work, but firms define available time and billable work differently, and few publish the figure.",
        icon: "ti-clock",
      },
      {
        label: "Billing Rate",
        fullName: "Price Charged for a Unit of Time",
        text:
          "The average price a firm charges for an hour or day of work. It helps explain changes in pricing, but headline rates may differ from the amounts clients actually pay after discounts and fixed-price arrangements.",
        icon: "ti-currency-dollar",
      },
      {
        label: "Revenue per Employee",
        fullName: "Revenue Divided by Average Headcount",
        text:
          "Divides revenue by the average number of employees. It gives a rough view of productivity, but it depends on service mix, use of subcontractors, and where staff are located, so compare only similar firms.",
        icon: "ti-users",
      },
      {
        label: "Operating Margin",
        fullName: "Operating Income as a Percentage of Revenue",
        text:
          "Shows how much operating income a firm earns from each unit of revenue. It helps assess profitability after people and other operating costs, but comparisons are affected by service mix, bonus accounting, and unusual items.",
        icon: "ti-percentage",
      },
      {
        label: "Backlog",
        fullName: "Contracted Work Not Yet Recognized as Revenue",
        text:
          "Some firms report the value of signed work that has not yet been delivered. It can indicate near-term demand, but definitions differ, and contracts may be changed or ended early, so it is not a guaranteed future revenue figure.",
        icon: "ti-file-text",
      },
      {
        label: "Employee Attrition",
        fullName: "Share of Staff Who Leave in a Period",
        text:
          "Measures how many employees leave during a period. Because people are the main resource, high attrition can raise hiring and training costs and disrupt client work. Normal levels vary by firm and by how attrition is defined.",
        icon: "ti-user-minus",
      },
      {
        label: "Operating Cash Flow",
        fullName: "Net Cash Generated or Used by Operations",
        text:
          "Measures cash produced by operating activities. It can differ from profit because clients pay at different times and bonuses are paid after the year they are earned. Compare several periods rather than one.",
        icon: "ti-cash",
      },
    ],
    callout:
      "Read these measures together. A firm can grow revenue while utilization falls, or raise prices while losing staff. Revenue is not profit, and profit is not cash flow, so check the company's definitions, segments, and cash flow statement before comparing firms.",
  },

  companies: {
    sub:
      "Explore real companies in Scope to see how professional services firms earn revenue. Each firm has its own service mix, so none should be treated as a pure example of every model.",
    items: [
      {
        slug: "accenture",
        role:
          "Provides consulting, technology, and operations services to large organizations. Some of its work is project-based and some is longer-term managed services, so check how its reports separate them.",
      },
      {
        slug: "cognizant",
        role:
          "Provides information technology services and consulting to businesses, including projects and ongoing support contracts. Its results depend on staffing, pricing, and client spending on technology.",
      },
      {
        slug: "booz-allen-hamilton",
        role:
          "Provides consulting and technology services, with government agencies as important clients. Contract terms, public budgets, and staffing levels matter for its results.",
      },
    ],
  },

  related: {
    sub:
      "Explore related business models to understand how professional services connect with finance, software, and technology.",
    slugs: ["financial-services", "saas", "ai"],
  },

  disclaimer: SCOPE_DISCLAIMER,
};

export default professionalServicesDetail;