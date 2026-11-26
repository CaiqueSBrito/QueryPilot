import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
const regions = [
  ["Northeast", "NY"],
  ["Northeast", "MA"],
  ["South", "TX"],
  ["South", "FL"],
  ["Midwest", "IL"],
  ["Midwest", "OH"],
  ["West", "CA"],
  ["West", "WA"],
];
const products = [
  "Cobalt Desk Lamp",
  "Field Notes Set",
  "Arc Wireless Mouse",
  "Canvas Tote",
  "Ceramic Pour-over",
  "Alpine Bottle",
  "Grid Notebook",
  "Studio Headphones",
];
export async function createDatabase() {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const db = new SQL.Database();
  db.run(
    "CREATE TABLE customers(customer_id INTEGER PRIMARY KEY, customer_name TEXT NOT NULL, region TEXT NOT NULL, state TEXT NOT NULL); CREATE TABLE products(product_id INTEGER PRIMARY KEY, product_name TEXT NOT NULL, category TEXT NOT NULL); CREATE TABLE orders(order_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers, order_date TEXT NOT NULL); CREATE TABLE order_items(order_id INTEGER NOT NULL REFERENCES orders, product_id INTEGER NOT NULL REFERENCES products, quantity INTEGER NOT NULL, unit_price REAL NOT NULL);",
  );
  const customer = db.prepare("INSERT INTO customers VALUES(?,?,?,?)");
  regions.forEach(([region, state], i) => {
    customer.run([
      i + 1,
      [
        "Avery Chen",
        "Jordan Lee",
        "Morgan Diaz",
        "Riley Patel",
        "Sam Rivera",
        "Taylor Kim",
        "Casey Brooks",
        "Alex Morgan",
      ][i],
      region,
      state,
    ]);
  });
  customer.free();
  const product = db.prepare("INSERT INTO products VALUES(?,?,?)");
  products.forEach((name, i) =>
    product.run([
      i + 1,
      name,
      ["Lighting", "Stationery", "Accessories", "Bags", "Kitchen"][i % 5],
    ]),
  );
  product.free();
  const order = db.prepare("INSERT INTO orders VALUES(?,?,?)");
  const item = db.prepare("INSERT INTO order_items VALUES(?,?,?,?)");
  const anchor = new Date();
  // Match SQLite's UTC calendar, including around local midnight.
  for (let i = 0; i < 96; i++) {
    const d = new Date(
      Date.UTC(
        anchor.getUTCFullYear(),
        anchor.getUTCMonth() - 11 + Math.floor(i / 8),
        2 + ((i * 3) % 25),
      ),
    );
    if (d > anchor) d.setUTCDate(anchor.getUTCDate());
    const date = d.toISOString().slice(0, 10);
    const customerId = (i % 8) + 1;
    order.run([i + 1, customerId, date]);
    for (let j = 0; j < 2 + (i % 3); j++) {
      const productId = ((i * 3 + j * 5) % products.length) + 1;
      const quantity = 1 + ((i * 7 + j * 3 + productId * productId) % 9);
      const price = [24, 38, 52, 19, 44, 31, 16, 89][productId - 1];
      item.run([i + 1, productId, quantity, price]);
    }
  }
  order.free();
  item.free();
  return db;
}
