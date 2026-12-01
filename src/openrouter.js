const intents = new Set(["top_products", "recent_orders", "revenue_trend", "orders_by_region", "unsupported"]);
const dates = new Set(["all", "this_year", "this_month", "last_month", "last_quarter"]);
const dimensions = new Set(["state", "region"]);

export function validatePlan(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid plan");
  if (Object.keys(value).some((key) => !["intent", "date", "limit", "dimension"].includes(key))) throw new Error("Invalid plan");
  const { intent, date, limit, dimension } = value;
  if (!intents.has(intent) || !dates.has(date) || !Number.isInteger(limit) || limit < 1 || limit > 25 || !dimensions.has(dimension)) throw new Error("Invalid plan");
  return { intent, date, limit, dimension };
}

export async function requestPlan(endpoint, question) {
  if (typeof question !== "string" || question.length > 500) throw new Error("Invalid question");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task: "query", question }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("OpenRouter request failed");
    const body = await response.json();
    return body?.result;
  } finally {
    clearTimeout(timer);
  }
}
