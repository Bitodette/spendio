---
version: 1
slug: "src-app-app-dashboard-page-tsx"
primary_target: "src/app/(app)/dashboard/page.tsx"
related_targets: ["src/app/(app)/app-shell.tsx","src/app/(marketing)/page.tsx","src/app/(app)/insights/page.tsx","src/app/(app)/transactions/page.tsx"]
---

# Surface brief: Spendio app (all signed-in pages) and its public pages

- Scope: every page of apps/web: dashboard, transactions, accounts, categories, recurring, budgets, savings, settings (Appearance), plus landing, sign-in and sign-up. Phone first.
- Mode: Operate for the signed-in app; Persuade for the landing page, inheriting the same world.
- Audience and job: see PRODUCT.md. The most frequent job is logging a transaction seconds after paying, on a phone.
- Quality bar (owner's picks): Bank Jago, GoPay, Monzo, Copilot Money.
- Avoid (owner): gamey and busy, generic admin-dashboard template, stiff bank app.
- Must stay: every feature, all content and behaviour, English copy, Rupiah formatting, the Appearance settings feature (its options may be redesigned).
- Open decisions: dates still use Indonesian month and day names.
- Owner decision (2026-12-25): the desktop dashboard shows more detail than the phone, in two columns; a single centred column on desktop was rejected.
- Owner decision (2026-12-25, second round): desktop felt "not detailed, not expert, can't explore my own data". Approved plan: a new Insights page (Operate) for exploring a chosen period and account; a desktop Transactions table with sortable columns and a right-hand detail panel; dashboard chart cards link into Insights. Insights covers all four areas the owner picked: where money goes (categories with share, change, six-month trend, subcategories and their transactions), this period against the last (cash flow, net, share of income saved), spending patterns (daily calendar, weekdays, biggest expenses, most frequent descriptions) and financial health (balances over time, budget pace, month-end outlook). Every figure drills into Transactions filtered to the same window. Phones keep the approved design; Insights is reachable from More and stacks on phones.

## Direction contract

THESIS: Spendio as the familiar modern money app, played straight at the craft of Bank Jago, GoPay, Monzo and Copilot Money: one thumb logs a purchase in seconds, and the balance reads at a glance. It refuses the generic admin template (stat-card grids and charts under a sidebar) and any themed costume.

OWN-WORLD: Cool near-white ground, white surfaces with a soft offset shadow and generous rounded corners, deep slate ink with a quieter slate for secondary text, one accent (the user's choice, default green) that only marks the primary action, the active tab and selection. Income reads green; spending reads in ink with a minus sign; red is kept for overspending and errors. One friendly grotesk throughout, extra-bold and tabular for money. Rounded-square tinted icon tiles mark accounts and categories. Dark mode keeps the same structure on deep slate.

STORY: After paying, the visitor opens Spendio, sees the balance and recent activity, taps Add, enters the amount, picks the account and category, saves, and sees the entry at the top of Recent. Later they check budgets, savings goals and paylater from the tab bar.

FIRST VIEWPORT: Phone, 390 wide: top bar with the wordmark and the user's initial; a white balance card (label, 40px extra-bold balance, income and spending this month side by side); three quick-action tiles (Add filled in the accent, Transfer, Accounts); "Recent transactions" as one white list card with icon tiles. A bottom tab bar (Home, Activity, Add in the centre, Budgets, More) keeps Add under the thumb on every page. Desktop (owner's call, 2026-12-25: desktop is where people go to see more detail) uses its width: a slim left navigation, then two columns from 1280px, the balance, quick actions, a taller spending trend and recent transactions on the left, and accounts, spending by category, savings and paylater on the right, so the charts and every list are in view at once. Phones keep the single column in the order above.

FORM: The category standard, taken by the owner on the decision page (the standing exit, not a position on the ordered list); seed:7cab757f9d317ddb.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
