// ============================================================
// EXPORT.JS — CSV and PDF Export
// ============================================================

/** Export transactions to CSV */
function exportToCSV() {
  const txns = getUserTransactions().sort((a, b) => b.date.localeCompare(a.date));
  if (txns.length === 0) {
    showToast('No transactions to export!', 'warning');
    return;
  }

  const headers = ['Date', 'Type', 'Description', 'Category', 'Amount (₹)', 'Note', 'AI Categorized', 'AI Confidence'];
  const rows = txns.map(t => [
    t.date,
    capitalize(t.type),
    `"${t.description.replace(/"/g, '""')}"`,
    t.category,
    t.amount.toFixed(2),
    `"${(t.note || '').replace(/"/g, '""')}"`,
    t.aiCategory ? 'Yes' : 'No',
    t.aiConfidence ? (t.aiConfidence * 100).toFixed(0) + '%' : 'N/A'
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `expense-tracker-${today()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast('✅ CSV exported successfully!', 'success');
}

/** Export monthly report as PDF using jsPDF */
function exportToPDF() {
  const { jsPDF } = window.jspdf;
  if (!jsPDF) {
    showToast('PDF library not loaded. Please refresh and try again.', 'error');
    return;
  }

  const user = getCurrentUser();
  if (!user) return;

  const txns = getUserTransactions();
  const ym = currentYearMonth();
  const monthName = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const monthTxns = txns.filter(t => getYearMonth(t.date) === ym);
  const income = monthTxns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = monthTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savings = income - expenses;
  const savingsRate = income > 0 ? ((savings / income) * 100).toFixed(1) : 0;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Background
  doc.setFillColor(13, 15, 26);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Header gradient-like strip
  doc.setFillColor(108, 99, 255);
  doc.rect(0, 0, pageW, 40, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('AI Expense Tracker', 15, 18);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'normal');
  doc.text(`Monthly Report — ${monthName}`, 15, 28);
  doc.setFontSize(10);
  doc.text(`Generated for: ${user.name} | ${today()}`, 15, 36);

  let y = 55;

  // Summary cards
  const cards = [
    { label: 'Total Income', value: formatCurrency(income), color: [16, 185, 129] },
    { label: 'Total Expenses', value: formatCurrency(expenses), color: [244, 63, 94] },
    { label: 'Net Savings', value: formatCurrency(savings), color: savings >= 0 ? [16, 185, 129] : [244, 63, 94] },
    { label: 'Savings Rate', value: savingsRate + '%', color: [108, 99, 255] }
  ];

  const cardW = (pageW - 30) / 4;
  cards.forEach((card, i) => {
    const x = 10 + i * (cardW + 3.33);
    doc.setFillColor(30, 34, 53);
    doc.roundedRect(x, y, cardW, 28, 3, 3, 'F');
    doc.setFillColor(...card.color);
    doc.rect(x, y, 3, 28, 'F');
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(card.label, x + 6, y + 9);
    doc.setTextColor(...card.color);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(card.value, x + 6, y + 20);
  });

  y += 38;

  // Category breakdown
  const catTotals = getCategoryTotals();
  const activeCats = EXPENSE_CATEGORIES.filter(c => catTotals[c] > 0);

  if (activeCats.length > 0) {
    doc.setTextColor(241, 245, 249);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('Category Breakdown', 15, y);
    y += 8;

    activeCats.forEach(cat => {
      const amt = catTotals[cat];
      const pct = expenses > 0 ? ((amt / expenses) * 100).toFixed(1) : 0;
      const barW = expenses > 0 ? ((amt / expenses) * (pageW - 80)) : 0;

      doc.setTextColor(148, 163, 184);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`${cat}`, 15, y + 5);
      doc.text(formatCurrency(amt), pageW - 15, y + 5, { align: 'right' });
      doc.text(`${pct}%`, pageW - 45, y + 5, { align: 'right' });

      // Bar background
      doc.setFillColor(30, 34, 53);
      doc.roundedRect(55, y, pageW - 100, 6, 2, 2, 'F');

      // Bar fill
      const color = CATEGORY_COLORS[cat];
      const rgb = hexToRgb(color);
      if (rgb && barW > 0) {
        doc.setFillColor(rgb.r, rgb.g, rgb.b);
        doc.roundedRect(55, y, Math.max(barW, 4), 6, 2, 2, 'F');
      }
      y += 12;
    });
    y += 6;
  }

  // Recent transactions table
  if (monthTxns.length > 0) {
    doc.setTextColor(241, 245, 249);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('Transactions This Month', 15, y);
    y += 8;

    // Table header
    doc.setFillColor(108, 99, 255, 0.3);
    doc.setFillColor(40, 44, 70);
    doc.rect(10, y, pageW - 20, 8, 'F');
    doc.setTextColor(148, 163, 184);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('Date', 14, y + 5.5);
    doc.text('Description', 36, y + 5.5);
    doc.text('Category', 110, y + 5.5);
    doc.text('Type', 145, y + 5.5);
    doc.text('Amount', 170, y + 5.5, { align: 'right' });
    y += 10;

    const sorted = monthTxns.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 25);
    sorted.forEach((t, i) => {
      if (y > pageH - 20) {
        doc.addPage();
        doc.setFillColor(13, 15, 26);
        doc.rect(0, 0, pageW, pageH, 'F');
        y = 20;
      }
      if (i % 2 === 0) {
        doc.setFillColor(22, 25, 41);
        doc.rect(10, y - 2, pageW - 20, 8, 'F');
      }
      const isIncome = t.type === 'income';
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(formatDate(t.date), 14, y + 4);
      doc.text(t.description.substring(0, 35), 36, y + 4);
      doc.text(t.category, 110, y + 4);
      isIncome ? doc.setTextColor(16, 185, 129) : doc.setTextColor(244, 63, 94);
      doc.text(capitalize(t.type), 145, y + 4);
      doc.text((isIncome ? '+' : '-') + formatCurrency(t.amount), 170, y + 4, { align: 'right' });
      doc.setTextColor(148, 163, 184);
      y += 8;
    });

    if (monthTxns.length > 25) {
      doc.setTextColor(108, 99, 255);
      doc.setFontSize(8);
      doc.text(`... and ${monthTxns.length - 25} more transactions. Export CSV for full list.`, 14, y + 5);
    }
  }

  // Footer
  doc.setTextColor(60, 65, 90);
  doc.setFontSize(8);
  doc.text('Generated by AI Expense Tracker', pageW / 2, pageH - 8, { align: 'center' });

  doc.save(`expense-report-${ym}.pdf`);
  showToast('📄 PDF report downloaded!', 'success');
}

/** Helper: hex color to rgb */
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}
