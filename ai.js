// ============================================================
// AI.JS — AI Features (Categorization, Analysis, Suggestions, Summary)
// ============================================================

/** Keyword maps for AI categorization */
const AI_KEYWORDS = {
  Food: [
    'pizza', 'burger', 'food', 'restaurant', 'cafe', 'coffee', 'lunch', 'dinner',
    'breakfast', 'snack', 'meal', 'eat', 'drink', 'juice', 'tea', 'chai', 'biryani',
    'swiggy', 'zomato', 'dominos', 'mcdonalds', 'kfc', 'subway', 'grocery', 'bakery',
    'sushi', 'pasta', 'noodles', 'rice', 'bread', 'milk', 'vegetables', 'fruits',
    'chicken', 'mutton', 'fish', 'cake', 'dessert', 'ice cream', 'paneer', 'dal',
    'thali', 'tiffin', 'dhaba', 'canteen', 'mess', 'hotel food', 'maggi', 'biscuit',
    'chips', 'chocolate', 'candy', 'soup', 'salad', 'sandwich', 'dosa', 'idli',
    'paratha', 'roti', 'puri', 'chaat', 'samosa', 'vada', 'poha', 'upma', 'halwa'
  ],
  Travel: [
    'uber', 'ola', 'taxi', 'cab', 'auto', 'rickshaw', 'bus', 'train', 'metro',
    'flight', 'airline', 'airport', 'hotel', 'hostel', 'resort', 'petrol', 'fuel',
    'diesel', 'gas station', 'parking', 'toll', 'ticket', 'journey', 'trip', 'travel',
    'railway', 'irctc', 'makemytrip', 'goibibo', 'booking.com', 'airbnb', 'rapido',
    'indigo', 'spicejet', 'vistara', 'air india', 'road trip', 'highway', 'toll tax',
    'rental car', 'bike rental', 'scooter', 'commute', 'transport', 'ferry', 'ship',
    'cruise', 'visa', 'passport', 'luggage', 'airfare', 'redbus', 'abhibus'
  ],
  Shopping: [
    'amazon', 'flipkart', 'myntra', 'meesho', 'ajio', 'nykaa', 'snapdeal', 'mall',
    'shop', 'store', 'clothes', 'fashion', 'shoes', 'shirt', 'pant', 'dress',
    'electronics', 'gadget', 'phone', 'laptop', 'tablet', 'headphone', 'earphone',
    'watch', 'accessories', 'bag', 'purse', 'wallet', 'belt', 'sunglasses', 'jewellery',
    'furniture', 'decor', 'kitchen ware', 'appliance', 'toy', 'game', 'book', 'stationery',
    'pen', 'notebook', 'gift', 'cosmetics', 'perfume', 'skincare', 'makeup', 'haircut',
    'salon', 'spa', 'sports', 'gym equipment', 'medical', 'pharmacy', 'medicine'
  ],
  Bills: [
    'electricity', 'water', 'internet', 'wifi', 'broadband', 'phone bill', 'mobile',
    'recharge', 'postpaid', 'prepaid', 'bill', 'rent', 'emi', 'loan', 'insurance',
    'subscription', 'netflix', 'spotify', 'amazon prime', 'disney', 'hotstar',
    'youtube premium', 'utility', 'gas bill', 'lpg', 'maintenance', 'society',
    'tax', 'property tax', 'income tax', 'gst', 'mutual fund', 'sip', 'investment',
    'credit card', 'emi payment', 'jio', 'airtel', 'bsnl', 'vi', 'reliance', 'tata'
  ]
};

/**
 * AI Categorize: predict expense category from description
 * Returns { category, confidence, matched }
 */
function aiCategorize(description) {
  const text = description.toLowerCase().trim();
  const scores = {};

  for (const [category, keywords] of Object.entries(AI_KEYWORDS)) {
    let score = 0;
    let matched = '';
    for (const kw of keywords) {
      if (text.includes(kw)) {
        score += kw.split(' ').length > 1 ? 2 : 1; // multi-word keywords get higher score
        if (!matched) matched = kw;
      }
    }
    scores[category] = { score, matched };
  }

  const best = Object.entries(scores).reduce((a, b) => (b[1].score > a[1].score ? b : a));
  const totalScore = Object.values(scores).reduce((s, v) => s + v.score, 0);

  if (best[1].score === 0) {
    return { category: 'Others', confidence: 0.5, matched: null };
  }

  const confidence = clamp(best[1].score / (totalScore + 1) + 0.3, 0.55, 0.98);
  return {
    category: best[0],
    confidence: Math.round(confidence * 100) / 100,
    matched: best[1].matched
  };
}

/**
 * AI Spending Analysis
 * Returns spending breakdown, top category, trends
 */
function aiSpendingAnalysis(transactions) {
  const user = getCurrentUser();
  if (!user) return null;

  const ym = currentYearMonth();
  const monthTxns = transactions.filter(t => t.userId === user.id && t.type === 'expense' && getYearMonth(t.date) === ym);
  const totalExpense = monthTxns.reduce((s, t) => s + t.amount, 0);

  if (monthTxns.length === 0) return null;

  // Category breakdown
  const byCategory = {};
  EXPENSE_CATEGORIES.forEach(c => byCategory[c] = 0);
  monthTxns.forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });

  const breakdown = Object.entries(byCategory)
    .map(([cat, amt]) => ({
      category: cat,
      amount: amt,
      percentage: totalExpense > 0 ? Math.round((amt / totalExpense) * 100) : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  const topCategory = breakdown[0];

  // Week-wise spending pattern
  const weekSpending = [0, 0, 0, 0, 0];
  monthTxns.forEach(t => {
    const day = new Date(t.date + 'T00:00:00').getDate();
    const week = Math.min(Math.floor((day - 1) / 7), 4);
    weekSpending[week] += t.amount;
  });

  // Daily average
  const daysInMonth = new Date().getDate();
  const dailyAvg = totalExpense / daysInMonth;

  // Spending velocity (last 7 days vs previous 7 days)
  const now = new Date();
  const last7 = monthTxns.filter(t => {
    const d = new Date(t.date + 'T00:00:00');
    return (now - d) <= 7 * 86400000;
  }).reduce((s, t) => s + t.amount, 0);
  const prev7 = monthTxns.filter(t => {
    const d = new Date(t.date + 'T00:00:00');
    const diff = now - d;
    return diff > 7 * 86400000 && diff <= 14 * 86400000;
  }).reduce((s, t) => s + t.amount, 0);

  const velocityChange = prev7 > 0 ? ((last7 - prev7) / prev7 * 100).toFixed(1) : null;

  return {
    totalExpense,
    breakdown,
    topCategory,
    weekSpending,
    dailyAvg,
    last7,
    prev7,
    velocityChange,
    transactionCount: monthTxns.length
  };
}

/**
 * AI Savings Suggestions based on spending patterns
 */
function aiSavingsSuggestions(transactions) {
  const analysis = aiSpendingAnalysis(transactions);
  if (!analysis) return getDefaultSuggestions();

  const suggestions = [];
  const { breakdown, totalExpense, dailyAvg, velocityChange, last7, prev7 } = analysis;

  breakdown.forEach(({ category, amount, percentage }) => {
    if (percentage > 35 && category === 'Food') {
      suggestions.push({
        icon: '🍳',
        title: 'Cook More at Home',
        desc: `${percentage}% of your expenses go to food. Cooking at home 3x a week could save up to ${formatCurrency(amount * 0.25)}/month.`,
        saving: amount * 0.25,
        priority: 'high'
      });
    }
    if (percentage > 20 && category === 'Shopping') {
      suggestions.push({
        icon: '🛒',
        title: 'Use a Shopping List',
        desc: `Shopping accounts for ${percentage}% of expenses. Planning purchases in advance reduces impulse buys by ~30%.`,
        saving: amount * 0.3,
        priority: 'high'
      });
    }
    if (percentage > 15 && category === 'Travel') {
      suggestions.push({
        icon: '🚇',
        title: 'Switch to Public Transport',
        desc: `Travel is ${percentage}% of your spending. Using metro/bus 3 days a week could save ${formatCurrency(amount * 0.2)}/month.`,
        saving: amount * 0.2,
        priority: 'medium'
      });
    }
    if (percentage > 25 && category === 'Bills') {
      suggestions.push({
        icon: '📡',
        title: 'Review Subscriptions',
        desc: `Bills are ${percentage}% of your budget. Auditing subscriptions you rarely use could free up ${formatCurrency(amount * 0.15)}.`,
        saving: amount * 0.15,
        priority: 'medium'
      });
    }
  });

  if (velocityChange !== null && parseFloat(velocityChange) > 20) {
    suggestions.push({
      icon: '📈',
      title: 'Spending Spike Detected',
      desc: `Your spending increased by ${velocityChange}% this week compared to last week. Consider reviewing recent purchases.`,
      saving: null,
      priority: 'high'
    });
  }

  if (dailyAvg > 0) {
    suggestions.push({
      icon: '🎯',
      title: 'Set a Daily Budget',
      desc: `Your daily spending average is ${formatCurrency(dailyAvg)}. Setting a daily limit of ${formatCurrency(dailyAvg * 0.85)} could save ${formatCurrency(dailyAvg * 0.15 * 30)}/month.`,
      saving: dailyAvg * 0.15 * 30,
      priority: 'low'
    });
  }

  suggestions.push({
    icon: '💰',
    title: 'Pay Yourself First',
    desc: 'Transfer 20% of your income to savings on the day you receive it — before spending on anything else.',
    saving: null,
    priority: 'low'
  });

  suggestions.push({
    icon: '⚡',
    title: 'Use UPI Cashback Offers',
    desc: 'Pay bills and shop using UPI apps during offer periods to earn 1-5% cashback automatically.',
    saving: null,
    priority: 'low'
  });

  return suggestions.slice(0, 6);
}

function getDefaultSuggestions() {
  return [
    { icon: '🍳', title: 'Track Every Expense', desc: 'Start logging all expenses — even small ones. Awareness is the first step to saving.', priority: 'high', saving: null },
    { icon: '📊', title: 'Follow the 50-30-20 Rule', desc: 'Allocate 50% to needs, 30% to wants, and 20% to savings for financial balance.', priority: 'medium', saving: null },
    { icon: '💰', title: 'Build an Emergency Fund', desc: 'Aim to save 3-6 months of expenses as an emergency fund before other goals.', priority: 'high', saving: null },
    { icon: '🛒', title: 'Plan Purchases Ahead', desc: 'Wait 24 hours before any non-essential purchase to avoid impulse buying.', priority: 'medium', saving: null },
  ];
}

/**
 * AI Monthly Summary — generates narrative text
 */
function aiMonthlySummary(transactions) {
  const user = getCurrentUser();
  if (!user) return null;

  const ym = currentYearMonth();
  const monthName = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const monthTxns = transactions.filter(t => t.userId === user.id && getYearMonth(t.date) === ym);
  const income = monthTxns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = monthTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savings = income - expenses;
  const savingsRate = income > 0 ? ((savings / income) * 100).toFixed(1) : 0;

  if (monthTxns.length === 0) {
    return {
      headline: `No transactions recorded yet for ${monthName}.`,
      paragraphs: ['Start adding your income and expenses to get your personalized AI summary!'],
      stats: { income, expenses, savings, savingsRate },
      grade: null
    };
  }

  // Category breakdown
  const byCategory = {};
  EXPENSE_CATEGORIES.forEach(c => byCategory[c] = 0);
  monthTxns.filter(t => t.type === 'expense').forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });
  const topCategories = Object.entries(byCategory)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  // Grade
  let grade, gradeDesc;
  const sr = parseFloat(savingsRate);
  if (sr >= 30) { grade = 'A+'; gradeDesc = 'Exceptional savings! You\'re a financial champion.'; }
  else if (sr >= 20) { grade = 'A'; gradeDesc = 'Great job! You\'re saving a healthy portion of your income.'; }
  else if (sr >= 10) { grade = 'B'; gradeDesc = 'Decent savings. A bit more discipline can push you to the next level.'; }
  else if (sr >= 0) { grade = 'C'; gradeDesc = 'Tight month. Look for ways to cut discretionary spending.'; }
  else { grade = 'D'; gradeDesc = 'Expenses exceeded income. Urgent review needed.'; }

  const headline = savings >= 0
    ? `Great month! You saved ${formatCurrency(savings)} (${savingsRate}% savings rate) in ${monthName}.`
    : `Deficit month: You overspent by ${formatCurrency(Math.abs(savings))} in ${monthName}.`;

  const paragraphs = [];

  if (income > 0) {
    paragraphs.push(`💼 You earned ${formatCurrency(income)} this month across ${monthTxns.filter(t => t.type === 'income').length} income transaction(s).`);
  }

  if (expenses > 0) {
    paragraphs.push(`💸 Your total spending was ${formatCurrency(expenses)} across ${monthTxns.filter(t => t.type === 'expense').length} expense(s).`);
  }

  if (topCategories.length > 0) {
    const topStr = topCategories.map(([c, a]) => `${CATEGORY_ICONS[c]} ${c} (${formatCurrency(a)})`).join(', ');
    paragraphs.push(`📊 Top spending categories: ${topStr}.`);
  }

  if (savings >= 0) {
    paragraphs.push(`✅ You saved ${formatCurrency(savings)}, which is ${savingsRate}% of your income. ${sr >= 20 ? 'Excellent discipline!' : 'Keep building this habit!'}`);
  } else {
    paragraphs.push(`⚠️ You spent ${formatCurrency(Math.abs(savings))} more than you earned. Consider reviewing your ${topCategories[0]?.[0] || 'discretionary'} spending.`);
  }

  paragraphs.push(`🤖 AI Grade: ${grade} — ${gradeDesc}`);

  return {
    headline,
    paragraphs,
    stats: { income, expenses, savings, savingsRate },
    grade,
    gradeDesc,
    topCategories
  };
}

/** AI Tips carousel */
const AI_TIPS = [
  { icon: '💡', text: 'Users who track daily expenses save 23% more on average.' },
  { icon: '🎯', text: 'Setting category budgets helps reduce overspending by 35%.' },
  { icon: '📱', text: 'Logging expenses within 1 hour of spending improves accuracy by 90%.' },
  { icon: '📊', text: 'Reviewing your monthly report helps identify patterns you miss daily.' },
  { icon: '💰', text: 'The 24-hour rule: Wait 24h before buying anything over ₹500.' },
  { icon: '🔔', text: 'Budget alerts save the average user ₹3,200/month from overspending.' },
];

let tipIndex = 0;
function getNextAITip() {
  const tip = AI_TIPS[tipIndex % AI_TIPS.length];
  tipIndex++;
  return tip;
}
