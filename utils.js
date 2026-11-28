// ============================================================
// UTILS.JS — Utility helpers
// ============================================================

/** Generate a UUID v4 */
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

/** Simple hash for passwords (NOT cryptographic — for demo purposes) */
function hashPassword(password) {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const chr = password.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return hash.toString(16);
}

/** Format currency */
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
}

/** Format date to display */
function formatDate(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Format date to YYYY-MM-DD */
function toISODate(date) {
  const d = new Date(date);
  return d.toISOString().split('T')[0];
}

/** Get today's date as YYYY-MM-DD */
function today() {
  return toISODate(new Date());
}

/** Get current month string: "Sep 2026" */
function currentMonthLabel() {
  return new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/** Get start of current month */
function startOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Get end of current month */
function endOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

/** Get YYYY-MM for a date */
function getYearMonth(dateStr) {
  return dateStr.substring(0, 7);
}

/** Current YYYY-MM */
function currentYearMonth() {
  return today().substring(0, 7);
}

/** Get last N months as [{label, yearMonth}] */
function getLastNMonths(n = 6) {
  const result = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    result.push({
      label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
      yearMonth: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    });
  }
  return result;
}

/** LocalStorage helpers */
const LS = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
  remove(key) {
    localStorage.removeItem(key);
  }
};

/** Session storage helpers */
const SS = {
  get(key, fallback = null) {
    try {
      const v = sessionStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },
  set(key, value) {
    sessionStorage.setItem(key, JSON.stringify(value));
  },
  remove(key) {
    sessionStorage.removeItem(key);
  }
};

/** Show a toast notification */
function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span><span class="toast-msg">${message}</span>`;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('toast-show'));
  setTimeout(() => {
    toast.classList.remove('toast-show');
    toast.addEventListener('transitionend', () => toast.remove());
  }, duration);
}

/** Animate a counter from 0 to value */
function animateCounter(el, target, duration = 800, prefix = '₹') {
  const start = performance.now();
  const from = parseFloat(el.dataset.prev || 0);
  el.dataset.prev = target;
  function update(ts) {
    const progress = Math.min((ts - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = from + (target - from) * eased;
    el.textContent = prefix + current.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

/** Debounce utility */
function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/** Category icons */
const CATEGORY_ICONS = {
  Food: '🍕',
  Travel: '✈️',
  Shopping: '🛍️',
  Bills: '📋',
  Others: '📦',
  Salary: '💼',
  Freelance: '💻',
  Business: '🏢',
  Other: '💰'
};

/** Category colors */
const CATEGORY_COLORS = {
  Food: '#F43F5E',
  Travel: '#3B82F6',
  Shopping: '#8B5CF6',
  Bills: '#F59E0B',
  Others: '#6B7280',
  Salary: '#10B981',
  Freelance: '#06B6D4',
  Business: '#84CC16',
  Other: '#94A3B8'
};

const EXPENSE_CATEGORIES = ['Food', 'Travel', 'Shopping', 'Bills', 'Others'];
const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Other'];

/** Clamp a number */
function clamp(val, min, max) { return Math.min(Math.max(val, min), max); }

/** Capitalize first letter */
function capitalize(str) { return str.charAt(0).toUpperCase() + str.slice(1); }

/** Get relative time */
function relativeTime(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  const diff = Math.floor((now - date) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  if (diff < 30) return `${Math.floor(diff / 7)} week${Math.floor(diff / 7) > 1 ? 's' : ''} ago`;
  return formatDate(dateStr);
}
