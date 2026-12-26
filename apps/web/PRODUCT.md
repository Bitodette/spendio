# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Spendio is mainly a portfolio piece: its first audience is people reviewing the builder's work (employers, clients). It is built and run as a real product for individuals in Indonesia who track their own money, and they mostly use it on phones, often to log a purchase right after paying.

## Product Purpose

A personal finance tracker that keeps accounts, transactions, budgets, recurring bills, paylater installments and savings goals in one place, so a person knows where every rupiah goes. Success means a reviewer can sign up, record real-looking activity and come away convinced the product is finished and carefully made.

## Positioning

- Built around how people in Indonesia pay: Rupiah amounts, bank accounts, e-wallets, cash and paylater installments are first-class, not add-ons.
- Manual entry only: nothing connects to a bank, and every number is one the person typed in.
- Each person sets the look of the app for themselves (Appearance settings), rather than living with one fixed theme.

## Operating Context

- Quick entries on a phone, right after paying; reviewing budgets, savings and trends later.
- Signed-in app (email and password with verification and reset, optional Google sign-in), plus a public landing page, sign-in and sign-up pages.
- Data export as CSV (transactions; savings goals).

## Capabilities and Constraints

- Accounts (bank, e-wallet, cash) with balances and manual ordering; transfers between accounts, including backdated ones.
- Income and expense transactions with categories (one level of subcategories), descriptions and dates.
- Budgets per category, by month or year.
- Recurring income and expenses, including paylater installments with a set number of payments.
- Savings goals with targets and deadlines, and contributions.
- Dashboard: total balance, this month's income, spending and net, spending by category, spending trend, recent transactions, savings and paylater summaries.
- Preferences: hide balances; Appearance (colour mode, accent colour from presets or a custom hex, corner style, density, font), saved to the account and applied on every device.
- Stack: Next.js 16 web app, Express 5 API, PostgreSQL, in an npm workspaces monorepo.
- Terminology: "account", "transaction", "transfer", "category", "budget", "recurring", "installment", "savings goal".
- Open decision: interface copy is English, but dates currently use Indonesian month and day names ("Desember", "Selasa"). Whether dates switch to English is not decided.

## Brand Commitments

- Name: Spendio, with the existing wallet glyph as its mark.
- Interface copy stays in English (confirmed by the owner); money is shown in Rupiah with Indonesian number formatting (Rp8.900.000).
- Visual direction (owner's choice, 2026-12-25): the familiar modern money app, executed at full craft rather than a themed concept. Quality bar: Bank Jago, GoPay, Monzo and Copilot Money. Avoid gamey or busy screens, generic admin-dashboard templates and stiff banking apps.

## Evidence on Hand

- Seed data for local development only (`seed@spendio.local`).
- No real users, testimonials, usage numbers, press or pricing. Do not invent any. The landing page states the product is free to use; there is no payment system.

## Product Principles

1. Logging a purchase on a phone takes seconds and never fights the keyboard.
2. Indonesian money is native: Rupiah, e-wallets and paylater read as the default case, not exceptions.
3. The person is in control: no bank connection, nothing changes unless they enter it.
4. The person owns the look: appearance is a user setting, and every screen must hold up under each combination.
5. Every screen should hold up to close inspection by a reviewer, including empty, error and loading states.

## Accessibility & Inclusion

No formal standard has been set. The app offers an easier-to-read font option (Atkinson Hyperlegible), keyboard-operable controls and reduced-motion support.
