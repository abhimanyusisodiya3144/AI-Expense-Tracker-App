// ============================================================
// BUDGET.JS — Budget Management & Alerts
// ============================================================

const BUDGET_KEY = 'expense_tracker_budget';

const DEFAULT_BUDGET = {
  monthly: 0,
  categories: {
    Food: 0,
    Travel: 0,
    Shopping: 0,
    Bills: 0,
    Others: 0
  }
};

/** Get budget for current user */
function getBudget() {
  const user = getCurrentUser();
  if (!user) return { ...DEFAULT_BUDGET };
  const all = LS.get(BUDGET_KEY, {});
  return all[user.id] || { ...DEFAULT_BUDGET };
}

/** Save budget for current user */
function saveBudget(budget) {
  const user = getCurrentUser();
  if (!user) return;
  const all = LS.get(BUDGET_KEY, {});
  all[user.id] = budget;
  LS.set(BUDGET_KEY, all);
}

/** Update overall monthly budget */
function setMonthlyBudget(amount) {
  const budget = getBudget();
  budget.monthly = parseFloat(amount) || 0;
  saveBudget(budget);
}

/** Update category budget */
function setCategoryBudget(category, amount) {
  const budget = getBudget();
  budget.categories[category] = parseFloat(amount) || 0;
  saveBudget(budget);
}

/** Get budget utilization */
function getBudgetUtilization() {
  const budget = getBudget();
  const ym = currentYearMonth();
  const expenses = getUserTransactions().filter(t => t.type === 'expense' && getYearMonth(t.date) === ym);
  const totalSpent = expenses.reduce((s, t) => s + t.amount, 0);

  const overall = {
    budget: budget.monthly,
    spent: totalSpent,
    remaining: budget.monthly - totalSpent,
    percentage: budget.monthly > 0 ? Math.min((totalSpent / budget.monthly) * 100, 999) : 0,
    status: getStatus(totalSpent, budget.monthly)
  };

  const categories = {};
  EXPENSE_CATEGORIES.forEach(cat => {
    const catBudget = budget.categories[cat] || 0;
    const catSpent = expenses.filter(t => t.category === cat).reduce((s, t) => s + t.amount, 0);
    categories[cat] = {
      budget: catBudget,
      spent: catSpent,
      remaining: catBudget - catSpent,
      percentage: catBudget > 0 ? Math.min((catSpent / catBudget) * 100, 999) : 0,
      status: getStatus(catSpent, catBudget)
    };
  });

  return { overall, categories };
}

function getStatus(spent, budget) {
  if (budget <= 0) return 'none';
  const pct = (spent / budget) * 100;
  if (pct >= 100) return 'danger';
  if (pct >= 80) return 'warning';
  return 'safe';
}

/** Check for budget alerts and show toasts */
function checkBudgetAlerts() {
  const { overall, categories } = getBudgetUtilization();
  const alerts = [];

  if (overall.budget > 0) {
    if (overall.status === 'danger') {
      alerts.push({ msg: `🚨 Monthly budget exceeded! You've spent ${formatCurrency(overall.spent)} of your ${formatCurrency(overall.budget)} budget.`, type: 'error' });
    } else if (overall.status === 'warning') {
      alerts.push({ msg: `⚠️ 80% of monthly budget used! ${formatCurrency(overall.remaining)} remaining.`, type: 'warning' });
    }
  }

  EXPENSE_CATEGORIES.forEach(cat => {
    const c = categories[cat];
    if (c.budget > 0 && c.status === 'danger') {
      alerts.push({ msg: `🚨 ${CATEGORY_ICONS[cat]} ${cat} budget exceeded! Spent ${formatCurrency(c.spent)} / ${formatCurrency(c.budget)}.`, type: 'error' });
    } else if (c.budget > 0 && c.status === 'warning') {
      alerts.push({ msg: `⚠️ ${CATEGORY_ICONS[cat]} ${cat} budget at 80%! Only ${formatCurrency(c.remaining)} left.`, type: 'warning' });
    }
  });

  // Show first 2 alerts with delay
  alerts.slice(0, 2).forEach((a, i) => {
    setTimeout(() => showToast(a.msg, a.type, 5000), i * 1500);
  });

  return alerts;
}

// ── Budget UI ────────────────────────────────────────────────

function renderBudgetView() {
  const container = document.getElementById('budget-content');
  if (!container) return;
  const { overall, categories } = getBudgetUtilization();
  const budget = getBudget();

  const statusClass = s => s === 'danger' ? 'budget-danger' : s === 'warning' ? 'budget-warning' : 'budget-safe';
  const statusLabel = s => s === 'danger' ? '🚨 Exceeded' : s === 'warning' ? '⚠️ Near Limit' : '✅ On Track';

  container.innerHTML = `
    <div class="budget-section">
      <h3 class="section-title">💼 Overall Monthly Budget</h3>
      <div class="budget-setup-card glass-card">
        <div class="budget-setup-row">
          <label for="overall-budget-input">Monthly Budget (₹)</label>
          <div class="budget-input-wrap">
            <input type="number" id="overall-budget-input" class="budget-input" placeholder="e.g. 30000" value="${budget.monthly || ''}">
            <button class="btn btn-primary btn-sm" onclick="saveOverallBudget()">Save</button>
          </div>
        </div>
      </div>
      ${budget.monthly > 0 ? `
      <div class="budget-progress-card glass-card ${statusClass(overall.status)}">
        <div class="budget-progress-header">
          <span>Monthly Spending</span>
          <span class="budget-status-badge ${statusClass(overall.status)}">${statusLabel(overall.status)}</span>
        </div>
        <div class="budget-amounts">
          <span class="spent-amount">${formatCurrency(overall.spent)}</span>
          <span class="budget-separator">of</span>
          <span class="total-amount">${formatCurrency(overall.budget)}</span>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-bar ${statusClass(overall.status)}" style="width: ${clamp(overall.percentage, 0, 100)}%"></div>
        </div>
        <div class="budget-footer">
          <span>${overall.percentage.toFixed(1)}% used</span>
          <span>${overall.remaining >= 0 ? formatCurrency(overall.remaining) + ' remaining' : formatCurrency(Math.abs(overall.remaining)) + ' over budget'}</span>
        </div>
      </div>` : '<p class="no-budget-msg">Set a monthly budget to start tracking.</p>'}
    </div>

    <div class="budget-section">
      <h3 class="section-title">📂 Category Budgets</h3>
      <div class="category-budgets-grid">
        ${EXPENSE_CATEGORIES.map(cat => {
          const c = categories[cat];
          return `
          <div class="category-budget-card glass-card ${c.budget > 0 ? statusClass(c.status) : ''}">
            <div class="cat-budget-header">
              <span class="cat-icon">${CATEGORY_ICONS[cat]}</span>
              <span class="cat-name">${cat}</span>
              ${c.budget > 0 ? `<span class="budget-status-badge ${statusClass(c.status)}">${c.percentage.toFixed(0)}%</span>` : ''}
            </div>
            <div class="cat-budget-input-row">
              <input type="number" id="cat-budget-${cat}" class="budget-input budget-input-sm" placeholder="Budget (₹)" value="${c.budget || ''}">
              <button class="btn btn-primary btn-xs" onclick="saveCatBudget('${cat}')">Set</button>
            </div>
            ${c.budget > 0 ? `
            <div class="progress-bar-wrap mt-sm">
              <div class="progress-bar ${statusClass(c.status)}" style="width: ${clamp(c.percentage, 0, 100)}%"></div>
            </div>
            <div class="cat-budget-amounts">
              <span>${formatCurrency(c.spent)} spent</span>
              <span>${formatCurrency(c.budget)} budget</span>
            </div>` : ''}
          </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

function saveOverallBudget() {
  const val = document.getElementById('overall-budget-input')?.value;
  if (!val) return;
  setMonthlyBudget(val);
  showToast('Monthly budget saved! 💰', 'success');
  renderBudgetView();
  checkBudgetAlerts();
}

function saveCatBudget(cat) {
  const val = document.getElementById(`cat-budget-${cat}`)?.value;
  if (!val) return;
  setCategoryBudget(cat, val);
  showToast(`${CATEGORY_ICONS[cat]} ${cat} budget saved!`, 'success');
  renderBudgetView();
  checkBudgetAlerts();
}
