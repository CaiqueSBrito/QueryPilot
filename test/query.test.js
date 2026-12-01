import test from "node:test";
import initSqlJs from "sql.js";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { classify, parseQuestion } from "../src/intents.js";
import { runQuery } from "../src/query.js";
import { buildQuery } from "../src/query.js";
import { validatePlan, requestPlan } from "../src/openrouter.js";

test("trained intent classifier recognizes held-out English and PT-BR paraphrases", () => {
  for (const [question, intent] of [
    ["Which items are our biggest sellers?", "top_products"],
    ["What products moved the most units?", "top_products"],
    ["Como variou o faturamento mensal?", "revenue_trend"],
    ["Quantos pedidos vieram de cada estado?", "orders_by_region"],
    ["List the newest purchases", "recent_orders"],
  ])
    assert.equal(classify(question).intent, intent, question);
});
test("required Portuguese question extracts intent, count and period", () => {
  const p = parseQuestion(
    "Quais foram os cinco produtos mais vendidos no último trimestre?",
  );
  assert.equal(p.intent, "top_products");
  assert.equal(p.limit, 5);
  assert.equal(p.date, "last_quarter");
  assert.equal(p.language, "pt-BR");
});
test("unsupported, empty, oversized and SQL-shaped inputs are refused", () => {
  for (const q of [
    "",
    "Tell me a joke",
    "x".repeat(501),
    "DROP TABLE orders",
    "SELECT * FROM orders",
    "show sales; delete rows",
  ])
    assert.ok(parseQuestion(q).error, q);
});
test("SQL templates are read-only and bind user-controlled row limits", () => {
  const plan = parseQuestion("Top 5 products by units sold last quarter");
  const query = buildQuery(plan);
  assert.match(query.sql, /SELECT/);
  assert.doesNotMatch(query.sql, /DROP|DELETE|UPDATE|INSERT/i);
  assert.deepEqual(query.params, [5]);
  assert.equal(buildQuery(parseQuestion("Orders by region")).params[0], 10);
});
test("OpenRouter plans are strictly validated before reaching SQL templates", () => {
  const valid = { intent: "orders_by_region", date: "last_month", limit: 25, dimension: "state" };
  assert.deepEqual(validatePlan(valid), valid);
  assert.throws(() => validatePlan({ ...valid, sql: "DROP TABLE orders" }));
  for (const patch of [
    { intent: " arbitrary_sql" },
    { date: "tomorrow" },
    { limit: 0 },
    { limit: 26 },
    { limit: 1.5 },
    { dimension: "customer_name" },
    { limit: "5" },
  ]) assert.throws(() => validatePlan({ intent: "top_products", date: "all", limit: 5, dimension: "region", ...patch }));
});

test("OpenRouter request sends only the query task and question as JSON", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let observed;
  globalThis.fetch = async (url, options) => {
    observed = { url, options };
    return { ok: true, json: async () => ({ result: { intent: "top_products" } }) };
  };
  assert.deepEqual(await requestPlan("https://gateway.example/plan", "top sellers"), { intent: "top_products" });
  assert.equal(observed.options.method, "POST");
  assert.equal(observed.options.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(observed.options.body), { task: "query", question: "top sellers" });
});

test("row limits are clamped to a bounded range", () => {
  assert.equal(parseQuestion("show 99 latest orders").limit, 25);
  assert.equal(parseQuestion("show 0 latest orders").limit, 1);
});

test("every supported plan executes against real SQLite WASM", async () => {
  const wasmPath = fileURLToPath(
    new URL("../node_modules/sql.js/dist/sql-wasm.wasm", import.meta.url),
  );
  const SQL = await initSqlJs({ locateFile: () => wasmPath });
  const db = new SQL.Database();
  db.run(`
    CREATE TABLE customers(customer_id INTEGER PRIMARY KEY, customer_name TEXT, region TEXT, state TEXT);
    CREATE TABLE products(product_id INTEGER PRIMARY KEY, product_name TEXT);
    CREATE TABLE orders(order_id INTEGER PRIMARY KEY, customer_id INTEGER, order_date TEXT);
    CREATE TABLE order_items(order_id INTEGER, product_id INTEGER, quantity INTEGER, unit_price REAL);
  `);
  const quarterStart = new Date();
  quarterStart.setMonth(Math.floor(quarterStart.getMonth() / 3) * 3 - 3, 15);
  db.run(`INSERT INTO customers VALUES (1,'Test Buyer','West','CA');
          INSERT INTO products VALUES (1,'Demo Product');
          INSERT INTO orders VALUES (1,1,'${quarterStart.toISOString().slice(0, 10)}');
          INSERT INTO order_items VALUES (1,1,3,12.5);`);
  for (const question of [
    "top 5 products by units sold last quarter",
    "monthly revenue trend this year",
    "orders by region",
    "show the latest 5 orders",
  ]) {
    const result = runQuery(db, parseQuestion(question));
    if (question.includes("last quarter")) assert.equal(result.rows[0].Units, 3);
    if (question.includes("this year") && quarterStart.getUTCFullYear() !== new Date().getUTCFullYear()) {
      assert.equal(result.rows.length, 0);
      continue;
    }
    assert.ok(result.rows.length, question);
    assert.ok(result.chartValue in result.rows[0], question);
  }
  db.close();
});
