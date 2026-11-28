// ============================================================
// APP.JS — Main application logic, routing, UI rendering
// ============================================================

let currentView = 'dashboard';
let txnPage = 1;
let txnFilters = { search: '', type: 'all', category: 'all', dateFrom: '', dateTo: '', sortBy: 'newest' };
let editingTxnId = null;

// ── App Bootstrap ─────────────────────────────────────────────
function boot() {
  if (isLoggedIn()) {
    initApp();
  } else {
    showAuthScreen();
  }
}

function showAuthScreen() {
  document.getElementById('auth-container').style.display = 'flex';
  document.getElementById('app-container').style.display = 'none';
  initAuthUI();
}

function initApp() {
  document.getElementById('auth-container').style.display = 'none';
  document.getElementById('app-container').style.display = 'flex';

  const user = getCurrentUser();
  // Update user info in sidebar
  document.getElementById('sidebar-user-name').textContent = user.name;
  document.getElementById('sidebar-user-email').textContent = user.email;
  document.getElementById('user-avatar').textContent = user.name.charAt(0).toUpperCase();

  initSidebarNav();
  initFAB();
  initModal();
  navigateTo('dashboard');
}

// ── Navigation ────────────────────────────────────────────────
function navigateTo(view) {
  currentView = view;
  destroyAllCharts();

  // Update sidebar active
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === view);
  });

  // Hide all views
  document.querySelectorAll('.view-panel').forEach(el => el.classList.remove('active'));

  // Show target view
  const panel = document.getElementById(`view-${view}`);
  if (panel) {
    panel.classList.add('active');
    panel.style.animation = 'none';
    requestAnimationFrame(() => {
      panel.style.animation = '';
      panel.classList.add('view-enter');
      setTimeout(() => panel.classList.remove('view-enter'), 400);
    });
  }

  // Update page title
  const titles = {
    dashboard: '📊 Dashboard',
    transactions: '📋 Transactions',
    add: '➕ Add Transaction',
    analytics: '📈 Analytics',
    budget: '💼 Budget',
    'ai-summary': '🤖 AI Insights',
    settings: '⚙️ Settings'
  };
  const titleEl = document.getElementById('page-title');
  if (titleEl) titleEl.textContent = titles[view] || 'Dashboard';

  // Render view content
  renderView(view);

  // Close sidebar on mobile
  if (window.innerWidth < 768) {
    document.getElementById('sidebar').classList.remove('open');
  }
}

function renderView(view) {
  switch (view) {
    case 'dashboard': renderDashboard(); break;
    case 'transactions': renderTransactions(); break;
    case 'add': renderAddForm(); break;
    case 'analytics': renderAnalytics(); break;
    case 'budget': renderBudgetView(); break;
    case 'ai-summary': renderAISummary(); break;
    case 'settings': renderSettings(); break;
  }
}

// ── Sidebar ───────────────────────────────────────────────────
function initSidebarNav() {
  document.querySelectorAll('.nav-item[data-view]').forEach(el => {
    el.addEventListener('click', () => navigateTo(el.dataset.view));
  });
  document.getElementById('logout-btn').addEventListener('click', handleLogout);
  document.getElementById('hamburger-btn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
  document.getElementById('sidebar-overlay').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('open');
  });
}

function handleLogout() {
  logoutUser();
  destroyAllCharts();
  showToast('Logged out successfully. See you soon! 👋', 'info');
  setTimeout(() => showAuthScreen(), 800);
}

// ── FAB ───────────────────────────────────────────────────────
function initFAB() {
  const fab = document.getElementById('fab-btn');
  if (fab) fab.addEventListener('click', () => {
    navigateTo('add');
  });
}

// ── Dashboard ─────────────────────────────────────────────────
function renderDashboard() {
  const stats = getDashboardStats();

  // Animate stat cards
  const incEl = document.getElementById('dash-income');
  const expEl = document.getElementById('dash-expense');
  const balEl = document.getElementById('dash-balance');
  const srEl = document.getElementById('dash-savings-rate');

  if (incEl) animateCounter(incEl, stats.income);
  if (expEl) animateCounter(expEl, stats.expenses);
  if (balEl) animateCounter(balEl, stats.balance);
  if (srEl) srEl.textContent = stats.savingsRate + '%';

  // Update balance card color
  const balCard = document.getElementById('balance-card');
  if (balCard) {
    balCard.classList.toggle('negative', stats.balance < 0);
  }

  // Mini category chart
  setTimeout(() => renderMiniCategoryChart(), 100);

  // Recent transactions
  renderRecentTransactions();

  // AI tips carousel
  startAITipsCarousel();

  // Budget mini widget
  renderDashboardBudget();

  // Month label
  document.querySelectorAll('.current-month-label').forEach(el => {
    el.textContent = currentMonthLabel();
  });
}

function renderRecentTransactions() {
  const container = document.getElementById('recent-txns-list');
  if (!container) return;
  const txns = getRecentTransactions(5);
  if (txns.length === 0) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon">📭</div>
      <p>No transactions yet. Start by adding your first transaction!</p>
      <button class="btn btn-primary" onclick="navigateTo('add')">+ Add Transaction</button>
    </div>`;
    return;
  }
  container.innerHTML = txns.map(t => renderTransactionItem(t)).join('');
}

function renderDashboardBudget() {
  const container = document.getElementById('dash-budget-widget');
  if (!container) return;
  const { overall } = getBudgetUtilization();
  if (overall.budget <= 0) {
    container.innerHTML = `<div class="set-budget-prompt">
      <span>💼</span>
      <span>Set a monthly budget</span>
      <button class="btn btn-outline btn-sm" onclick="navigateTo('budget')">Set Budget</button>
    </div>`;
    return;
  }
  const pct = clamp(overall.percentage, 0, 100);
  const statusClass = overall.status === 'danger' ? 'budget-danger' : overall.status === 'warning' ? 'budget-warning' : 'budget-safe';
  container.innerHTML = `
    <div class="dash-budget-info">
      <span class="dash-budget-label">Monthly Budget</span>
      <span class="dash-budget-pct ${statusClass}">${overall.percentage.toFixed(0)}%</span>
    </div>
    <div class="progress-bar-wrap">
      <div class="progress-bar ${statusClass}" style="width: ${pct}%"></div>
    </div>
    <div class="dash-budget-amounts">
      <span>${formatCurrency(overall.spent)} spent</span>
      <span>${formatCurrency(overall.budget)} budget</span>
    </div>
  `;
}

let tipTimer;
function startAITipsCarousel() {
  clearInterval(tipTimer);
  const el = document.getElementById('ai-tip-content');
  if (!el) return;
  function showTip() {
    const tip = getNextAITip();
    el.style.opacity = '0';
    setTimeout(() => {
      el.innerHTML = `<span class="tip-icon">${tip.icon}</span><span>${tip.text}</span>`;
      el.style.opacity = '1';
    }, 300);
  }
  showTip();
  tipTimer = setInterval(showTip, 5000);
}

// ── Transactions View ─────────────────────────────────────────
function renderTransactions() {
  renderTransactionFilters();
  loadTransactions();
}

function renderTransactionFilters() {
  const panel = document.getElementById('view-transactions');
  const filterBar = panel?.querySelector('.filter-bar');
  if (!filterBar) return;

  // Set current filter values
  const searchEl = panel.querySelector('#txn-search');
  const typeEl = panel.querySelector('#txn-filter-type');
  const catEl = panel.querySelector('#txn-filter-cat');
  const dateFromEl = panel.querySelector('#txn-date-from');
  const dateToEl = panel.querySelector('#txn-date-to');
  const sortEl = panel.querySelector('#txn-sort');

  if (searchEl) searchEl.value = txnFilters.search;
  if (typeEl) typeEl.value = txnFilters.type;
  if (catEl) catEl.value = txnFilters.category;
  if (dateFromEl) dateFromEl.value = txnFilters.dateFrom;
  if (dateToEl) dateToEl.value = txnFilters.dateTo;
  if (sortEl) sortEl.value = txnFilters.sortBy;
}

function loadTransactions() {
  const container = document.getElementById('txn-list-body');
  const paginationEl = document.getElementById('txn-pagination');
  const totalEl = document.getElementById('txn-total-count');
  if (!container) return;

  const result = filterTransactions({ ...txnFilters, page: txnPage, perPage: 12 });

  if (totalEl) totalEl.textContent = `${result.total} transaction${result.total !== 1 ? 's' : ''}`;

  if (result.items.length === 0) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-icon">🔍</div>
      <p>${txnFilters.search || txnFilters.type !== 'all' || txnFilters.category !== 'all' ? 'No transactions match your filters.' : 'No transactions yet. Add your first one!'}</p>
      ${!txnFilters.search ? `<button class="btn btn-primary" onclick="navigateTo('add')">+ Add Transaction</button>` : ''}
    </div>`;
    if (paginationEl) paginationEl.innerHTML = '';
    return;
  }

  container.innerHTML = result.items.map(t => renderTransactionItem(t, true)).join('');

  // Pagination
  if (paginationEl) {
    let pages = '';
    if (result.totalPages > 1) {
      if (txnPage > 1) pages += `<button class="page-btn" onclick="changePage(${txnPage - 1})">‹ Prev</button>`;
      for (let i = Math.max(1, txnPage - 2); i <= Math.min(result.totalPages, txnPage + 2); i++) {
        pages += `<button class="page-btn ${i === txnPage ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
      }
      if (txnPage < result.totalPages) pages += `<button class="page-btn" onclick="changePage(${txnPage + 1})">Next ›</button>`;
    }
    paginationEl.innerHTML = pages;
  }
}

function changePage(page) {
  txnPage = page;
  loadTransactions();
  document.getElementById('view-transactions')?.scrollIntoView({ behavior: 'smooth' });
}

/** Render a single transaction item */
function renderTransactionItem(t, showActions = false) {
  const isIncome = t.type === 'income';
  const icon = CATEGORY_ICONS[t.category] || '💰';
  const color = CATEGORY_COLORS[t.category] || '#94A3B8';
  return `
    <div class="txn-item" data-id="${t.id}">
      <div class="txn-icon-wrap" style="background: ${color}22; border-color: ${color}44;">
        <span class="txn-icon">${icon}</span>
      </div>
      <div class="txn-info">
        <div class="txn-desc">${t.description}</div>
        <div class="txn-meta">
          <span class="txn-category" style="background: ${color}22; color: ${color};">${t.category}</span>
          ${t.aiCategory ? `<span class="ai-badge" title="AI predicted (${Math.round((t.aiConfidence||0.8)*100)}% confidence)">🤖 AI</span>` : ''}
          <span class="txn-date">${relativeTime(t.date)}</span>
          ${t.note ? `<span class="txn-note" title="${t.note}">📝</span>` : ''}
        </div>
      </div>
      <div class="txn-right">
        <div class="txn-amount ${isIncome ? 'income' : 'expense'}">
          ${isIncome ? '+' : '-'}${formatCurrency(t.amount)}
        </div>
        ${showActions ? `
        <div class="txn-actions">
          <button class="txn-action-btn edit" onclick="openEditModal('${t.id}')" title="Edit">✏️</button>
          <button class="txn-action-btn delete" onclick="openDeleteModal('${t.id}')" title="Delete">🗑️</button>
        </div>` : ''}
      </div>
    </div>`;
}

// ── Add/Edit Transaction Form ─────────────────────────────────
function renderAddForm(prefill = {}) {
  const typeEl = document.getElementById('txn-type');
  const isExpense = (prefill.type || typeEl?.value || 'expense') === 'expense';

  document.getElementById('form-title').textContent = editingTxnId ? '✏️ Edit Transaction' : '➕ Add Transaction';
  document.getElementById('submit-txn-btn').textContent = editingTxnId ? 'Update Transaction' : 'Add Transaction';

  if (typeEl) {
    typeEl.value = prefill.type || 'expense';
    typeEl.removeEventListener('change', onTypeChange);
    typeEl.addEventListener('change', onTypeChange);
  }

  updateCategoryOptions(isExpense);
  populateFormFields(prefill);
  initAICategorize();
}

function onTypeChange() {
  const isExpense = document.getElementById('txn-type').value === 'expense';
  updateCategoryOptions(isExpense);
  updateAISection(isExpense);
}

function updateCategoryOptions(isExpense) {
  const catEl = document.getElementById('txn-category');
  if (!catEl) return;
  const cats = isExpense ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  catEl.innerHTML = `<option value="auto">${isExpense ? '🤖 Auto-detect (AI)' : 'Select category'}</option>` +
    cats.map(c => `<option value="${c}">${CATEGORY_ICONS[c]} ${c}</option>`).join('');
  updateAISection(isExpense);
}

function updateAISection(isExpense) {
  const aiSection = document.getElementById('ai-category-section');
  if (aiSection) aiSection.style.display = isExpense ? 'block' : 'none';
}

function populateFormFields(prefill) {
  if (prefill.amount) document.getElementById('txn-amount').value = prefill.amount;
  if (prefill.description) document.getElementById('txn-description').value = prefill.description;
  if (prefill.category) document.getElementById('txn-category').value = prefill.category;
  if (prefill.date) document.getElementById('txn-date').value = prefill.date;
  if (prefill.note) document.getElementById('txn-note').value = prefill.note;
  else {
    if (!prefill.amount) document.getElementById('txn-amount').value = '';
    if (!prefill.description) document.getElementById('txn-description').value = '';
    if (!prefill.date) document.getElementById('txn-date').value = today();
    if (!prefill.note) document.getElementById('txn-note').value = '';
    clearAIPreview();
  }
}

function initAICategorize() {
  const descEl = document.getElementById('txn-description');
  if (!descEl) return;
  descEl.removeEventListener('input', onDescriptionInput);
  descEl.addEventListener('input', debounce(onDescriptionInput, 400));
}

const onDescriptionInput = () => {
  const desc = document.getElementById('txn-description')?.value;
  const type = document.getElementById('txn-type')?.value;
  const catEl = document.getElementById('txn-category');
  if (!desc || type !== 'expense' || !catEl) return;
  if (catEl.value !== 'auto') return;

  if (desc.length < 2) { clearAIPreview(); return; }

  const result = aiCategorize(desc);
  showAIPreview(result);
};

function showAIPreview(result) {
  const preview = document.getElementById('ai-preview');
  if (!preview) return;
  const conf = Math.round(result.confidence * 100);
  const color = CATEGORY_COLORS[result.category] || '#94A3B8';
  preview.innerHTML = `
    <div class="ai-preview-inner" style="border-color: ${color}44;">
      <span class="ai-preview-icon">🤖</span>
      <div class="ai-preview-text">
        <span>Predicted: <strong style="color:${color}">${CATEGORY_ICONS[result.category]} ${result.category}</strong></span>
        <div class="ai-conf-bar-wrap">
          <div class="ai-conf-bar" style="width:${conf}%; background:${color}"></div>
        </div>
        <span class="ai-conf-label">${conf}% confidence${result.matched ? ` (matched: "${result.matched}")` : ''}</span>
      </div>
    </div>`;
  preview.style.display = 'block';
}

function clearAIPreview() {
  const preview = document.getElementById('ai-preview');
  if (preview) { preview.innerHTML = ''; preview.style.display = 'none'; }
}

function handleTransactionSubmit(e) {
  e.preventDefault();
  const type = document.getElementById('txn-type').value;
  const amount = document.getElementById('txn-amount').value;
  const description = document.getElementById('txn-description').value;
  const category = document.getElementById('txn-category').value;
  const date = document.getElementById('txn-date').value;
  const note = document.getElementById('txn-note').value;

  if (!amount || parseFloat(amount) <= 0) { showToast('Please enter a valid amount.', 'error'); return; }
  if (!description.trim()) { showToast('Please enter a description.', 'error'); return; }

  const btn = document.getElementById('submit-txn-btn');
  btn.classList.add('loading');
  btn.disabled = true;

  setTimeout(() => {
    btn.classList.remove('loading');
    btn.disabled = false;

    if (editingTxnId) {
      updateTransaction(editingTxnId, { type, amount, description, category, date, note });
      editingTxnId = null;
      showToast('Transaction updated! ✅', 'success');
    } else {
      const txn = addTransaction({ type, amount, description, category, date, note });
      if (txn && txn.aiCategory) {
        showToast(`🤖 AI auto-categorized as "${txn.category}" (${Math.round(txn.aiConfidence * 100)}% confidence)`, 'info', 4000);
      }
      showToast(`${type === 'income' ? '💰 Income' : '💸 Expense'} added successfully!`, 'success');
    }

    // Reset form
    document.getElementById('txn-form').reset();
    document.getElementById('txn-date').value = today();
    clearAIPreview();
    checkBudgetAlerts();
    navigateTo('dashboard');
  }, 500);
}

// ── Analytics ─────────────────────────────────────────────────
function renderAnalytics() {
  const analysis = aiSpendingAnalysis(getAllTransactions());
  const container = document.getElementById('analytics-ai-section');
  if (container) {
    if (!analysis) {
      container.innerHTML = '<div class="empty-state"><div class="empty-icon">📊</div><p>Add some expense transactions to see AI spending analysis!</p></div>';
    } else {
      container.innerHTML = renderSpendingAnalysisHTML(analysis);
    }
  }
  setTimeout(() => { renderAllCharts(); }, 100);
}

function renderSpendingAnalysisHTML(analysis) {
  const { breakdown, topCategory, dailyAvg, velocityChange, transactionCount } = analysis;
  return `
    <div class="analysis-stats-row">
      <div class="analysis-stat-card glass-card">
        <div class="stat-icon">📊</div>
        <div class="stat-val">${transactionCount}</div>
        <div class="stat-label">Transactions</div>
      </div>
      <div class="analysis-stat-card glass-card">
        <div class="stat-icon">📅</div>
        <div class="stat-val">${formatCurrency(dailyAvg)}</div>
        <div class="stat-label">Daily Average</div>
      </div>
      <div class="analysis-stat-card glass-card">
        <div class="stat-icon">${CATEGORY_ICONS[topCategory?.category || 'Others']}</div>
        <div class="stat-val" style="color:${CATEGORY_COLORS[topCategory?.category || 'Others']}">${topCategory?.category || '—'}</div>
        <div class="stat-label">Top Category</div>
      </div>
      ${velocityChange !== null ? `
      <div class="analysis-stat-card glass-card">
        <div class="stat-icon">${parseFloat(velocityChange) > 0 ? '📈' : '📉'}</div>
        <div class="stat-val" style="color:${parseFloat(velocityChange) > 0 ? '#F43F5E' : '#10B981'}">${velocityChange > 0 ? '+' : ''}${velocityChange}%</div>
        <div class="stat-label">vs Last Week</div>
      </div>` : ''}
    </div>
    <div class="category-breakdown-list">
      ${breakdown.filter(b => b.amount > 0).map(b => `
        <div class="breakdown-item">
          <span class="breakdown-icon">${CATEGORY_ICONS[b.category]}</span>
          <span class="breakdown-name">${b.category}</span>
          <div class="breakdown-bar-wrap">
            <div class="breakdown-bar" style="width:${b.percentage}%; background:${CATEGORY_COLORS[b.category]}"></div>
          </div>
          <span class="breakdown-pct">${b.percentage}%</span>
          <span class="breakdown-amt">${formatCurrency(b.amount)}</span>
        </div>`).join('')}
    </div>`;
}

// ── AI Summary ────────────────────────────────────────────────
function renderAISummary() {
  const container = document.getElementById('ai-summary-content');
  if (!container) return;

  const summary = aiMonthlySummary(getAllTransactions());
  const suggestions = aiSavingsSuggestions(getAllTransactions());

  container.innerHTML = `
    <div class="ai-summary-hero glass-card">
      <div class="ai-summary-header">
        <div class="ai-robot-icon">🤖</div>
        <div>
          <h3 class="ai-headline">${summary ? summary.headline : 'No data available'}</h3>
          <p class="ai-subline">${currentMonthLabel()} • AI Monthly Analysis</p>
        </div>
        ${summary?.grade ? `<div class="ai-grade-badge grade-${summary.grade.replace('+', 'plus')}">${summary.grade}</div>` : ''}
      </div>
      ${summary ? `
      <div class="ai-stats-row">
        <div class="ai-stat">
          <div class="ai-stat-label">Income</div>
          <div class="ai-stat-val income">${formatCurrency(summary.stats.income)}</div>
        </div>
        <div class="ai-stat">
          <div class="ai-stat-label">Expenses</div>
          <div class="ai-stat-val expense">${formatCurrency(summary.stats.expenses)}</div>
        </div>
        <div class="ai-stat">
          <div class="ai-stat-label">Savings</div>
          <div class="ai-stat-val ${summary.stats.savings >= 0 ? 'income' : 'expense'}">${formatCurrency(summary.stats.savings)}</div>
        </div>
        <div class="ai-stat">
          <div class="ai-stat-label">Savings Rate</div>
          <div class="ai-stat-val">${summary.stats.savingsRate}%</div>
        </div>
      </div>
      <div class="ai-paragraphs">
        ${summary.paragraphs.map(p => `<p class="ai-paragraph">${p}</p>`).join('')}
      </div>` : '<p class="ai-paragraph">Add transactions to generate your AI report.</p>'}
    </div>

    <div class="savings-suggestions-section">
      <h3 class="section-title">💡 AI Savings Suggestions</h3>
      <div class="suggestions-grid">
        ${suggestions.map(s => `
          <div class="suggestion-card glass-card priority-${s.priority}">
            <div class="suggestion-header">
              <span class="suggestion-icon">${s.icon}</span>
              <span class="suggestion-title">${s.title}</span>
              <span class="priority-badge ${s.priority}">${capitalize(s.priority)}</span>
            </div>
            <p class="suggestion-desc">${s.desc}</p>
            ${s.saving ? `<div class="suggestion-saving">Potential saving: <strong>${formatCurrency(s.saving)}/month</strong></div>` : ''}
          </div>`).join('')}
      </div>
    </div>
  `;
}

// ── Settings ──────────────────────────────────────────────────
function renderSettings() {
  const user = getCurrentUser();
  const container = document.getElementById('settings-content');
  if (!container || !user) return;

  const txns = getUserTransactions();
  container.innerHTML = `
    <div class="settings-section glass-card">
      <h3 class="section-title">👤 Profile</h3>
      <div class="settings-form">
        <div class="form-group">
          <label>Display Name</label>
          <input type="text" id="settings-name" class="form-input" value="${user.name}">
        </div>
        <div class="form-group">
          <label>Email</label>
          <input type="email" class="form-input" value="${user.email}" disabled>
        </div>
        <button class="btn btn-primary" onclick="saveProfile()">Save Profile</button>
      </div>
    </div>

    <div class="settings-section glass-card">
      <h3 class="section-title">📊 Data Overview</h3>
      <div class="data-stats-grid">
        <div class="data-stat"><span>${txns.length}</span><label>Total Transactions</label></div>
        <div class="data-stat"><span>${txns.filter(t=>t.type==='income').length}</span><label>Income Entries</label></div>
        <div class="data-stat"><span>${txns.filter(t=>t.type==='expense').length}</span><label>Expense Entries</label></div>
        <div class="data-stat"><span>${txns.filter(t=>t.aiCategory).length}</span><label>AI Categorized</label></div>
      </div>
    </div>

    <div class="settings-section glass-card">
      <h3 class="section-title">📤 Export Data</h3>
      <div class="export-btns">
        <button class="btn btn-primary" onclick="exportToCSV()">
          📊 Export as CSV
        </button>
        <button class="btn btn-outline" onclick="exportToPDF()">
          📄 Download PDF Report
        </button>
      </div>
    </div>

    <div class="settings-section glass-card danger-zone">
      <h3 class="section-title">⚠️ Danger Zone</h3>
      <p class="danger-desc">Permanently delete all your transaction data. This cannot be undone.</p>
      <button class="btn btn-danger" onclick="confirmClearData()">🗑️ Clear All Data</button>
    </div>
  `;
}

function saveProfile() {
  const name = document.getElementById('settings-name')?.value?.trim();
  if (!name) { showToast('Name cannot be empty.', 'error'); return; }
  const updated = updateUserProfile(name);
  document.getElementById('sidebar-user-name').textContent = updated.name;
  document.getElementById('user-avatar').textContent = updated.name.charAt(0).toUpperCase();
  showToast('Profile updated! ✅', 'success');
}

function confirmClearData() {
  const modal = document.getElementById('delete-modal');
  if (modal) {
    document.getElementById('delete-modal-msg').textContent = 'Are you sure you want to delete ALL your transaction data? This cannot be undone!';
    document.getElementById('confirm-delete-btn').onclick = () => {
      const user = getCurrentUser();
      if (!user) return;
      const all = getAllTransactions().filter(t => t.userId !== user.id);
      saveAllTransactions(all);
      closeModal('delete-modal');
      showToast('All transaction data cleared.', 'info');
      navigateTo('dashboard');
    };
    modal.classList.add('open');
  }
}

// ── Modals ────────────────────────────────────────────────────
function initModal() {
  document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.addEventListener('click', e => {
      if (e.target === modal) closeModal(modal.id);
    });
  });
  document.querySelectorAll('.modal-close-btn').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.closest('.modal-overlay').id));
  });
}

function openEditModal(id) {
  const txns = getAllTransactions();
  const txn = txns.find(t => t.id === id);
  if (!txn) return;
  editingTxnId = id;
  navigateTo('add');
  setTimeout(() => {
    document.getElementById('txn-type').value = txn.type;
    onTypeChange();
    populateFormFields({ ...txn });
    if (txn.category) document.getElementById('txn-category').value = txn.category;
    document.getElementById('form-title').textContent = '✏️ Edit Transaction';
    document.getElementById('submit-txn-btn').textContent = 'Update Transaction';
  }, 50);
}

function openDeleteModal(id) {
  const modal = document.getElementById('delete-modal');
  if (!modal) return;
  document.getElementById('delete-modal-msg').textContent = 'Are you sure you want to delete this transaction? This cannot be undone.';
  document.getElementById('confirm-delete-btn').onclick = () => {
    deleteTransaction(id);
    closeModal('delete-modal');
    showToast('Transaction deleted! 🗑️', 'info');
    loadTransactions();
    renderDashboard();
  };
  modal.classList.add('open');
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}

// ── Search/Filter Handlers ────────────────────────────────────
function initTransactionFilters() {
  const panel = document.getElementById('view-transactions');
  if (!panel) return;

  const applyFilter = debounce(() => { txnPage = 1; loadTransactions(); }, 300);

  panel.querySelector('#txn-search')?.addEventListener('input', e => { txnFilters.search = e.target.value; applyFilter(); });
  panel.querySelector('#txn-filter-type')?.addEventListener('change', e => { txnFilters.type = e.target.value; applyFilter(); });
  panel.querySelector('#txn-filter-cat')?.addEventListener('change', e => { txnFilters.category = e.target.value; applyFilter(); });
  panel.querySelector('#txn-date-from')?.addEventListener('change', e => { txnFilters.dateFrom = e.target.value; applyFilter(); });
  panel.querySelector('#txn-date-to')?.addEventListener('change', e => { txnFilters.dateTo = e.target.value; applyFilter(); });
  panel.querySelector('#txn-sort')?.addEventListener('change', e => { txnFilters.sortBy = e.target.value; applyFilter(); });
  panel.querySelector('#clear-filters-btn')?.addEventListener('click', () => {
    txnFilters = { search: '', type: 'all', category: 'all', dateFrom: '', dateTo: '', sortBy: 'newest' };
    txnPage = 1;
    renderTransactionFilters();
    loadTransactions();
  });
}

// ── Form Submit Handler ───────────────────────────────────────
function initFormHandlers() {
  const form = document.getElementById('txn-form');
  if (form) form.addEventListener('submit', handleTransactionSubmit);

  // Cancel edit
  document.getElementById('cancel-edit-btn')?.addEventListener('click', () => {
    editingTxnId = null;
    navigateTo('transactions');
  });
}

// ── App Init ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  boot();
  initTransactionFilters();
  initFormHandlers();
});
