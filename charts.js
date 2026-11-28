// ============================================================
// CHARTS.JS — Chart.js wrappers
// ============================================================

let chartInstances = {};

function destroyChart(key) {
  if (chartInstances[key]) {
    chartInstances[key].destroy();
    delete chartInstances[key];
  }
}

function destroyAllCharts() {
  Object.keys(chartInstances).forEach(destroyChart);
}

/** Doughnut chart — category breakdown */
function renderCategoryChart() {
  const canvas = document.getElementById('category-chart');
  if (!canvas) return;
  destroyChart('category');

  const totals = getCategoryTotals();
  const labels = EXPENSE_CATEGORIES.filter(c => totals[c] > 0);
  const data = labels.map(c => totals[c]);
  const colors = labels.map(c => CATEGORY_COLORS[c]);

  if (data.length === 0) {
    renderEmptyChart(canvas, 'No expense data for this month');
    return;
  }

  chartInstances['category'] = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: colors.map(c => c + '88'),
        borderWidth: 2,
        hoverOffset: 12
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#94A3B8',
            padding: 16,
            font: { size: 13, family: 'Inter' },
            usePointStyle: true,
            pointStyleWidth: 10
          }
        },
        tooltip: {
          backgroundColor: '#1E2235',
          titleColor: '#F1F5F9',
          bodyColor: '#94A3B8',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label(ctx) {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = ((ctx.raw / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${formatCurrency(ctx.raw)} (${pct}%)`;
            }
          }
        }
      },
      animation: { animateScale: true, duration: 800 }
    }
  });
}

/** Bar chart — monthly income vs expenses */
function renderMonthlyChart() {
  const canvas = document.getElementById('monthly-chart');
  if (!canvas) return;
  destroyChart('monthly');

  const data = getMonthlyData(6);
  const labels = data.map(d => d.label);
  const incomeData = data.map(d => d.income);
  const expenseData = data.map(d => d.expense);

  chartInstances['monthly'] = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomeData,
          backgroundColor: 'rgba(16, 185, 129, 0.7)',
          borderColor: '#10B981',
          borderWidth: 2,
          borderRadius: 8,
          borderSkipped: false
        },
        {
          label: 'Expenses',
          data: expenseData,
          backgroundColor: 'rgba(244, 63, 94, 0.7)',
          borderColor: '#F43F5E',
          borderWidth: 2,
          borderRadius: 8,
          borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#94A3B8',
            font: { size: 13, family: 'Inter' },
            usePointStyle: true,
            pointStyleWidth: 10
          }
        },
        tooltip: {
          backgroundColor: '#1E2235',
          titleColor: '#F1F5F9',
          bodyColor: '#94A3B8',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label(ctx) { return ` ${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`; }
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#94A3B8', font: { family: 'Inter' } }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: {
            color: '#94A3B8',
            font: { family: 'Inter' },
            callback(v) { return '₹' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v); }
          }
        }
      },
      animation: { duration: 800 }
    }
  });
}

/** Line chart — cumulative spending trend */
function renderTrendChart() {
  const canvas = document.getElementById('trend-chart');
  if (!canvas) return;
  destroyChart('trend');

  const daily = getDailySpending();
  const labels = daily.map(d => d.day);
  const cumulative = daily.map(d => d.cumulative);

  chartInstances['trend'] = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Cumulative Spending',
        data: cumulative,
        borderColor: '#6C63FF',
        backgroundColor: 'rgba(108, 99, 255, 0.12)',
        borderWidth: 2.5,
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        pointBackgroundColor: '#6C63FF',
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#94A3B8',
            font: { size: 13, family: 'Inter' },
            usePointStyle: true
          }
        },
        tooltip: {
          backgroundColor: '#1E2235',
          titleColor: '#F1F5F9',
          bodyColor: '#94A3B8',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label(ctx) { return ` Total spent: ${formatCurrency(ctx.raw)}`; }
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#94A3B8', font: { family: 'Inter' }, maxTicksLimit: 10 }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: {
            color: '#94A3B8',
            font: { family: 'Inter' },
            callback(v) { return '₹' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v); }
          }
        }
      },
      animation: { duration: 800 }
    }
  });
}

/** Mini doughnut for dashboard widget */
function renderMiniCategoryChart() {
  const canvas = document.getElementById('mini-category-chart');
  if (!canvas) return;
  destroyChart('mini-category');

  const totals = getCategoryTotals();
  const labels = EXPENSE_CATEGORIES.filter(c => totals[c] > 0);
  const data = labels.map(c => totals[c]);
  const colors = labels.map(c => CATEGORY_COLORS[c]);

  if (data.length === 0) return;

  chartInstances['mini-category'] = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: 'transparent',
        borderWidth: 0,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      animation: { duration: 600 }
    }
  });
}

function renderEmptyChart(canvas, msg) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.offsetWidth * dpr;
  canvas.height = canvas.offsetHeight * dpr;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '14px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(msg, canvas.offsetWidth / 2, canvas.offsetHeight / 2);
}

/** Render all analytics charts */
function renderAllCharts() {
  renderCategoryChart();
  renderMonthlyChart();
  renderTrendChart();
}
