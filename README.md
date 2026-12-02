# Personal & Shared Expense Anomaly Monitor

A web app (shown as **ExpenseMonitor**) that helps people track their own spending and money shared with others, and warns them when something looks unusual. Built for the *Generative AI for Software Development* course project at Riphah International University.

## Features

- Add, edit and delete personal and shared expenses
- Split shared bills (for example equally) and see who owes whom
- Monthly budgets per category with progress
- Alerts with a reason: budget warning (80%+), budget exceeded, spending spike, unusual expense (more than 2x the category average), possible duplicate and bill reminders
- Dashboard with a category chart, monthly chart, shared balances and recent transactions
- Search and filter the expense history

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js, Express (port 3000) |
| Data | Sample data in memory (SQLite design planned) |
| Testing | Node.js built-in test runner (`node:test`) |

## Project Structure

```
Personal_Shared_Expense_Anomaly_Monitor/
|-- backend/
|   |-- package.json
|   `-- server.js
|-- tests/
|   `-- all.test.js
|-- app.js
|-- index.html
`-- style.css
```

## Getting Started

**Requirements:** Node.js (LTS), Git, VS Code with the Live Server extension.

```bash
git clone https://github.com/Maryam4707/Personal_Shared_Expense_Anomaly_Monitor.git
cd Personal_Shared_Expense_Anomaly_Monitor/backend
npm install
node server.js
```

Then open `index.html` with **Live Server** (for example `http://127.0.0.1:5500`).

Check the API: open <http://localhost:3000/api/budgets>. A JSON list of budgets should appear.

## API

Base URL: `http://localhost:3000`

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/api/expenses` | List expenses (filters: `month`, `category`, `type`) |
| GET | `/api/expenses/:id` | Get one expense |
| POST | `/api/expenses` | Add an expense |
| PATCH | `/api/expenses/:id` | Edit an expense or update its settled status |
| DELETE | `/api/expenses/:id` | Delete an expense |
| GET | `/api/budgets` | List category budgets with spending |
| PUT | `/api/budgets/:category` | Create or replace a budget limit |
| DELETE | `/api/budgets/:category` | Remove a budget |

Example `GET /api/budgets` response:

```json
[
  { "category": "Food", "limit": 15000, "spent": 6000 },
  { "category": "Transport", "limit": 6000, "spent": 0 }
]
```

## Unit Tests

Run from the project folder (not the backend folder):

```bash
node --test tests/all.test.js
```

There are 80 tests in 8 suites (equalSplit, money/escapeHTML/isValidAmount, dates, myShare/sum/monthTotal, getBalances, budget alerts, unusual expense rule, bill due dates). Latest run: 79 passed, 0 failed, 1 todo (known issue BUG-02: an overdue bill moves forward by only one month).

See `Project_Documentation.docx` for the full installation guide, user manual and demo plan.

## Team

Group: Gen Ai innovators

Tayyaba Iqbal, Mahtab Mazhar, Arusa Shaukat, Nayyab Razzaq, Hoorain Ashiq, Maryam Saeed (Documentation & Demo Lead)

## License

(to be added)