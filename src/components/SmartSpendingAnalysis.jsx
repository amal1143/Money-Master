import { useMemo } from 'react'
import {
  AlertTriangle,
  TrendingUp,
  Wallet,
  Lightbulb,
  CheckCircle2,
  ShieldAlert,
  Target,
} from 'lucide-react'
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js'
import { Doughnut } from 'react-chartjs-2'

ChartJS.register(ArcElement, Tooltip, Legend)

const isVaultTransfer = (tx) =>
  Boolean(
    tx?.goalAllocated ||
      tx?.category === 'Emergency Fund' ||
      tx?.category === 'Gold / Savings'
  )

const formatMoney = (amount, currency = 'INR') => {
  const num = Number(amount) || 0
  const sign = num < 0 ? '-' : ''
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Math.abs(num))
  return `${sign}${formatted}`
}

const getCurrentMonth = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}`
}

const formatMonth = (month) => {
  if (!/^\d{4}-\d{2}$/.test(month)) return month
  const [year, monthNumber] = month.split('-')
  return new Date(Number(year), Number(monthNumber) - 1, 1).toLocaleDateString(
    'en-IN',
    {
      month: 'long',
      year: 'numeric',
    }
  )
}

const getBudgetValue = (value) => {
  const amount =
    typeof value === 'object' && value !== null
      ? value.amount ?? value.limit ?? 0
      : value
  const number = Number(amount)
  return Number.isFinite(number) && number > 0 ? number : 0
}

export default function SmartSpendingAnalysis({
  transactions = [],
  categoryBudgets = {},
  currency = 'INR',
  selectedMonth = '',
}) {
  const analysis = useMemo(() => {
    const currentMonth = selectedMonth || getCurrentMonth()

    const expenses = transactions.filter((transaction) => {
      const type = String(transaction.type || '').toLowerCase()
      return (
        type === 'expense' &&
        !isVaultTransfer(transaction) &&
        String(transaction.date || '').slice(0, 7) === currentMonth
      )
    })

    const categoryTotals = {}
    expenses.forEach((transaction) => {
      const category =
        String(transaction.category || 'Other').trim() || 'Other'
      const amount = Number(transaction.amount || 0)
      if (!Number.isFinite(amount) || amount <= 0) return
      categoryTotals[category] = (categoryTotals[category] || 0) + amount
    })

    const allCategories = new Set([
      ...Object.keys(categoryTotals),
      ...Object.keys(categoryBudgets || {}),
    ])

    const categories = [...allCategories]
      .filter((name) => name !== 'Loan EMI')
      .map((name) => {
        const budget = getBudgetValue(categoryBudgets?.[name])
        const spent = Number(categoryTotals[name] || 0)
        const remaining = budget - spent
        const percentage = budget > 0 ? (spent / budget) * 100 : 0

        let status = 'no-budget'
        if (budget > 0) {
          if (percentage >= 100) {
            status = 'over'
          } else if (percentage >= 80) {
            status = 'warning'
          } else {
            status = 'safe'
          }
        }

        return {
          name,
          spent,
          budget,
          remaining,
          percentage,
          status,
        }
      })
      .sort((a, b) => b.spent - a.spent)

    const totalSpent = categories.reduce((sum, item) => sum + item.spent, 0)
    const highestCategory =
      categories.find((item) => item.spent > 0) || null

    const budgetedCategories = categories.filter((item) => item.budget > 0)
    const alerts = budgetedCategories.filter((item) => item.status === 'over')
    const nearLimit = budgetedCategories.filter(
      (item) => item.status === 'warning'
    )
    const safeCategories = budgetedCategories.filter(
      (item) => item.status === 'safe'
    )

    const totalBudget = budgetedCategories.reduce(
      (sum, item) => sum + item.budget,
      0
    )
    const totalBudgetRemaining =
      totalBudget -
      budgetedCategories.reduce((sum, item) => sum + item.spent, 0)

    return {
      categories,
      totalSpent,
      highestCategory,
      alerts,
      nearLimit,
      safeCategories,
      totalBudget,
      totalBudgetRemaining,
      budgetedCategories,
    }
  }, [transactions, categoryBudgets, selectedMonth])

  const chartCategories = analysis.categories.filter((item) => item.spent > 0)

  const chartData = {
    labels: chartCategories.map((item) => item.name),
    datasets: [
      {
        data: chartCategories.map((item) => item.spent),
        backgroundColor: [
          '#a3e635',
          '#133326',
          '#f59e0b',
          '#0284c7',
          '#ef4444',
          '#8b5cf6',
          '#ec4899',
          '#0d9488',
        ],
        borderWidth: 0,
      },
    ],
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#1f2937',
          padding: 14,
          usePointStyle: true,
          font: { size: 11, weight: '500' },
        },
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            `${context.label}: ${formatMoney(context.raw, currency)}`,
        },
      },
    },
  }

  const monthLabel = formatMonth(selectedMonth || getCurrentMonth())

  return (
    <section className="space-y-4 rounded-3xl border border-gray-200 bg-white p-4 text-[#1f2937] shadow-2xs">
      <div>
        <h2 className="text-lg font-semibold">Smart Spending Analysis</h2>
        <p className="mt-0.5 text-xs text-gray-500">
          Monitor expenses, budgets and spending risks.
        </p>
        <p className="mt-1 text-[11px] font-medium text-lime-700">
          Showing analysis for {monthLabel}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-100 bg-[#f8faf9] p-3.5">
          <div className="flex items-center gap-2 text-gray-500">
            <Wallet size={16} />
            <span className="text-xs">Monthly Spending</span>
          </div>
          <p className="mt-2 text-lg font-semibold text-[#1f2937]">
            {formatMoney(analysis.totalSpent, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-[#f8faf9] p-3.5">
          <div className="flex items-center gap-2 text-gray-500">
            <TrendingUp size={16} />
            <span className="text-xs">Highest Category</span>
          </div>
          <p className="mt-2 truncate text-base font-semibold text-[#1f2937]">
            {analysis.highestCategory?.name || 'No spending'}
          </p>
          {analysis.highestCategory && (
            <p className="mt-0.5 text-[11px] text-gray-500">
              {formatMoney(analysis.highestCategory.spent, currency)}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-gray-100 bg-[#f8faf9] p-3.5">
          <div className="flex items-center gap-2 text-gray-500">
            <Target size={16} />
            <span className="text-xs">Total Budget</span>
          </div>
          <p className="mt-2 text-lg font-semibold text-[#1f2937]">
            {formatMoney(analysis.totalBudget, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-[#f8faf9] p-3.5">
          <div className="flex items-center gap-2 text-gray-500">
            {analysis.totalBudgetRemaining >= 0 ? (
              <CheckCircle2 size={16} className="text-lime-700" />
            ) : (
              <AlertTriangle size={16} className="text-red-600" />
            )}
            <span className="text-xs">
              {analysis.totalBudgetRemaining >= 0
                ? 'Budget Remaining'
                : 'Budget Exceeded'}
            </span>
          </div>
          <p
            className={`mt-2 text-lg font-semibold ${
              analysis.totalBudgetRemaining < 0
                ? 'text-red-600'
                : 'text-lime-700'
            }`}
          >
            {formatMoney(analysis.totalBudgetRemaining, currency)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-lime-200 bg-[#a3e635]/20 p-3">
          <p className="text-[11px] font-medium text-[#133326]">Safe</p>
          <p className="mt-1 text-xl font-semibold text-[#133326]">
            {analysis.safeCategories.length}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-medium text-amber-800">Near Limit</p>
          <p className="mt-1 text-xl font-semibold text-amber-900">
            {analysis.nearLimit.length}
          </p>
        </div>

        <div className="rounded-2xl border border-red-200 bg-red-50 p-3">
          <p className="text-[11px] font-medium text-red-700">Over Budget</p>
          <p className="mt-1 text-xl font-semibold text-red-700">
            {analysis.alerts.length}
          </p>
        </div>
      </div>

      {analysis.categories.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-gray-100 bg-[#f8faf9] p-4">
            <h3 className="mb-3 text-xs font-semibold">
              Spending by Category
            </h3>
            {analysis.totalSpent > 0 ? (
              <div className="h-60">
                <Doughnut data={chartData} options={chartOptions} />
              </div>
            ) : (
              <p className="py-16 text-center text-xs text-gray-400">
                No expenses recorded for this month.
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold">Category Breakdown</h3>
            {analysis.categories.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl border border-gray-100 bg-[#f8faf9] p-3.5"
              >
                <div className="flex justify-between gap-2 text-xs">
                  <span className="font-semibold">{item.name}</span>
                  <span className="font-medium">
                    {formatMoney(item.spent, currency)}
                  </span>
                </div>

                {item.budget > 0 ? (
                  <>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200">
                      <div
                        className={`h-full rounded-full transition-all ${
                          item.status === 'over'
                            ? 'bg-red-600'
                            : item.status === 'warning'
                            ? 'bg-amber-400'
                            : 'bg-[#a3e635]'
                        }`}
                        style={{
                          width: `${Math.min(
                            Math.max(item.percentage, 0),
                            100
                          )}%`,
                        }}
                      />
                    </div>

                    <div className="mt-1.5 flex justify-between text-[11px]">
                      <span className="text-gray-500">
                        {item.percentage.toFixed(1)}% used
                      </span>
                      <span
                        className={
                          item.status === 'over'
                            ? 'font-semibold text-red-600'
                            : item.status === 'warning'
                            ? 'font-medium text-amber-700'
                            : 'font-medium text-lime-700'
                        }
                      >
                        {item.remaining >= 0
                          ? `${formatMoney(item.remaining, currency)} remaining`
                          : `${formatMoney(item.remaining, currency)} over`}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="mt-1.5 text-[11px] text-gray-400">
                    No category budget set.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#f8faf9] p-6 text-center">
          <Wallet className="mx-auto mb-2 text-gray-400" size={26} />
          <p className="text-xs font-medium">No spending or budgets available</p>
        </div>
      )}

      <div className="space-y-2.5">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold">
          <ShieldAlert size={16} className="text-lime-700" />
          Automatic Budget Alerts
        </h3>

        {analysis.alerts.map((item) => (
          <div
            key={item.name}
            className="rounded-2xl border border-red-200 bg-red-50 p-3.5"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
              <AlertTriangle size={15} />
              {item.name}: Budget exceeded
            </p>
            <p className="mt-1 text-xs text-gray-700">
              Spent {formatMoney(item.spent, currency)} of{' '}
              {formatMoney(item.budget, currency)}.
            </p>
            <p className="mt-1 text-xs font-semibold text-red-700">
              Over budget by {formatMoney(item.remaining, currency)}
            </p>
          </div>
        ))}

        {analysis.nearLimit.map((item) => (
          <div
            key={item.name}
            className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
              <AlertTriangle size={15} />
              {item.name}: Approaching budget limit
            </p>
            <p className="mt-1 text-xs text-gray-700">
              {item.percentage.toFixed(1)}% used ·{' '}
              {formatMoney(item.remaining, currency)} remaining.
            </p>
          </div>
        ))}

        {analysis.budgetedCategories.length > 0 &&
          analysis.alerts.length === 0 &&
          analysis.nearLimit.length === 0 && (
            <div className="rounded-2xl border border-lime-200 bg-[#a3e635]/20 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#133326]">
                <CheckCircle2 size={15} />
                All budgeted categories are within their limits.
              </p>
            </div>
          )}

        <div className="rounded-2xl bg-[#f8faf9] p-3">
          <p className="flex items-center gap-1.5 text-xs text-gray-600">
            <Lightbulb size={15} className="text-amber-600 shrink-0" />
            Budget alerts update automatically when your expense transactions change.
          </p>
        </div>
      </div>
    </section>
  )
}
