# QueryPilot

QueryPilot is a browser-only natural-language worksheet for exploring a synthetic retail sales ledger. Ask in English or Brazilian Portuguese, inspect the inferred intent and date/limit slots, then review the generated read-only SQL, result table, chart, and CSV export. No login, API key, server, or upload is involved.

Live demo: https://caiquesbrito.github.io/QueryPilot/ · [Source repository](https://github.com/CaiqueSBrito/QueryPilot)

![Demo](demo.png)

## Architecture

- **Intent inference:** a compact multinomial Naive Bayes text classifier is trained at module load from curated English and PT-BR examples. It uses Laplace-smoothed token likelihoods and a confidence threshold; deterministic slot extraction identifies supported date phrases and bounded row counts. This is a small local model, not an LLM, and its vocabulary is intentionally narrow.
- **Query planning:** recognized intents map to fixed SQL templates. The user's text is never interpolated into SQL. Row limits use bound parameters; supported dimensions and date predicates are selected from closed allowlists. Inputs resembling SQL or write operations and low-confidence intents are refused.
- **Data execution:** sql.js / SQLite WASM creates a synthetic in-memory ledger in the browser. The seed generator produces 96 orders, eight customers, eight products, and line items; it is illustrative data, not real business evidence. There is no persistence or network data access.
- **Presentation:** accessible HTML controls expose plan details, SQL text, a result table, compact chart, and CSV download. Generated output is inserted as text or escaped before markup rendering.

## Supported questions

- “Top 5 products by units sold last quarter”
- “Monthly revenue trend this year”
- “Orders by region” / “Quantos pedidos vieram de cada estado?”
- “Show the latest 8 orders”
- “Quais foram os cinco produtos mais vendidos no último trimestre?”

Use the on-screen example chips for one-click queries. Date ranges are relative to the current browser date; “last quarter” means the previous calendar quarter. Seeded order dates never extend into the future.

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

This demo only supports four predefined sales questions, a handful of date phrases, and a small curated vocabulary in English/PT-BR. Confidence can be imperfect; unsupported wording should be declined rather than guessed. The classifier is not a general-purpose language model, the dataset is synthetic and small, SQL is read-only by construction, and results must not be treated as actual sales figures. All data and computation stay in the current browser tab; reloading clears the in-memory database.
