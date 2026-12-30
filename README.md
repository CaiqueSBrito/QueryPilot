# QueryPilot

QueryPilot is a browser-based natural-language worksheet for a synthetic retail sales ledger. It sends user questions to a configured OpenRouter gateway for intent and slot extraction; the browser validates the returned plan and runs only fixed read-only SQL templates locally. No provider API key is stored in this app.

[Try without signing in](https://caiquesbrito.github.io/QueryPilot/) · [Gemini 2.5 Flash Lite via OpenRouter](https://caiquesbrito-ai.higgsfield.app/QueryPilot/) (Higgsfield sign-in)

The no-login version runs locally. In the Gemini version, run a question to request a plan; the initial example never spends tokens. The hosted demos share a quota of 100 requests per UTC day and 12 per minute.

![Demo](demo.png)

## Architecture

- **Intent inference:** user questions are sent as JSON to the configured OpenRouter endpoint. The initial example runs locally; if the endpoint is unavailable or returns an invalid plan, supported questions fall back to the local Naive Bayes classifier and the UI labels that fallback.
- **Query planning:** recognized intents map to fixed SQL templates. The user's text is never interpolated into SQL. Row limits use bound parameters; supported dimensions and date predicates are selected from closed allowlists. Inputs resembling SQL or write operations and low-confidence intents are refused.
- **Data execution:** sql.js / SQLite WASM creates a synthetic in-memory ledger in the browser. The seed generator produces 96 orders, eight customers, eight products, and line items; it is illustrative data, not real business evidence. There is no persistence.
- **Presentation:** plan details identify whether OpenRouter, local execution, or local fallback supplied the plan. Generated output is escaped before markup rendering. Avoid entering personal or confidential data: question text is sent to the configured endpoint.

## Supported questions

- “Top 5 products by units sold last quarter”
- “Monthly revenue trend this year”
- “Orders by region” / “Quantos pedidos vieram de cada estado?”
- “Show the latest 8 orders”
- “Quais foram os cinco produtos mais vendidos no último trimestre?”

Use the on-screen example chips for one-click queries. Date ranges are relative to the current browser date; “last quarter” means the previous calendar quarter. Seeded order dates never extend into the future.

## Measured accuracy

I wrote 42 questions in English and the same 42 in Portuguese: 28 the app should answer and 14 it should refuse, per language. An answer counts only if the plan runs the same query as the label. One run on December 30, 2026.

| Planner | Right query, English | Right query, Portuguese | Refused when it should | Both languages right |
| --- | ---: | ---: | ---: | ---: |
| Local Naive Bayes classifier | 18/28 | 12/28 | 5/28 | 12/42 |
| Gemini 2.5 Flash Lite | 27/28 | 28/28 | 24/28 | 39/42 |

**The local planner almost never refuses.** It answers "Forecast next month's revenue" with the historical revenue trend. Treat the no-login version as a demonstration of the interface, not of language understanding.

**The model substitutes periods it cannot express.** Asked for best sellers in March 2019, it returned all-time best sellers, in both languages. The SQL is safe and the answer is still wrong, so check the period shown in the plan.

The questions were authored for this test, and the synthetic ledger supports only four intents. The 84 model requests cost $0.0024.

```sh
npm run eval                      # recompute the table from saved responses, offline
node evaluation/run.js --call     # new paid run; move evaluation/responses.json away first
```

[Questions](evaluation/cases.js) · [Raw responses](evaluation/responses.json) · [Every failure](evaluation/summary.json)

## OpenRouter integration

Set the full gateway URL in the GitHub Actions repository variable `VITE_AI_URL` (no path suffix is appended). The browser makes a JSON POST `{ "task": "query", "question": "..." }` and expects `{ "result": { "intent", "date", "limit", "dimension" }, "model": "...", "cost_usd": number | null }`. The app uses only the `result` plan, rejects unexpected plan fields and uses only validated slots before selecting SQL templates, and times out after about 25 seconds. A missing endpoint keeps user questions in local mode. The initial page example always runs locally. Questions are not sent when the local SQL/write refusal detects unsafe SQL-shaped requests. OpenRouter may receive and process question text; do not submit sensitive information. This demo supports only four query intents and the listed date values; it is not a general SQL interface and returned plans do not authorize arbitrary SQL.

## Run and test

Requires Node.js and npm.

```sh
npm install
npm run dev
npm test
npm run build
```

Vite writes the static site to `dist/`; `base: './'` supports project-page paths. The SQLite WASM asset is loaded locally from the built app.

## Safeguards and limitations

This demo supports four predefined intents and a handful of date ranges; unsupported requests are declined. The dataset is synthetic and small, SQL is read-only by construction, and results must not be treated as actual sales figures. The synthetic data and SQL execution stay in the current browser tab; reloading clears the in-memory database. When configured, question text is sent to OpenRouter for planning.
