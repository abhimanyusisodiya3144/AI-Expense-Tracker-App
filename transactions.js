// ============================================================
// TRANSACTIONS.JS — CRUD for income/expense transactions
// ============================================================

const TRANSACTIONS_KEY = 'expense_tracker_transactions';

/** Get all transactions */
function getAllTransactions() {
  return LS.get(TRANSACTIONS_KEY, []);
}

/** Save all transactions */
function saveAllTransactions(txns) {
  LS.set(TRANSACTIONS_KEY, txns);
}

/** Get transactions for current user */
function getUserTransactions() {
  const user = getCurrentUser();
  if (!user) return [];
  return getAllTransactions().filter(t => t.userId === user.id);
}

/** Add a transaction */
function addTransaction(data) {
  const user = getCurrentUser();
  if (!user) return null;

  const all = getAllTransactions();

  // AI auto-categorize if expense and no explicit category
  let category = data.category;
  let aiCategory = false;
  let aiConfidence = null;

  if (data.type === 'expense' && (!category || category === 'auto')) {
    const result = aiCategorize(data.description);
    category = result.category;
    aiCategory = true;
    aiConfidence = result.confidence;
  }

  const txn = {
    id: generateUUID(),
    userId: user.id,
    type: data.type,
    amount: parseFloat(data.amount),
    description: data.description.trim(),
    category: category || (data.type === 'income' ? 'Other' : 'Others'),
    date: data.date || today(),
    note: (data.note || '').trim(),
    aiCategory,
    aiConfidence,
    createdAt: Date.now()
  };

  all.push(txn);
  saveAllTransactions(all);
  return txn;
}

/** Update a transaction */
function updateTransaction(id, data) {
  const all = getAllTransactions();
  const idx = all.findIndex(t => t.id === id);
  if (idx === -1) return null;

  const existing = all[idx];
  const updated = {
    ...existing,
    amount: parseFloat(data.amount) || existing.amount,
    description: data.description?.trim() || existing.description,
    category: data.category || existing.category,
    date: data.date || existing.date,
    note: (data.note || '').trim(),
    updatedAt: Date.now()
  };

  all[idx] = updated;
  saveAllTransactions(all);
  return updated;
}

/** Delete a transaction */
function deleteTransaction(id) {
  const all = getAllTransactions();
  const filtered = all.filter(t => t.id !== id);
  saveAllTransactions(filtered);
}

/** Get dashboard stats for current user (current month) */
function getDashboardStats() {
  const user = getCurrentUser();
  if (!user) return { income: 0, expenses: 0, balance: 0, savingsRate: 0 };

  const ym = currentYearMonth();
  const txns = getUserTransactions().filter(t => getYearMonth(t.date) === ym);

  const income = txns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = txns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = income - expenses;
  const savingsRate = income > 0 ? ((balance / income) * 100).toFixed(1) : 0;

  return { income, expenses, balance, savingsRate };
}

/** Get all-time balance */
function getAllTimeBalance() {
  const txns = getUserTransactions();
  const income = txns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = txns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  return { income, expenses, balance: income - expenses };
}

/** Search and filter transactions */
function filterTransactions(opts = {}) {
  let txns = getUserTransactions();
  const { search, type, category, dateFrom, dateTo, sortBy, page = 1, perPage = 15 } = opts;

  if (search) {
    const q = search.toLowerCase();
    txns = txns.filter(t =>
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      (t.note && t.note.toLowerCase().includes(q))
    );
  }
  if (type && type !== 'all') txns = txns.filter(t => t.type === type);
  if (category && category !== 'all') txns = txns.filter(t => t.category === category);
  if (dateFrom) txns = txns.filter(t => t.date >= dateFrom);
  if (dateTo) txns = txns.filter(t => t.date <= dateTo);

  // Sort
  switch (sortBy) {
    case 'oldest': txns.sort((a, b) => a.date.localeCompare(b.date)); break;
    case 'amount-desc': txns.sort((a, b) => b.amount - a.amount); break;
    case 'amount-asc': txns.sort((a, b) => a.amount - b.amount); break;
    default: txns.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }

  const total = txns.length;
  const totalPages = Math.ceil(total / perPage);
  const start = (page - 1) * perPage;
  const items = txns.slice(start, start + perPage);

  return { items, total, totalPages, page };
}

/** Get category totals for current month */
function getCategoryTotals() {
  const ym = currentYearMonth();
  const expenses = getUserTransactions().filter(t => t.type === 'expense' && getYearMonth(t.date) === ym);
  const totals = {};
  EXPENSE_CATEGORIES.forEach(c => totals[c] = 0);
  expenses.forEach(t => { totals[t.category] = (totals[t.category] || 0) + t.amount; });
  return totals;
}

/** Get monthly data for last N months */
function getMonthlyData(n = 6) {
  const months = getLastNMonths(n);
  const txns = getUserTransactions();
  return months.map(({ label, yearMonth }) => {
    const month = txns.filter(t => getYearMonth(t.date) === yearMonth);
    const income = month.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = month.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { label, yearMonth, income, expense };
  });
}

/** Get recent transactions */
function getRecentTransactions(limit = 5) {
  return getUserTransactions()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .slice(0, limit);
}

/** Get spending by day for current month (for line chart) */
function getDailySpending() {
  const ym = currentYearMonth();
  const expenses = getUserTransactions().filter(t => t.type === 'expense' && getYearMonth(t.date) === ym);
  const daysInMonth = new Date().getDate();
  const daily = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    amount: 0,
    cumulative: 0
  }));
  expenses.forEach(t => {
    const day = new Date(t.date + 'T00:00:00').getDate() - 1;
    if (day >= 0 && day < daily.length) daily[day].amount += t.amount;
  });
  let cum = 0;
  daily.forEach(d => { cum += d.amount; d.cumulative = cum; });
  return daily;
}
