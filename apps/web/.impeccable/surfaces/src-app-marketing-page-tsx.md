---
version: 1
slug: "src-app-marketing-page-tsx"
primary_target: "src/app/(marketing)/page.tsx"
related_targets: ["src/app/(auth)/login/page.tsx","src/app/(auth)/register/page.tsx"]
---

# Surface brief: Spendio landing, sign-in and sign-up

- **Scope.** The public pages of apps/web: the landing page `/`, `/login` and `/register`. The signed-in app is out of scope and stays as it is.
- **Mode.** Persuade on the landing page. Sign-in and sign-up are Operate pages inside the same world: the form leads and the evidence panel supports it.
- **Audience** (owner, 2026-12-26). Reviewers of the builder's portfolio and real users in Indonesia, weighted equally.
- **Job.** Make the offer understood in seconds, then get the visitor into the product: "Try the demo" signs into a sample account; "Create account" is second.
- **Proof** (owner picked all four):
  - real app screens with sample data;
  - a one-click demo account;
  - an interactive demo on the page;
  - what is specific to Indonesia (Rupiah, e-wallets, cash, paylater installments, THR).
- **What the owner disliked in the old pages:** template layout, too little content, the reused phone mockup with truncated amounts, a plain login.
- **Constraints.**
  - English copy, Rupiah formatting, and no invented claims (no user counts, ratings, partners or certifications).
  - Every sample figure is labelled as sample.
  - Manual entry only: never imply a bank connection.
  - The demo only works where the API has the demo enabled. Where it is not enabled, the primary action falls back to Create account.
- **Open decision.** Resetting a production demo account needs the owner's permission.

## Direction contract

THESIS: The landing page is a month of money, explained. It opens on one sample month as Spendio's Insights would tell it: a sentence the size of a headline, with the cash flow and daily calendar as evidence. It refuses the fintech default of a slogan beside a phone mockup over a feature-icon grid.

OWN-WORLD: The app's own world, unchanged. Cool near-white ground, white cards with a soft offset shadow and generous radius, deep slate ink, and quiet slate secondary text. One accent (the user's, default green) marks only the primary action and selection. Income is green, spending is ink with a true minus, red only for overspend. Manrope throughout, extra-bold and tabular for money and display. Charts are ink and slate, with colour only on the selected month. Rounded-square tinted icon tiles mark accounts and categories. Metadata is joined with commas.

STORY: The visitor reads what happened in a sample December, switches to another month and watches the sentence, bars and calendar change, then scrolls:
- every account (bank, e-wallet, cash, paylater) added into one total;
- one purchase that shows up in its category, budget and calendar;
- the look changed to their own.
Then they press Try the demo and land on the dashboard of a sample account, or create their own.

FIRST VIEWPORT: Desktop 1440. A thin nav: wordmark, Sign in, Create account. A small grey line ("December 2026, all accounts, sample figures") with month chips, then the sentence at about 72px, 800 weight, left, about 60% of the width. Top right: a one-line sub, Try the demo (filled accent) beside Create account, and "Free to use. No credit card required." Then a quiet "Liburan moved most" line, and two white cards side by side: Cash flow (12 months of bars where pressing a bar picks the month) and Daily spending (a calendar heat grid). On a phone, the sentence at about 40px leads, then the actions, then the calendar card.

FORM: Grounded surface structure "A month, explained", 6th of 7 on the ordered list (dealt), seed:a6bab80df6634aeb.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
