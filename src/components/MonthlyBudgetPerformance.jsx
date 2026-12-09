
import { useMemo } from 'react'
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'

const getAmount = (value) => {
  const amount = Number(value || 0)
  return Number.isFinite(amount) ? amount : 0
}

const formatMoney = (amount, currency) => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `₹${amount.toLocaleString('en-IN')}`
  }
}

export default function MonthlyBudgetPerformance({
  transactions = [],
  categoryBudgets = {},
  currency = 'INR',
  selectedMonth,
}) {
  const budgetData = useMemo(() => {
    const monthlyExpenses = transactions.filter(
      (transaction) =>
        transaction.date?.slice(0, 7) === selectedMonth &&
        transaction.type === 'expense'
    )

    const categorySpent = monthlyExpenses.reduce(
      (totals, transaction) => {
        const category = transaction.category || 'Other'

        totals[category] =
          (totals[category] || 0) +
          getAmount(transaction.amount)

        return totals
      },
      {}
    )

    const categories = new Set([
      ...Object.keys(categoryBudgets),
      ...Object.keys(categorySpent),
    ])

    const categoryList = Array.from(categories).map(
      (category) => {
        const budgetValue = categoryBudgets[category]

        const budget =
          typeof budgetValue === 'object' && budgetValue !== null
            ? getAmount(
                budgetValue.amount ?? budgetValue.limit
              )
            : getAmount(budgetValue)

        const spent = getAmount(categorySpent[category])
        const remaining = budget - spent

        const percentage =
          budget > 0 ? (spent / budget) * 100 : 0

        return {
          category,
          budget,
          spent,
          remaining,
          percentage,
          isOverBudget: budget > 0 && spent > budget,
        }
      }
    )

    const totalBudget = categoryList.reduce(
      (total, item) => total + item.budget,
      0
    )

    const totalSpent = categoryList.reduce(
      (total, item) => total + item.spent,
      0
    )

    return {
      categories: categoryList.sort(
        (a, b) => b.spent - a.spent
      ),
      totalBudget,
      totalSpent,
      remainingBudget: totalBudget - totalSpent,
      utilization:
        totalBudget > 0
          ? (totalSpent / totalBudget) * 100
          : 0,
      overBudgetCount: categoryList.filter(
        (item) => item.isOverBudget
      ).length,
    }
  }, [transactions, categoryBudgets, selectedMonth])

  const hasBudgets = budgetData.categories.some(
    (item) => item.budget > 0
  )

  return (
    <section className="space-y-5 rounded-2xl border border-white/10 bg-[#102820] p-5 sm:p-6">

      {/* HEADER */}
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
          <Wallet size={23} />
        </div>

        <div>
          <h2 className="text-xl font-bold text-white">
            Monthly Budget Performance
          </h2>

          <p className="text-sm text-gray-400">
            Track your category-wise spending against budgets
          </p>
        </div>
      </div>

      {!hasBudgets ? (
        <div className="rounded-xl border border-dashed border-white/10 p-8 text-center">
          <Wallet
            size={32}
            className="mx-auto mb-3 text-gray-500"
          />

          <p className="font-semibold text-white">
            No category budgets found
          </p>

          <p className="mt-1 text-sm text-gray-400">
            Add category budgets to see your monthly performance.
          </p>
        </div>
      ) : (
        <>
          {/* SUMMARY CARDS */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

            <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
              <p className="mb-2 text-sm text-gray-400">
                Total Budget
              </p>

              <p className="text-xl font-bold text-white">
                {formatMoney(budgetData.totalBudget, currency)}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
              <p className="mb-2 text-sm text-gray-400">
                Total Spent
              </p>

              <p className="text-xl font-bold text-red-400">
                {formatMoney(budgetData.totalSpent, currency)}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
              <p className="mb-2 text-sm text-gray-400">
                Remaining Budget
              </p>

              <p className={`text-xl font-bold ${
                budgetData.remainingBudget >= 0
                  ? 'text-emerald-400'
                  : 'text-red-400'
              }`}>
                {formatMoney(budgetData.remainingBudget, currency)}
              </p>
            </div>
          </div>

          {/* UTILIZATION */}
          <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-white">
                  Budget Utilization
                </p>

                <p className="text-xs text-gray-400">
                  How much of your total budget you have used
                </p>
              </div>

              <span className="text-lg font-bold text-emerald-400">
                {budgetData.utilization.toFixed(1)}%
              </span>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all ${
                  budgetData.utilization > 100
                    ? 'bg-red-500'
                    : 'bg-emerald-400'
                }`}
                style={{
                  width: `${Math.min(
                    budgetData.utilization,
                    100
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* BUDGET ALERT */}
          {budgetData.overBudgetCount > 0 ? (
            <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
              <AlertTriangle
                size={21}
                className="shrink-0 text-red-400"
              />

              <div>
                <p className="font-semibold text-red-300">
                  Budget Warning
                </p>

                <p className="mt-1 text-sm text-gray-300">
                  {budgetData.overBudgetCount} categor
                  {budgetData.overBudgetCount === 1 ? 'y is' : 'ies are'} over budget.
                  Review your spending.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4">
              <CheckCircle2
                size={21}
                className="shrink-0 text-emerald-400"
              />

              <p className="text-sm font-medium text-emerald-300">
                No category has exceeded its budget.
              </p>
            </div>
          )}

          {/* CATEGORY BREAKDOWN */}
          <div className="space-y-4">
            <h3 className="font-semibold text-white">
              Category Breakdown
            </h3>

            {budgetData.categories.map((item) => (
              <div
                key={item.category}
                className="rounded-xl border border-white/10 bg-[#18372c] p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">
                      {item.category}
                    </p>

                    <p className="mt-1 text-xs text-gray-400">
                      Spent: {formatMoney(item.spent, currency)}
                      {item.budget > 0 &&
                        ` / ${formatMoney(item.budget, currency)}`}
                    </p>
                  </div>

                  <span className={`text-sm font-semibold ${
                    item.isOverBudget
                      ? 'text-red-400'
                      : 'text-emerald-400'
                  }`}>
                    {item.budget > 0
                      ? `${item.percentage.toFixed(1)}%`
                      : 'No budget'}
                  </span>
                </div>

                {item.budget > 0 ? (
                  <>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-all ${
                          item.isOverBudget
                            ? 'bg-red-500'
                            : item.percentage >= 80
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                        }`}
                        style={{
                          width: `${Math.min(
                            item.percentage,
                            100
                          )}%`,
                        }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="text-gray-400">
                        {item.isOverBudget
                          ? 'Over budget'
                          : 'Remaining'}
                      </span>

                      <span className={
                        item.isOverBudget
                          ? 'text-red-400'
                          : 'text-gray-300'
                      }>
                        {formatMoney(
                          Math.abs(item.remaining),
                          currency
                        )}
                        {item.isOverBudget ? ' over' : ' left'}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-amber-400">
                    Set a budget for this category to track spending.
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
