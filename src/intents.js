const examples = {
  top_products: [
    "top products by units sold",
    "best selling products this quarter",
    "which products sold the most last month",
    "top five items by quantity in the last quarter",
    "show me the best sellers",
    "most popular products by units",
    "Quais foram os cinco produtos mais vendidos no último trimestre?",
    "quais produtos venderam mais unidades",
    "cinco itens mais vendidos no trimestre passado",
    "produtos mais populares por quantidade",
  ],
  revenue_trend: [
    "monthly revenue trend",
    "revenue by month this year",
    "show sales total over time",
    "how much revenue each month",
    "monthly sales in the last quarter",
    "receita mensal deste ano",
    "vendas totais por mês",
    "quanto faturamos por mês",
    "como variou o faturamento mensal",
    "faturamento mês a mês",
    "como evoluiu a receita ao longo do tempo",
    "monthly turnover over time",
    "how did revenue change month to month",
  ],
  orders_by_region: [
    "orders by region",
    "how many orders in each state",
    "sales grouped by region",
    "show order count per region",
    "pedidos por região",
    "quantidade de pedidos em cada estado",
    "vendas agrupadas por região",
  ],
  recent_orders: [
    "show recent orders",
    "latest ten orders",
    "list newest purchases",
    "orders from last month",
    "recent customer purchases",
    "pedidos recentes",
    "últimos pedidos",
    "compras mais novas",
    "pedidos do mês passado",
  ],
};
const tokenize = (text) =>
  text
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .match(/[a-z0-9]+/g) || [];
const model = Object.entries(examples).map(([intent, docs]) => {
  const counts = new Map();
  let total = 0;
  for (const doc of docs)
    for (const word of new Set(tokenize(doc))) {
      counts.set(word, (counts.get(word) || 0) + 1);
      total++;
    }
  return { intent, counts, total, prior: docs.length };
});
const vocabulary = new Set(model.flatMap(({ counts }) => [...counts.keys()]));
export function classify(text) {
  const words = [...new Set(tokenize(text))];
  if (!words.length) return { intent: null, confidence: 0 };
  const scores = model.map((m) => ({
    intent: m.intent,
    score:
      Math.log(m.prior) +
      words.reduce(
        (s, w) =>
          s +
          Math.log(((m.counts.get(w) || 0) + 1) / (m.total + vocabulary.size)),
        0,
      ),
  }));
  scores.sort((a, b) => b.score - a.score);
  const exp = scores.map((x) => Math.exp(x.score - scores[0].score));
  const confidence = exp[0] / exp.reduce((a, b) => a + b, 0);
  return { intent: confidence >= 0.4 ? scores[0].intent : null, confidence };
}
const has = (s, pattern) => pattern.test(s);
export function parseQuestion(raw) {
  const text = raw.trim();
  if (!text || text.length > 500)
    return {
      blocked: true,
      error: text
        ? "Keep questions under 500 characters."
        : "Enter a question to begin.",
    };
  if (
    /[;]|--|\/\*|\*\/|\b(drop|delete|update|insert|alter|pragma|attach|detach|union|exec|execute)\b/i.test(
      text,
    ) ||
    /\bselect\s+.+\s+from\b|\bfrom\s+\w+\s+where\b/i.test(text)
  )
    return {
      blocked: true,
      error:
        "That request contains SQL or a write-style instruction. Ask a supported sales question instead.",
    };
  const { intent, confidence } = classify(text);
  if (!intent)
    return {
      error:
        "I could not confidently map that to a supported sales question. Try one of the examples.",
      confidence,
    };
  const normalized = text
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  let limit = 10;
  const number = normalized.match(/\b(\d{1,2})\b/);
  if (number) limit = Math.min(25, Math.max(1, Number(number[1])));
  else if (has(normalized, /\b(cinco|five)\b/)) limit = 5;
  else if (has(normalized, /\b(tres|three)\b/)) limit = 3;
  let date = "all";
  if (has(normalized, /\b(last quarter|ultimo trimestre|trimestre passado)\b/))
    date = "last_quarter";
  else if (has(normalized, /\b(this year|este ano)\b/)) date = "this_year";
  else if (has(normalized, /\b(last month|mes passado|ultimo mes)\b/))
    date = "last_month";
  else if (has(normalized, /\b(this month|este mes)\b/)) date = "this_month";
  const dimension = has(normalized, /\b(state|estado)\b/) ? "state" : "region";
  return {
    intent,
    confidence,
    limit,
    date,
    dimension,
    language:
      /[\u00C0-\u024F]/.test(text) ||
      /\b(quais|qual|como|quanto|vendas|pedidos|produtos|mais|trimestre|faturamento|receita|variou|estado)\b/i.test(
        normalized,
      )
        ? "pt-BR"
        : "en",
  };
}
export const trainingExamples = examples;
