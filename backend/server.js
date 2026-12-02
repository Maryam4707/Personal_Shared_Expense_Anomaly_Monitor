const express = require("express");
const app = express();
const PORT = 3000;

const budgets = {
  Food: 13000,
  Transport: 6000,
  Rent: 14000,
  Utilities: 7000,
  Shopping: 8000,
  Entertainment: 4000,
  Education: 6000,
  Other: 4000
};

const expenses = [
  { category: "Food", amount: 5000, date: "2026-12-01", type: "personal" },
  {
    category: "Food",
    amount: 3000,
    date: "2026-12-01",
    type: "shared",
    shares: [
      { person: "You", amount: 1000 },
      { person: "Ali", amount: 2000 }
    ]
  },
  { category: "Shopping", amount: 2000, date: "2026-12-01", type: "personal" }
];
app.use("/api/budgets", (req, res, next) => {
  res.set("Access-Control-Allow-Origin", "*");
  next();
});
app.get("/api/budgets", (req, res) => {
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const month = req.query.month ?? thisMonth;

  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: "month must be in YYYY-MM format" });
  }

  const result = Object.entries(budgets).map(([category, limit]) => {
    let spent = 0;

    for (const expense of expenses) {
      if (expense.category !== category || !expense.date.startsWith(month)) continue;

      if (expense.type === "shared") {
        const myShare = expense.shares.find(s => s.person === "You");
        if (myShare) spent += myShare.amount;
      } else {
        spent += expense.amount;
      }
    }

    return { category, limit, spent };
  });

  res.json(result);
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});