/* =========================================================
   Personal & Shared Expense Anomaly Monitor
   Plain JavaScript. All data lives in arrays, so refreshing
   the page brings back the sample data.

   Flow:  change the data  ->  call render()  ->  screens update
   ========================================================= */

/* ---------- 1. Fixed lists ---------- */
const CATEGORIES = ["Food", "Transport", "Rent", "Utilities", "Shopping", "Entertainment", "Education", "Other"];
const COLORS = ["#3f51d9", "#0f9d8a", "#e07a1f", "#8b5cf6", "#d9467a", "#2f9e44", "#0e7fc0", "#8a8f9c"];
const PEOPLE = ["You", "Ali", "Sara", "Hamza"];

/* ---------- 2. Small helper functions ---------- */
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

// 1500 -> "PKR 1,500"
const money = (n) => "PKR " + Math.round(n).toLocaleString("en-PK");

// Stops text typed by the user from being treated as HTML
const escapeHTML = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Date object -> "2026-11-30" (uses local time)
function toDateText(d) {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

// "2026-11-30" -> Date object
function toDate(text) {
  const [y, m, d] = text.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const now = new Date();
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const TODAY = toDateText(today);
const THIS_MONTH = TODAY.slice(0, 7); // "2026-11"

// "2026-11" for n months before the current month
const monthKey = (n) => toDateText(new Date(today.getFullYear(), today.getMonth() - n, 1)).slice(0, 7);

// "2026-11" -> "Nov 2026"
const monthName = (key) => toDate(key + "-01").toLocaleDateString("en-GB", { month: "short", year: "numeric" });

const niceDate = (text) => toDate(text).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Whole days from today until a date (negative = in the past)
const daysUntil = (text) => Math.round((toDate(text) - today) / 86400000);

// A date inside a month that is n months ago. Never goes past today.
function sampleDate(monthsAgo, day) {
  if (monthsAgo === 0) day = Math.min(day, today.getDate());
  return toDateText(new Date(today.getFullYear(), today.getMonth() - monthsAgo, day));
}

function addDays(n) {
  return toDateText(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
}

// Split a whole-rupee amount equally. Left-over rupees go to the first people.
function equalSplit(amount, names) {
  const base = Math.floor(amount / names.length);
  const extra = amount % names.length;
  const shares = {};
  names.forEach((name, i) => (shares[name] = base + (i < extra ? 1 : 0)));
  return shares;
}

/* ---------- 3. Sample data ---------- */
let nextId = 1;
let expenses = [];

// Creates one sample expense and adds it to the array
function seed(title, amount, category, monthsAgo, day, shared) {
  expenses.push({
    id: nextId++,
    title,
    amount,
    category,
    date: sampleDate(monthsAgo, day),
    type: shared ? "shared" : "personal",
    paidBy: shared ? shared.paidBy : "You",
    splitType: "equal",
    shares: shared ? equalSplit(amount, PEOPLE) : {},
    settled: shared ? shared.settled : false,
  });
}

// Five normal months, used for the trend chart and the averages
for (let m = 5; m >= 1; m--) {
  const change = (m % 3) * 200; // makes the months slightly different
  seed("Flat rent", 40000, "Rent", m, 2, { paidBy: "You", settled: true });
  seed("Groceries", 6000 + change, "Food", m, 5);
  seed("Dining out", 3000, "Food", m, 14);
  seed("Fuel", 3500 + change, "Transport", m, 8);
  seed("Electricity", 8000, "Utilities", m, 10, { paidBy: "Ali", settled: true });
  seed("Internet bill", 2500, "Utilities", m, 3);
  seed("Clothes", 3000 + change, "Shopping", m, 18);
  seed("Movie night", 2000, "Entertainment", m, 20);
  seed("Books and printing", 3000, "Education", m, 12);
}

// Current month: chosen so that every alert type appears
seed("Flat rent", 40000, "Rent", 0, 2, { paidBy: "You", settled: false });
seed("Groceries", 6500, "Food", 0, 5);
seed("Dining out", 3200, "Food", 0, 14);
seed("Pizza night", 1800, "Food", 0, 21); // duplicate pair
seed("Pizza night", 1800, "Food", 0, 21);
seed("Fuel", 3600, "Transport", 0, 8);
seed("Electricity", 8400, "Utilities", 0, 10, { paidBy: "Ali", settled: false });
seed("Internet bill", 2500, "Utilities", 0, 3);
seed("Winter jacket and shoes", 18500, "Shopping", 0, 24); // unusual
seed("Movie night", 2000, "Entertainment", 0, 20);
seed("Books and printing", 3000, "Education", 0, 12);

// Monthly budget for each category
const budgets = {
  Food: 15000, Transport: 6000, Rent: 14000, Utilities: 7000,
  Shopping: 8000, Entertainment: 4000, Education: 6000, Other: 4000,
};

// dueDay remembers the day of the month, e.g. the 31st
function makeBill(name, amount, category, due) {
  return { id: nextId++, name, amount, category, due, dueDay: toDate(due).getDate(), lastPaid: "" };
}

let bills = [
  makeBill("Internet", 2500, "Utilities", addDays(2)),
  makeBill("Netflix", 1100, "Entertainment", addDays(10)),
  makeBill("Gym membership", 3000, "Other", addDays(18)),
];

// Remembers alerts the user closed:  { alertId: { status, title } }
const closedAlerts = {};

// id of the expense being edited (null = adding a new one)
let editingId = null;

/* ---------- 4. Calculations ---------- */

// The part of an expense that is YOUR cost
const myShare = (e) => (e.type === "personal" ? e.amount : e.shares["You"] || 0);

const sum = (list) => list.reduce((total, n) => total + n, 0);

const monthTotal = (key) => sum(expenses.filter((e) => e.date.startsWith(key)).map(myShare));

const categorySpent = (category) =>
  sum(expenses.filter((e) => e.category === category && e.date.startsWith(THIS_MONTH)).map(myShare));

// Positive = that person owes you. Negative = you owe them.
function getBalances() {
  const balances = {};
  PEOPLE.slice(1).forEach((p) => (balances[p] = 0));

  expenses
    .filter((e) => e.type === "shared" && !e.settled)
    .forEach((e) => {
      if (e.paidBy === "You") {
        Object.keys(e.shares)
          .filter((name) => name !== "You")
          .forEach((name) => (balances[name] += e.shares[name]));
      } else {
        balances[e.paidBy] -= e.shares["You"] || 0;
      }
    });
  return balances;
}

/* ---------- 5. Alert rules ---------- */
function getAllAlerts() {
  const alerts = [];
  const add = (id, severity, title, reason) => alerts.push({ id, severity, title, reason });
  const thisMonth = expenses.filter((e) => e.date.startsWith(THIS_MONTH));

  // Rules 1 and 2: budget warning (80%) and budget exceeded (100%)
  for (const cat of CATEGORIES) {
  const limit = budgets[cat];
  if (!(limit > 0)) continue;

  const spent = categorySpent(cat);

  if (spent >= limit) {
    add(
      `budget-${cat}-${THIS_MONTH}-exceeded`,
      "red",
      `${cat} budget exceeded`,
      `Your share is ${money(spent)} of the ${money(limit)} budget (100% or more).`
    );
  } else if (spent >= limit * 0.8) {
    add(
      `budget-${cat}-${THIS_MONTH}-warning`,
      "yellow",
      `${cat} budget warning`,
      `Your share is ${money(spent)} of the ${money(limit)} budget (80% or more).`
    );
  }
}
  // Rule 3: unusual expense (more than 2x the average of OTHER expenses in the category)
  thisMonth.forEach((e) => {
    const others = expenses.filter((x) => x.category === e.category && x.id !== e.id);
    if (others.length < 2) return; // not enough history to compare
    const average = sum(others.map((x) => x.amount)) / others.length;
    if (e.amount > 2 * average) {
      add(`unusual-${e.id}-${e.amount}-${e.category}`, "yellow", `Unusual expense: ${e.title}`,
        `${money(e.amount)} is more than 2x the usual ${e.category} expense (average ${money(average)}).`);
    }
  });

  // Rule 4: spending spike (this month is over 50% above the average of past months)
  const pastTotals = [1, 2, 3, 4, 5].map((n) => monthTotal(monthKey(n))).filter((t) => t > 0);
  if (pastTotals.length > 0) {
    const average = sum(pastTotals) / pastTotals.length;
    const current = monthTotal(THIS_MONTH);
    if (current > 1.5 * average) {
      const higher = Math.round((current / average - 1) * 100);
      add(`spike-${THIS_MONTH}`, "red", "Spending spike this month",
        `You spent ${money(current)}, which is ${higher}% above your monthly average of ${money(average)}.`);
    }
  }

  // Rule 5: duplicate expense (same title, amount, category and date)
  const groups = {};
  thisMonth.forEach((e) => {
    const key = JSON.stringify([e.title.toLowerCase(), e.amount, e.category, e.date]);
    if (!groups[key]) groups[key] = [];
    groups[key].push(e);
  });
  Object.values(groups)
    .filter((g) => g.length > 1)
    .forEach((g) => {
      add(`dup-${g.map((e) => e.id).join("-")}`, "yellow", `Possible duplicate: ${g[0].title}`,
        `${g.length} entries of ${money(g[0].amount)} in ${g[0].category} on ${niceDate(g[0].date)}.`);
    });

  // Rule 6: bills due within 3 days (overdue bills are shown in red)
  bills.forEach((b) => {
    const days = daysUntil(b.due);
    if (days > 3) return;
    const when = days < 0 ? `was due ${-days} day(s) ago` : days === 0 ? "is due today" : `is due in ${days} day(s)`;
    add(`bill-${b.id}-${b.due}-${days < 0 ? "late" : "soon"}`, days < 0 ? "red" : "blue",
      `${days < 0 ? "Bill overdue" : "Bill due soon"}: ${b.name}`,
      `${money(b.amount)} ${when} (${niceDate(b.due)}).`);
  });

  // Most serious first
  const order = { red: 0, yellow: 1, blue: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

// Alerts that are not resolved or dismissed
const activeAlerts = () => getAllAlerts().filter((a) => !closedAlerts[a.id]);

/* ---------- 6. Drawing the screens ---------- */
function render() {
  renderDashboard();
  renderExpenses();
  renderBudgets();
  renderAlerts();
}

function renderDashboard() {
  const spent = monthTotal(THIS_MONTH);
  const remaining = sum(Object.values(budgets)) - spent;

  $("#monthLabel").textContent = `${monthName(THIS_MONTH)} · shared expenses count only your share`;
  $("#totalSpent").textContent = money(spent);
  $("#remaining").textContent = (remaining < 0 ? "Over by " : "") + money(Math.abs(remaining));
  $("#remaining").className = remaining < 0 ? "negative" : "positive";
  $("#activeCount").textContent = activeAlerts().length;

  // Pie chart: each category gets a slice from "start" % to "end" %
  let start = 0;
  const slices = [];
  let legend = "";
  CATEGORIES.forEach((cat, i) => {
    const value = categorySpent(cat);
    if (value === 0) return;
    const end = start + (value / spent) * 100;
    slices.push(`${COLORS[i]} ${start}% ${end}%`);
    legend += `<li><span class="dot" style="background:${COLORS[i]}"></span>
      ${cat} <b>${money(value)} (${Math.round(end - start)}%)</b></li>`;
    start = end;
  });
  $("#pie").style.background = slices.length ? `conic-gradient(${slices.join(",")})` : "#e3e7f0";
  $("#legend").innerHTML = legend || "<li>No spending this month.</li>";

  // Trend chart: bar height is relative to the biggest month
  const keys = [5, 4, 3, 2, 1, 0].map(monthKey);
  const totals = keys.map(monthTotal);
  const biggest = Math.max(...totals, 1);
  $("#trend").innerHTML = keys.map((key, i) => `
    <div class="bar-col ${key === THIS_MONTH ? "current" : ""}" title="${monthName(key)}: ${money(totals[i])}">
      <span>${(totals[i] / 1000).toFixed(1)}k</span>
      <div class="bar-area"><div class="bar" style="height:${(totals[i] / biggest) * 100}%"></div></div>
      <span>${monthName(key).split(" ")[0]}</span>
    </div>`).join("");

  // Shared balances
  $("#balances").innerHTML = Object.entries(getBalances()).map(([name, value]) => {
    let text = "All settled";
    if (value > 0) text = `<b class="positive">owes you ${money(value)}</b>`;
    if (value < 0) text = `<b class="negative">you owe ${money(-value)}</b>`;
    return `<li><span>${name}</span><span>${text}</span></li>`;
  }).join("");

  // Five newest expenses
  $("#recent").innerHTML = sortByNewest(expenses).slice(0, 5).map((e) => `
    <li>
      <div class="info">${escapeHTML(e.title)}<div class="muted">${e.category} · ${niceDate(e.date)}</div></div>
      <b>${money(e.amount)}</b>
    </li>`).join("") || "<li>No transactions yet.</li>";
}

const sortByNewest = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

function renderExpenses() {
  // Rebuild the month filter, keeping the user's choice
  const chosen = $("#fMonth").value;
  const months = [...new Set(expenses.map((e) => e.date.slice(0, 7)))].sort().reverse();
  if (chosen && !months.includes(chosen)) months.push(chosen);
  $("#fMonth").innerHTML = '<option value="">All</option>' +
    months.map((m) => `<option value="${m}">${monthName(m)}</option>`).join("");
  $("#fMonth").value = chosen;

  const list = sortByNewest(expenses.filter(matchesFilters));
  $("#resultCount").textContent = `Showing ${list.length} of ${expenses.length}`;

  $("#expenseList").innerHTML = list.map((e) => {
    let splitText = "";
    let tags = `<span class="tag">${e.type}</span>`;
    let settleButton = "";

    if (e.type === "shared") {
      const parts = Object.entries(e.shares).map(([name, value]) => `${name} ${money(value)}`).join(", ");
      splitText = `<div class="muted">Paid by ${e.paidBy} · ${e.splitType} split: ${parts}</div>`;
      if (e.settled) tags += ' <span class="tag settled">settled</span>';
      settleButton = `<button type="button" class="btn" data-action="settle" data-id="${e.id}">
        ${e.settled ? "Mark unsettled" : "Mark settled"}</button>`;
    }

    return `<li>
      <div class="info">
        <b>${escapeHTML(e.title)}</b> ${tags}
        <div class="muted">${e.category} · ${niceDate(e.date)}</div>
        ${splitText}
      </div>
      <div class="right">
        <b>${money(e.amount)}</b>
        ${settleButton}
        <button type="button" class="btn" data-action="edit" data-id="${e.id}">Edit</button>
        <button type="button" class="btn danger" data-action="delete" data-id="${e.id}">Delete</button>
      </div>
    </li>`;
  }).join("") || "<li>No expenses match these filters.</li>";
}

function matchesFilters(e) {
  const search = $("#fSearch").value.trim().toLowerCase();
  const category = $("#fCategory").value;
  const type = $("#fType").value;
  const status = $("#fStatus").value;
  const month = $("#fMonth").value;

  if (search && !e.title.toLowerCase().includes(search)) return false;
  if (category && e.category !== category) return false;
  if (type && e.type !== type) return false;
  // Settled / unsettled only makes sense for shared expenses
  if (status && (e.type !== "shared" || e.settled !== (status === "settled"))) return false;
  if (month && !e.date.startsWith(month)) return false;
  return true;
}

function renderBudgets() {
  $("#budgetList").innerHTML = CATEGORIES.map((cat) => {
    const spent = categorySpent(cat);
    const percent = (spent / budgets[cat]) * 100;
    const colour = percent >= 100 ? "red" : percent >= 80 ? "yellow" : "";
    return `<div class="budget">
      <div class="budget-top">
        <b>${cat}</b>
        <span class="muted">${money(spent)} of ${money(budgets[cat])} (${Math.floor(percent)}%)</span>
      </div>
      <div class="progress"><div class="${colour}" style="width:${Math.min(percent, 100)}%"></div></div>
      <form class="budget-edit" data-category="${cat}" novalidate>
        <input type="number" min="1" step="1" value="${budgets[cat]}" aria-label="${cat} budget in PKR">
        <button type="submit" class="btn">Save</button>
      </form>
      <small class="error"></small>
    </div>`;
  }).join("");

  const sorted = [...bills].sort((a, b) => a.due.localeCompare(b.due));
  $("#billList").innerHTML = sorted.map((b) => {
    const days = daysUntil(b.due);
    const when = days < 0 ? "Overdue" : days === 0 ? "Due today" : `Due in ${days} day(s)`;
    const paid = b.lastPaid ? ` · last paid ${niceDate(b.lastPaid)}` : "";
    return `<li>
      <div class="info">
        <b>${escapeHTML(b.name)}</b>
        <div class="muted">${b.category} · ${niceDate(b.due)} · ${when}${paid}</div>
      </div>
      <div class="right">
        <b>${money(b.amount)}</b>
        <button type="button" class="btn primary" data-action="pay" data-id="${b.id}">Mark Paid</button>
        <button type="button" class="btn danger" data-action="remove" data-id="${b.id}">Delete</button>
      </div>
    </li>`;
  }).join("") || "<li>No recurring bills.</li>";
}

function renderAlerts() {
  const all = getAllAlerts();
  const active = all.filter((a) => !closedAlerts[a.id]);
  const labels = { blue: "Reminder", yellow: "Warning", red: "Critical" };

  $("#navBadge").textContent = active.length || "";

  $("#alertList").innerHTML = active.map((a) => `
    <li class="alert ${a.severity}">
      <span class="badge ${a.severity}">${labels[a.severity]}</span>
      <h3>${escapeHTML(a.title)}</h3>
      <p>${escapeHTML(a.reason)}</p>
      <div class="actions">
        <button type="button" class="btn primary" data-status="Resolved" data-id="${escapeHTML(a.id)}">Resolve</button>
        <button type="button" class="btn" data-status="Dismissed" data-id="${escapeHTML(a.id)}">Dismiss</button>
      </div>
    </li>`).join("") || '<li class="card">No active alerts. Everything looks normal.</li>';

  $("#historyList").innerHTML = Object.entries(closedAlerts).map(([id, item]) => `
    <li>
      <div class="info">${escapeHTML(item.title)}<div class="muted">${item.status}</div></div>
      <button type="button" class="btn" data-restore="${escapeHTML(id)}">Restore</button>
    </li>`).join("") || "<li>Nothing here yet.</li>";
}

/* ---------- 7. Messages and errors ---------- */
let toastTimer;
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 2500);
}

// Show a message under a field and give the field a red border
function showError(field, message) {
  $(`[data-error="${field}"]`).textContent = message;
  const input = document.getElementById(field);
  if (input) input.classList.add("invalid");
}

function clearErrors(form) {
  form.querySelectorAll(".error").forEach((el) => (el.textContent = ""));
  form.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
}

// A valid amount is a whole number from 1 to 10,000,000
const isValidAmount = (n) => Number.isInteger(n) && n >= 1 && n <= 10000000;
const AMOUNT_MESSAGE = "Enter a whole number from 1 to 10,000,000.";

/* ---------- 8. Expense form ---------- */

// Show or hide the split section, and preview the shares
function updateSplitUI() {
  $("#splitBox").hidden = $("#type").value !== "shared";
  const custom = $("#splitType").value === "custom";
  const amount = Number($("#amount").value);
  const selected = selectedPeople();

  $$(".share-input").forEach((input) => {
    input.hidden = !custom;
    input.disabled = !selected.includes(input.dataset.person);
  });

  let info = "";
  if (custom) {
    const entered = sum(selected.map((p) => Number(shareInput(p).value)));
    info = `Entered ${money(entered)} of ${money(amount)}`;
  } else if (isValidAmount(amount) && selected.length > 0) {
    info = Object.entries(equalSplit(amount, selected)).map(([n, v]) => `${n}: ${money(v)}`).join(" · ");
  }
  $("#splitInfo").textContent = info;
}

const selectedPeople = () => [...$$(".person-check:checked")].map((box) => box.value);
const shareInput = (name) => $(`.share-input[data-person="${name}"]`);

function resetExpenseForm() {
  editingId = null;
  $("#expenseForm").reset();
  clearErrors($("#expenseForm"));
  $("#date").value = TODAY;
  $("#formTitle").textContent = "Add expense";
  $("#saveBtn").textContent = "Add expense";
  $("#cancelBtn").textContent = "Clear form";
  updateSplitUI();
}

function startEdit(id) {
  const e = expenses.find((x) => x.id === id);
  resetExpenseForm();
  editingId = id;

  $("#title").value = e.title;
  $("#amount").value = e.amount;
  $("#category").value = e.category;
  $("#date").value = e.date;
  $("#type").value = e.type;

  if (e.type === "shared") {
    $("#paidBy").value = e.paidBy;
    $("#splitType").value = e.splitType;
    $$(".person-check").forEach((box) => (box.checked = box.value in e.shares));
    Object.entries(e.shares).forEach(([name, value]) => (shareInput(name).value = value));
  }

  $("#formTitle").textContent = "Edit expense";
  $("#saveBtn").textContent = "Save changes";
  $("#cancelBtn").textContent = "Cancel edit";
  updateSplitUI();
  $("#expenseForm").scrollIntoView({ behavior: "smooth" });
}

function saveExpense(event) {
  event.preventDefault(); // stop the page from reloading
  clearErrors($("#expenseForm"));

  const title = $("#title").value.trim();
  const amount = Number($("#amount").value);
  const category = $("#category").value;
  const date = $("#date").value;
  const type = $("#type").value;
  const paidBy = $("#paidBy").value;
  const splitType = $("#splitType").value;
  let shares = {};
  let valid = true;

  const fail = (field, message) => { showError(field, message); valid = false; };

  if (title.length < 2) fail("title", "Title must have at least 2 characters.");
  if (!isValidAmount(amount)) fail("amount", AMOUNT_MESSAGE);
  if (!category) fail("category", "Please choose a category.");
  if (!date) fail("date", "Please choose a valid date.");
  else if (date > TODAY) fail("date", "Date cannot be in the future.");
  else if (date < "2000-01-01") fail("date", "Date must be in the year 2000 or later.");

  if (type === "shared") {
    const selected = selectedPeople();
    if (selected.length < 2) {
      fail("split", "Select at least 2 people.");
    } else if (isValidAmount(amount) && splitType === "equal") {
      if (amount < selected.length) fail("split", "Amount is too small to split.");
      else shares = equalSplit(amount, selected);
    } else if (isValidAmount(amount)) {
      selected.forEach((p) => (shares[p] = Number(shareInput(p).value)));
      const values = Object.values(shares);
      if (!values.every(isValidAmount)) {
        fail("split", "Every selected person needs a whole amount above 0.");
      } else if (sum(values) !== amount) {
        fail("split", `Shares add up to ${money(sum(values))} but the total is ${money(amount)}.`);
      }
    }
  }

  if (!valid) return;

  const data = {
    title, amount, category, date, type,
    paidBy: type === "shared" ? paidBy : "You",
    splitType: type === "shared" ? splitType : "equal",
    shares,
  };

  const wasEditing = editingId !== null;
  if (wasEditing) {
    const old = expenses.find((e) => e.id === editingId);
    // If the money or the people changed, it has to be settled again
    const moneyChanged = old.amount !== amount || old.paidBy !== data.paidBy ||
      old.type !== type || JSON.stringify(old.shares) !== JSON.stringify(shares);
    if (moneyChanged) old.settled = false;
    Object.assign(old, data);
  } else {
    expenses.push({ id: nextId++, ...data, settled: false });
  }

  resetExpenseForm();
  render();
  toast(wasEditing ? "Expense updated." : "Expense added.");
}

/* ---------- 9. Button actions ---------- */
function handleExpenseClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  const expense = expenses.find((e) => e.id === id);

  if (button.dataset.action === "edit") return startEdit(id);

  if (button.dataset.action === "settle") {
    expense.settled = !expense.settled;
    toast(expense.settled ? "Marked as settled." : "Marked as unsettled.");
  }

  if (button.dataset.action === "delete") {
    if (!confirm(`Delete "${expense.title}"?`)) return;
    expenses = expenses.filter((e) => e.id !== id);
    if (editingId === id) resetExpenseForm();
    toast("Expense deleted.");
  }
  render();
}

function handleBillClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const bill = bills.find((b) => b.id === Number(button.dataset.id));

  if (button.dataset.action === "pay") {
    if (!confirm(`Mark "${bill.name}" (${money(bill.amount)}) as paid today?`)) return;

    // 1) record the payment as an expense
    expenses.push({
      id: nextId++, title: `${bill.name} bill`, amount: bill.amount, category: bill.category,
      date: TODAY, type: "personal", paidBy: "You", splitType: "equal", shares: {}, settled: false,
    });

    // 2) move the due date to next month (31 Jan -> 28 Feb)
    const due = toDate(bill.due);
    const lastDay = new Date(due.getFullYear(), due.getMonth() + 2, 0).getDate();
    bill.due = toDateText(new Date(due.getFullYear(), due.getMonth() + 1, Math.min(bill.dueDay, lastDay)));
    bill.lastPaid = TODAY;
    toast("Bill paid and added to expenses.");
  }

  if (button.dataset.action === "remove") {
    if (!confirm(`Delete the bill "${bill.name}"?`)) return;
    bills = bills.filter((b) => b.id !== bill.id);
    toast("Bill deleted.");
  }
  render();
}

function saveBudget(event) {
  event.preventDefault();
  const form = event.target;
  const input = form.querySelector("input");
  const error = form.parentElement.querySelector(".error");
  const value = Number(input.value);

  if (!isValidAmount(value)) {
    error.textContent = AMOUNT_MESSAGE;
    input.classList.add("invalid");
    return;
  }
  budgets[form.dataset.category] = value;
  render();
  toast(`${form.dataset.category} budget saved.`);
}

function addBill(event) {
  event.preventDefault();
  clearErrors($("#billForm"));

  const name = $("#billName").value.trim();
  const amount = Number($("#billAmount").value);
  const category = $("#billCategory").value;
  const due = $("#billDue").value;
  let valid = true;
  const fail = (field, message) => { showError(field, message); valid = false; };

  if (name.length < 2) fail("billName", "Name must have at least 2 characters.");
  else if (bills.some((b) => b.name.toLowerCase() === name.toLowerCase())) fail("billName", "This bill already exists.");
  if (!isValidAmount(amount)) fail("billAmount", AMOUNT_MESSAGE);
  if (!category) fail("billCategory", "Please choose a category.");
  if (!due) fail("billDue", "Please choose a due date.");
  else if (due < TODAY) fail("billDue", "Due date cannot be in the past.");

  if (!valid) return;

  bills.push(makeBill(name, amount, category, due));
  $("#billForm").reset();
  render();
  toast("Bill added.");
}

function handleAlertClick(event) {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.status) {
    const alert = getAllAlerts().find((a) => a.id === button.dataset.id);
    closedAlerts[alert.id] = { status: button.dataset.status, title: alert.title };
    toast(`Alert ${button.dataset.status.toLowerCase()}.`);
  }
  if (button.dataset.restore) {
    delete closedAlerts[button.dataset.restore];
    toast("Alert restored. It shows again if the problem still exists.");
  }
  render();
}

function showScreen(name) {
  $$(".screen").forEach((s) => s.classList.toggle("active", s.id === name));
  $$(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.screen === name));
  window.scrollTo(0, 0);
}

/* ---------- 10. Start the app ---------- */
function init() {
  // Fill the dropdowns
  const options = (list) => list.map((x) => `<option value="${x}">${x}</option>`).join("");
  $("#category").innerHTML = '<option value="">Choose...</option>' + options(CATEGORIES);
  $("#billCategory").innerHTML = $("#category").innerHTML;
  $("#fCategory").innerHTML = '<option value="">All</option>' + options(CATEGORIES);
  $("#paidBy").innerHTML = options(PEOPLE);

  // One checkbox (and one custom amount box) for each person
  $("#people").innerHTML = PEOPLE.map((p) => `
    <div class="person">
      <label><input type="checkbox" class="person-check" value="${p}" checked> ${p}</label>
      <input type="number" class="share-input" data-person="${p}" min="1" step="1"
             placeholder="Share" aria-label="${p}'s share">
    </div>`).join("");

  $("#date").max = TODAY;
  $("#billDue").min = TODAY;

  // Connect buttons, forms and filters to their functions
  $$(".nav-btn").forEach((b) => b.addEventListener("click", () => showScreen(b.dataset.screen)));
  $("#expenseForm").addEventListener("submit", saveExpense);
  $("#expenseForm").addEventListener("input", updateSplitUI);
  $("#expenseForm").addEventListener("change", updateSplitUI);
  $("#cancelBtn").addEventListener("click", resetExpenseForm);
  $("#expenseList").addEventListener("click", handleExpenseClick);

  ["#fSearch", "#fCategory", "#fType", "#fStatus", "#fMonth"].forEach((id) => {
    // Use "input" only. A "change" event also fires when the search box loses
    // focus, which would redraw the list in the middle of a button click.
    $(id).addEventListener("input", renderExpenses);
  });
  $("#clearFilters").addEventListener("click", () => {
    ["#fSearch", "#fCategory", "#fType", "#fStatus", "#fMonth"].forEach((id) => ($(id).value = ""));
    renderExpenses();
  });

  $("#budgetList").addEventListener("submit", saveBudget);
  $("#billList").addEventListener("click", handleBillClick);
  $("#billForm").addEventListener("submit", addBill);
  $("#alerts").addEventListener("click", handleAlertClick);

  resetExpenseForm();
  render();
}

init();
async function loadBudgetLimits() {
  try {
    const response = await fetch("http://localhost:3000/api/budgets", {
      signal: AbortSignal.timeout(3000)
    });
    if (!response.ok) throw new Error(`Server error: ${response.status}`);

    const data = await response.json();

    for (const item of data) {
      if (Object.hasOwn(budgets, item.category) &&
          Number.isFinite(item.limit) && item.limit >= 0) {
        budgets[item.category] = item.limit;
      }
    }

    render();
  } catch (error) {
    console.warn("Could not load budgets. Keeping current values.", error);
  }
}

loadBudgetLimits();