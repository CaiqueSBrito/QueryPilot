const dateSql = (date, column) =>
  ({
    all: "1=1",
    last_quarter: `${column} >= date('now','start of month',printf('-%d months',((cast(strftime('%m','now') as integer)-1)%3)+3)) AND ${column} < date('now','start of month',printf('-%d months',(cast(strftime('%m','now') as integer)-1)%3))`,
    last_month: `${column} >= date('now','start of month','-1 month') AND ${column} < date('now','start of month')`,
    this_year: `${column} >= date('now','start of year') AND ${column} <= date('now')`,
    this_month: `${column} >= date('now','start of month') AND ${column} <= date('now')`,
  })[date] || "1=1";

export function buildQuery(plan) {
  const where = dateSql(plan.date, "o.order_date");
  switch (plan.intent) {
    case "top_products":
      return {
        sql: `SELECT p.product_name AS Product, SUM(oi.quantity) AS Units, ROUND(SUM(oi.quantity * oi.unit_price),2) AS Revenue FROM order_items oi JOIN products p ON p.product_id=oi.product_id JOIN orders o ON o.order_id=oi.order_id WHERE ${where} GROUP BY p.product_id ORDER BY Units DESC LIMIT ?`,
        params: [plan.limit],
        chart: "bar",
        chartValue: "Units",
        title: "Units sold by product",
      };
    case "revenue_trend":
      return {
        sql: `SELECT strftime('%Y-%m',o.order_date) AS Month, ROUND(SUM(oi.quantity*oi.unit_price),2) AS Revenue FROM orders o JOIN order_items oi ON oi.order_id=o.order_id WHERE ${where} GROUP BY Month ORDER BY Month LIMIT 24`,
        params: [],
        chart: "line",
        chartValue: "Revenue",
        title: "Revenue by month",
      };
    case "orders_by_region": {
      const field = plan.dimension === "state" ? "c.state" : "c.region";
      return {
        sql: `SELECT ${field} AS Region, COUNT(DISTINCT o.order_id) AS Orders, ROUND(SUM(oi.quantity*oi.unit_price),2) AS Revenue FROM orders o JOIN customers c ON c.customer_id=o.customer_id JOIN order_items oi ON oi.order_id=o.order_id WHERE ${where} GROUP BY ${field} ORDER BY Orders DESC LIMIT ?`,
        params: [plan.limit],
        chart: "bar",
        chartValue: "Orders",
        title: "Orders by region",
      };
    }
    case "recent_orders":
      return {
        sql: `SELECT o.order_id AS "Order", o.order_date AS Date, c.customer_name AS Customer, c.region AS Region, ROUND(SUM(oi.quantity*oi.unit_price),2) AS Total FROM orders o JOIN customers c ON c.customer_id=o.customer_id JOIN order_items oi ON oi.order_id=o.order_id WHERE ${where} GROUP BY o.order_id ORDER BY o.order_date DESC LIMIT ?`,
        params: [plan.limit],
        chart: "bar",
        chartValue: "Total",
        title: "Recent orders",
      };
    default:
      throw new Error("Unsupported intent");
  }
}

export function runQuery(db, plan) {
  const { sql, params, ...meta } = buildQuery(plan);
  const statement = db.prepare(sql);
  try {
    statement.bind(params);
    const rows = [];
    while (statement.step()) rows.push(statement.getAsObject());
    return { sql, rows, ...meta };
  } finally {
    statement.free();
  }
}
