import "./style.css";
import { createDatabase } from "./database.js";
import { parseQuestion } from "./intents.js";
import { runQuery } from "./query.js";
const $ = (s) => document.querySelector(s);
let db,
  currentRows = [];
const names = {
  top_products: "Top products",
  revenue_trend: "Revenue trend",
  orders_by_region: "Orders by region",
  recent_orders: "Recent orders",
};
const prettyDate = {
  all: "All available dates",
  last_quarter: "Previous calendar quarter",
  last_month: "Last month",
  this_year: "This year",
  this_month: "This month",
};
function safe(v) {
  return String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function drawChart(rows, title, valueKey) {
  const el = $("#chart");
  if (!rows.length) {
    el.className = "chart empty";
    el.textContent = "No rows matched this question.";
    return;
  }
  const key = valueKey;
  const vals = rows.map((r) => Number(r[key]) || 0);
  const max = Math.max(...vals, 1);
  el.className = "chart";
  el.innerHTML = `<div class="charttitle">${safe(title)} <span>${safe(key)}</span></div><div class="bars">${rows
    .slice(0, 12)
    .map(
      (r, i) =>
        `<div class="barrow"><span class="barlabel" title="${safe(Object.values(r)[0])}">${safe(Object.values(r)[0])}</span><div class="track"><i style="width:${Math.max(3, (vals[i] / max) * 100)}%"></i></div><b>${safe(vals[i])}</b></div>`,
    )
    .join("")}</div>`;
}
async function execute() {
  const raw = $("#question").value;
  const parsed = parseQuestion(raw);
  if (parsed.error) {
    currentRows = [];
    $("#table").innerHTML =
      '<tbody><tr><td class="emptyrow">No query was executed.</td></tr></tbody>';
    $("#count").textContent = "";
    $("#status").textContent = "NEEDS REVISION";
    $("#status").className = "badge warn";
    $("#plan").innerHTML = `<p class="error">${safe(parsed.error)}</p>`;
    $("#sql").textContent = "No SQL generated.";
    $("#copy").disabled = true;
    $("#result-title").textContent = "No query executed";
    $("#chart").className = "chart empty";
    $("#chart").textContent =
      "Revise your question or choose a supported example.";
    $("#export").disabled = true;
    return;
  }
  try {
    if (!db) db = await createDatabase();
    const result = runQuery(db, parsed);
    currentRows = result.rows;
    $("#status").textContent = `${Math.round(parsed.confidence * 100)}% MATCH`;
    $("#status").className = "badge";
    $("#plan").innerHTML =
      `<div class="chips"><span><b>Intent</b>${safe(names[parsed.intent])}</span><span><b>Date range</b>${safe(prettyDate[parsed.date])}</span>${parsed.intent === "revenue_trend" ? "" : `<span><b>Rows</b>${parsed.limit}</span>`}<span><b>Language</b>${safe(parsed.language)}</span></div>`;
    $("#sql").textContent = result.sql.replaceAll("?", String(parsed.limit));
    $("#result-title").textContent = result.title;
    drawChart(result.rows, result.title, result.chartValue);
    const table = $("#table");
    if (result.rows.length) {
      const cols = Object.keys(result.rows[0]);
      table.innerHTML = `<thead><tr>${cols.map((c) => `<th>${safe(c)}</th>`).join("")}</tr></thead><tbody>${result.rows.map((row) => `<tr>${cols.map((c) => `<td>${safe(row[c])}</td>`).join("")}</tr>`).join("")}</tbody>`;
    } else
      table.innerHTML =
        '<tbody><tr><td class="emptyrow">No matching records.</td></tr></tbody>';
    $("#count").textContent =
      `${result.rows.length} row${result.rows.length === 1 ? "" : "s"} · Query executed locally`;
    $("#export").disabled = !result.rows.length;
    $("#copy").disabled = false;
  } catch (e) {
    $("#status").textContent = "ERROR";
    $("#status").className = "badge warn";
    $("#plan").innerHTML =
      '<p class="error">Could not run this local query. Please try a supported example.</p>';
  }
}
$("#run").addEventListener("click", execute);
$("#question").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    execute();
  }
});
document.querySelectorAll("[data-q]").forEach((b) =>
  b.addEventListener("click", () => {
    $("#question").value = b.dataset.q;
    execute();
  }),
);
$("#export").addEventListener("click", () => {
  if (!currentRows.length) return;
  const cols = Object.keys(currentRows[0]);
  const csv = [
    cols,
    ...currentRows.map((r) =>
      cols.map((c) => String(r[c] ?? "").replaceAll('"', '""')),
    ),
  ]
    .map((row) => row.map((x) => `"${x}"`).join(","))
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "querypilot-results.csv";
  a.click();
  URL.revokeObjectURL(a.href);
});
$("#copy").addEventListener("click", () =>
  navigator.clipboard?.writeText($("#sql").textContent),
);
execute();
