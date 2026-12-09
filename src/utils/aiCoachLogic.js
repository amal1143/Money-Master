const DEFAULT_CURRENCY_SYMBOLS = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'C$',
  AUD: 'A$',
  JPY: '¥',
  CHF: 'CHF ',
  AED: 'AED ',
}

const NEEDS = [
  'food',
  'groceries',
  'transport',
  'rent',
  'housing',
  'bills',
  'bills & emi',
  'utilities',
  'medical',
  'health',
  'education',
]

const WANTS = [
  'shopping',
  'dining out',
  'entertainment',
  'travel',
  'restaurant',
  'movies',
  'subscriptions',
]

const isVaultTransfer = (tx) =>
  Boolean(
    tx?.goalAllocated ||
      tx?.category === 'Emergency Fund' ||
      tx?.category === 'Gold / Savings'
  )

const round = (value) => Math.round((Number(value) || 0) * 100) / 100

const getNumber = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

const formatMoney = (amount, symbol = '₹') => {
  const val = getNumber(amount)
  const sign = val < 0 ? '-' : ''
  return `${sign}${symbol}${Math.abs(round(val)).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`
}

const normalizeCategoryTotals = (totals) => {
  if (Array.isArray(totals)) {
    return totals.map((item) => ({
      category: item.category || item.name || 'Other',
      amount: getNumber(item.amount ?? item.total ?? item.value),
    }))
  }

  if (totals && typeof totals === 'object') {
    return Object.entries(totals).map(([category, amount]) => ({
      category,
      amount: getNumber(
        typeof amount === 'object' ? amount.amount ?? amount.total : amount
      ),
    }))
  }

  return []
}

const normalizeFinanceData = (data = {}) => {
  const currency = data.currency || 'INR'

  const rawTransactions = Array.isArray(data.transactions)
    ? data.transactions
    : []

  const computedExpensesFromTx = rawTransactions
    .filter((t) => t.type === 'expense' && !isVaultTransfer(t))
    .reduce((sum, t) => sum + getNumber(t.amount), 0)

  const computedIncomeFromTx = rawTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + getNumber(t.amount), 0)

  return {
    currencySymbol:
      data.currencySymbol ||
      DEFAULT_CURRENCY_SYMBOLS[currency] ||
      '₹',
    dailyBudget: getNumber(data.dailyBudget),
    spentToday: getNumber(data.spentToday),
    monthlyIncome: getNumber(data.monthlyIncome) || computedIncomeFromTx,
    monthlyExpenses:
      data.monthlyExpenses !== undefined
        ? getNumber(data.monthlyExpenses)
        : computedExpensesFromTx,
    categoryTotals: normalizeCategoryTotals(data.categoryTotals),
    upcomingBills: Array.isArray(data.upcomingBills)
      ? data.upcomingBills
      : Array.isArray(data.bills)
      ? data.bills.filter((b) => !b.paid)
      : [],
    savingsGoals: Array.isArray(data.savingsGoals) ? data.savingsGoals : [],
    loans: Array.isArray(data.loans) ? data.loans : [],
    transactions: rawTransactions,
  }
}

const getHighestCategory = (categories) => {
  if (!categories.length) return null
  return [...categories].sort((a, b) => b.amount - a.amount)[0]
}

const getEmptyDataMessage = () => {
  return `👋 Let's get your financial journey started!

I don't have enough financial records to prepare a personalized report yet.

Here's what you can do:

1. Log your first income.
2. Add your daily expenses.
3. Set your daily spending budget.
4. Create a savings goal.
5. Add upcoming bills.

💡 Smart money tips:
• Track every expense, even small purchases.
• Save a portion of your income first.
• Review your spending every week.

Once you add your data, I'll provide personalized financial insights!`
}

const safeToSpend = (data) => {
  const { dailyBudget, spentToday, currencySymbol } = data

  if (dailyBudget <= 0) {
    return `You haven't set a daily budget yet.

Set a daily spending limit first. This will help me calculate exactly how much you can safely spend today.`
  }

  const remaining = dailyBudget - spentToday
  const percentage = (spentToday / dailyBudget) * 100

  if (remaining < 0) {
    return `⚠️ You are over your daily budget!

Daily budget: ${formatMoney(dailyBudget, currencySymbol)}
Spent today: ${formatMoney(spentToday, currencySymbol)}
Over budget: ${formatMoney(remaining, currencySymbol)}

You've used ${round(percentage)}% of your daily budget.

My advice: Avoid unnecessary purchases for the rest of today and review your recent expenses.`
  }

  if (remaining === 0) {
    return `You've reached your daily spending limit.

Daily budget: ${formatMoney(dailyBudget, currencySymbol)}
Spent today: ${formatMoney(spentToday, currencySymbol)}

Your remaining allowance is ${formatMoney(0, currencySymbol)}.

Try to avoid additional non-essential purchases today.`
  }

  return `✅ You're within your daily budget!

Daily budget: ${formatMoney(dailyBudget, currencySymbol)}
Spent today: ${formatMoney(spentToday, currencySymbol)}
Left to spend: ${formatMoney(remaining, currencySymbol)}

You've used ${round(percentage)}% of your budget.

You can spend up to ${formatMoney(remaining, currencySymbol)} more today and remain within your limit.`
}

const getOverallStatus = (data) => {
  const {
    monthlyIncome,
    monthlyExpenses,
    categoryTotals,
    currencySymbol,
  } = data

  if (monthlyIncome <= 0 && monthlyExpenses <= 0) {
    return getEmptyDataMessage()
  }

  const saved = monthlyIncome - monthlyExpenses
  const savingsRate = monthlyIncome > 0 ? (saved / monthlyIncome) * 100 : 0
  const highest = getHighestCategory(categoryTotals)

  const advice =
    savingsRate >= 20
      ? 'Excellent! You are meeting or exceeding the 20% savings target. Keep maintaining this habit.'
      : savingsRate > 0
      ? 'You are saving money, but your savings rate is below 20%. Try reducing non-essential spending.'
      : savingsRate === 0
      ? 'Your income is currently equal to your expenses. Try creating some room for savings.'
      : 'Your expenses exceed your income. Prioritize essential spending and review unnecessary purchases.'

  return `📊 Here's your financial health report!

Monthly income: ${formatMoney(monthlyIncome, currencySymbol)}
Monthly expenses: ${formatMoney(monthlyExpenses, currencySymbol)}
Net savings: ${formatMoney(saved, currencySymbol)}
Savings rate: ${round(savingsRate)}%

${
  highest
    ? `Your highest spending category is ${highest.category} (${formatMoney(
        highest.amount,
        currencySymbol
      )}).`
    : 'No category-wise spending data is available yet.'
}

💡 My advice: ${advice}`
}

const planMyMonth = (data) => {
  const {
    monthlyIncome,
    monthlyExpenses,
    categoryTotals,
    currencySymbol,
  } = data

  if (monthlyIncome <= 0) {
    return `I need your monthly income to create a financial plan.

Please add your salary or monthly income in your Finance Planner first.`
  }

  const needsBudget = monthlyIncome * 0.5
  const wantsBudget = monthlyIncome * 0.3
  const savingsBudget = monthlyIncome * 0.2

  let needsSpent = 0
  let wantsSpent = 0
  let uncategorized = 0

  categoryTotals.forEach((item) => {
    const category = String(item.category || '').toLowerCase()
    if (NEEDS.some((word) => category.includes(word))) {
      needsSpent += item.amount
    } else if (WANTS.some((word) => category.includes(word))) {
      wantsSpent += item.amount
    } else {
      uncategorized += item.amount
    }
  })

  const actualSaved = monthlyIncome - monthlyExpenses

  return `📅 Your monthly 50/30/20 financial plan:

1️⃣ NEEDS – 50%
Target: ${formatMoney(needsBudget, currencySymbol)}
Actual categorized spending: ${formatMoney(needsSpent, currencySymbol)}

2️⃣ WANTS – 30%
Target: ${formatMoney(wantsBudget, currencySymbol)}
Actual categorized spending: ${formatMoney(wantsSpent, currencySymbol)}

3️⃣ SAVINGS – 20%
Target: ${formatMoney(savingsBudget, currencySymbol)}
Actual net savings: ${formatMoney(actualSaved, currencySymbol)}

Total monthly expenses: ${formatMoney(monthlyExpenses, currencySymbol)}

${
  uncategorized > 0
    ? `Unclassified category spending: ${formatMoney(
        uncategorized,
        currencySymbol
      )}. Review these categories for a more accurate plan.`
    : ''
}

💡 Recommendation:
${
  actualSaved >= savingsBudget
    ? 'Great! Your current net savings meet the 20% target.'
    : `Try to increase your monthly savings by ${formatMoney(
        savingsBudget - actualSaved,
        currencySymbol
      )} to reach the 20% target.`
}`
}

const analyzeSpending = (data) => {
  const { categoryTotals, monthlyExpenses, currencySymbol } = data

  if (!categoryTotals.length || monthlyExpenses <= 0) {
    return `I don't have enough category-wise expense data yet.

Start logging your expenses under categories such as Food, Transport, Shopping, Entertainment and Bills.

Then I can identify where your money is going.`
  }

  const categories = [...categoryTotals].sort((a, b) => b.amount - a.amount)
  const flagged = categories.filter(
    (item) => (item.amount / monthlyExpenses) * 100 > 30
  )

  const report = categories.map(
    (item) =>
      `${item.category}: ${formatMoney(item.amount, currencySymbol)} (${round(
        (item.amount / monthlyExpenses) * 100
      )}%)`
  )

  if (!flagged.length) {
    return `📊 Your spending breakdown:

${report.join('\n')}

✅ No category currently exceeds 30% of your total monthly expenses.

Keep monitoring your spending to maintain a healthy balance.`
  }

  return `⚠️ Spending categories that need attention:

${report.join('\n')}

Categories exceeding 30% of your expenses:

${flagged
  .map(
    (item) =>
      `• ${item.category}: ${round(
        (item.amount / monthlyExpenses) * 100
      )}% of total expenses`
  )
  .join('\n')}

💡 Consider reviewing these categories and reducing unnecessary spending.`
}

const checkSavingsGoals = (data) => {
  const { savingsGoals, monthlyIncome, monthlyExpenses, currencySymbol } = data

  const activeGoals = savingsGoals.filter(
    (goal) => goal.active !== false && goal.status !== 'completed'
  )

  if (!activeGoals.length) {
    return `🎯 You haven't created any active savings goals yet.

Create a goal such as:
• Emergency Fund
• New Bike
• Vacation
• New Laptop

Set a target amount and monthly contribution to start tracking your progress.`
  }

  const monthlySavings = monthlyIncome - monthlyExpenses

  return `🎯 Your savings goal report:

${activeGoals
  .map((goal, index) => {
    const target = getNumber(goal.targetAmount ?? goal.target)
    const saved = getNumber(goal.savedAmount ?? goal.saved)
    const contribution = getNumber(
      goal.monthlyContribution ?? goal.monthlyAmount ?? goal.monthly
    )

    const remaining = Math.max(0, target - saved)
    const progress = target > 0 ? Math.min(100, (saved / target) * 100) : 0

    const months =
      remaining <= 0
        ? 0
        : contribution > 0
        ? Math.ceil(remaining / contribution)
        : monthlySavings > 0
        ? Math.ceil(remaining / monthlySavings)
        : null

    return `${index + 1}. ${goal.name || goal.title || 'Savings Goal'}

Target: ${formatMoney(target, currencySymbol)}
Already saved: ${formatMoney(saved, currencySymbol)}
Still needed: ${formatMoney(remaining, currencySymbol)}
Progress: ${round(progress)}%
Estimated completion: ${
      remaining <= 0
        ? 'Goal completed!'
        : months !== null
        ? `${months} months`
        : 'Not predictable yet – increase monthly savings'
    }`
  })
  .join('\n\n')}

💡 Keep contributing consistently. Small monthly contributions can make a big difference.`
}

const analyzeBillsAndLoans = (data) => {
  const { upcomingBills, loans, currencySymbol } = data
  const activeLoans = (loans || []).filter((l) => l.active !== false)

  const parts = []

  if (activeLoans.length > 0) {
    const totalDebt = activeLoans.reduce(
      (sum, l) => sum + getNumber(l.remainingBalance),
      0
    )
    const totalEmi = activeLoans.reduce(
      (sum, l) => sum + getNumber(l.emiAmount ?? l.monthlyEmi),
      0
    )
    parts.push(
      `🏦 Active Loans: ${formatMoney(totalDebt, currencySymbol)} remaining | Monthly EMI: ${formatMoney(totalEmi, currencySymbol)}`
    )
  }

  if (!upcomingBills.length) {
    parts.push(
      `You don't have any unpaid bills recorded for this period.`
    )
    return parts.join('\n\n')
  }

  const total = upcomingBills.reduce(
    (sum, bill) => sum + getNumber(bill.amount),
    0
  )

  parts.push(
    `🧾 Your upcoming bills:

${upcomingBills
  .map((bill) => {
    const dueDate = bill.dueDate
      ? new Date(`${bill.dueDate}T12:00:00`).toLocaleDateString('en-IN')
      : 'Date not set'
    return `• ${bill.name || bill.title || 'Bill'} – ${formatMoney(
      bill.amount,
      currencySymbol
    )} | Due: ${dueDate}`
  })
  .join('\n')}

Total upcoming bills: ${formatMoney(total, currencySymbol)}`
  )

  return parts.join('\n\n')
}

export const generateCoachResponse = (userMessage, financialState = {}) => {
  const data = normalizeFinanceData(financialState)
  const message = String(userMessage || '').toLowerCase().trim()

  if (!message) {
    return 'Please enter a question about your finances.'
  }

  if (
    message.includes('safe to spend') ||
    message.includes('left to spend') ||
    message.includes('remaining budget') ||
    message.includes('daily budget') ||
    message.includes('today budget')
  ) {
    return safeToSpend(data)
  }

  if (
    message.includes('how am i doing') ||
    message.includes('financial status') ||
    message.includes('overall status') ||
    message.includes('my balance') ||
    message.includes('financial health')
  ) {
    return getOverallStatus(data)
  }

  if (
    message.includes('plan my month') ||
    message.includes('monthly plan') ||
    message.includes('50/30/20') ||
    message.includes('503020')
  ) {
    return planMyMonth(data)
  }

  if (
    message.includes('overspending') ||
    message.includes('spending breakdown') ||
    message.includes('where am i spending') ||
    message.includes('spending categories')
  ) {
    return analyzeSpending(data)
  }

  if (
    message.includes('savings goal') ||
    message.includes('my goals') ||
    message.includes('goal check') ||
    message.includes('goal progress') ||
    message.includes('emergency')
  ) {
    return checkSavingsGoals(data)
  }

  if (
    message.includes('upcoming bills') ||
    message.includes('bill tracker') ||
    message.includes('bill due') ||
    message.includes('payment due') ||
    message.includes('loan') ||
    message.includes('emi')
  ) {
    return analyzeBillsAndLoans(data)
  }

  const words = message.split(/[^a-z]+/).filter(Boolean)

  if (words.includes('food') || words.includes('groceries')) {
    return analyzeSpending(data)
  }
  if (words.includes('bill') || words.includes('emi') || words.includes('loan')) {
    return analyzeBillsAndLoans(data)
  }
  if (words.includes('save') || words.includes('saving') || words.includes('goal')) {
    return checkSavingsGoals(data)
  }
  if (
    words.includes('spend') ||
    words.includes('expense') ||
    words.includes('shopping') ||
    words.includes('transport')
  ) {
    return analyzeSpending(data)
  }
  if (words.includes('budget')) {
    return safeToSpend(data)
  }
  if (words.includes('income') || words.includes('salary') || words.includes('month')) {
    return planMyMonth(data)
  }

  return `I'm your Offline Money Coach! 🌱

I can help you understand your finances using your saved local data.

Try asking me:

• How am I doing?
• Safe to spend today?
• Plan my month
• Where am I overspending?
• Savings goal check
• Show my upcoming bills

You can also ask questions using keywords like food, bills, loan, savings, budget and expenses.`
}

export const getWelcomeSummary = (financialState = {}) => {
  const data = normalizeFinanceData(financialState)
  const balance = data.monthlyIncome - data.monthlyExpenses

  if (
    data.monthlyIncome === 0 &&
    data.monthlyExpenses === 0 &&
    data.transactions.length === 0
  ) {
    return `Welcome! 🌱

I'm your personal Offline Money Coach.

You haven't logged any financial activity yet. Add your first transaction and I'll start analyzing your money habits.`
  }

  return `Welcome back! 🌱

Here's your current financial snapshot:

Monthly income: ${formatMoney(data.monthlyIncome, data.currencySymbol)}
Monthly expenses: ${formatMoney(data.monthlyExpenses, data.currencySymbol)}
Net balance: ${formatMoney(balance, data.currencySymbol)}

${
  data.dailyBudget > 0
    ? `Today's remaining budget: ${formatMoney(
        data.dailyBudget - data.spentToday,
        data.currencySymbol
      )}`
    : 'You have not set a daily budget yet.'
}

What would you like to know about your money today?`
}
