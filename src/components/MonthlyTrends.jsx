
import { useMemo } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Wallet,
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

const getLastSixMonths = () => {
  const months = []
  const now = new Date()

  for (let i = 5; i >= 0; i--) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - i,
      1
    )

    const key = `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}`

    months.push({
      key,
      label: date.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
      }),
    })
  }

  return months
}

export default function MonthlyTrends({
  transactions = [],
  currency = 'INR',
}) {
  const monthlyData = useMemo(() => {
    const months = getLastSixMonths()

    return months.map((month) => {
      const monthTransactions = transactions.filter(
        (transaction) =>
          transaction.date?.slice(0, 7) === month.key
      )

      const income = monthTransactions
        .filter(
          (transaction) => transaction.type === 'income'
        )
        .reduce(
          (total, transaction) =>
            total + getAmount(transaction.amount),
          0
        )

      const expenses = monthTransactions
        .filter(
          (transaction) => transaction.type === 'expense'
        )
        .reduce(
          (total, transaction) =>
            total + getAmount(transaction.amount),
          0
        )

      return {
        ...month,
        income,
        expenses,
        savings: income - expenses,
      }
    })
  }, [transactions])

  const totals = useMemo(() => {
    return monthlyData.reduce(
      (result, month) => ({
        income: result.income + month.income,
        expenses: result.expenses + month.expenses,
        savings: result.savings + month.savings,
      }),
      {
        income: 0,
        expenses: 0,
        savings: 0,
      }
    )
  }, [monthlyData])

  const maxAmount = Math.max(
    ...monthlyData.flatMap((month) => [
      month.income,
      month.expenses,
    ]),
    1
  )

  const hasTransactions = monthlyData.some(
    (month) =>
      month.income > 0 || month.expenses > 0
  )

  return (
    <section className="space-y-5 rounded-2xl border border-white/10 bg-[#102820] p-5 sm:p-6">

      {/* HEADER */}
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
          <TrendingUp size={24} />
        </div>

        <div>
          <h2 className="text-xl font-bold text-white">
            Monthly Financial Trends
          </h2>

          <p className="text-sm text-gray-400">
            Your income and expenses over the last six months
          </p>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

        <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
          <div className="mb-2 flex items-center gap-2 text-emerald-400">
            <TrendingUp size={18} />
            <span className="text-sm">Total Income</span>
          </div>

          <p className="text-xl font-bold text-white">
            {formatMoney(totals.income, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
          <div className="mb-2 flex items-center gap-2 text-red-400">
            <TrendingDown size={18} />
            <span className="text-sm">Total Expenses</span>
          </div>

          <p className="text-xl font-bold text-white">
            {formatMoney(totals.expenses, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
          <div className="mb-2 flex items-center gap-2 text-blue-400">
            <Wallet size={18} />
            <span className="text-sm">Total Savings</span>
          </div>

          <p className={`text-xl font-bold ${
            totals.savings >= 0
              ? 'text-white'
              : 'text-red-400'
          }`}>
            {formatMoney(totals.savings, currency)}
          </p>
        </div>
      </div>

      {/* CHART LEGEND */}
      <div className="flex flex-wrap gap-5 text-sm text-gray-300">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm bg-emerald-400" />
          Income
        </div>

        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm bg-red-400" />
          Expenses
        </div>
      </div>

      {/* BAR CHART */}
      {!hasTransactions ? (
        <div className="rounded-xl border border-dashed border-white/10 p-8 text-center">
          <Wallet
            size={32}
            className="mx-auto mb-3 text-gray-500"
          />

          <p className="font-semibold text-white">
            No financial activity yet
          </p>

          <p className="mt-1 text-sm text-gray-400">
            Add income and expense transactions to see your trends.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-6 gap-2 sm:gap-4">
            {monthlyData.map((month) => {
              const incomeHeight =
                (month.income / maxAmount) * 100

              const expenseHeight =
                (month.expenses / maxAmount) * 100

              return (
                <div
                  key={month.key}
                  className="min-w-0 text-center"
                >
                  <div className="flex h-48 items-end justify-center gap-1 rounded-lg bg-[#071b15]/50 px-1 pb-2 pt-3">
                    <div
                      title={`Income: ${formatMoney(month.income, currency)}`}
                      className="w-1/2 max-w-8 rounded-t-md bg-emerald-400 transition-all"
                      style={{
                        height: `${Math.max(incomeHeight, month.income > 0 ? 2 : 0)}%`,
                      }}
                    />

                    <div
                      title={`Expenses: ${formatMoney(month.expenses, currency)}`}
                      className="w-1/2 max-w-8 rounded-t-md bg-red-400 transition-all"
                      style={{
                        height: `${Math.max(expenseHeight, month.expenses > 0 ? 2 : 0)}%`,
                      }}
                    />
                  </div>

                  <p className="mt-2 truncate text-xs text-gray-400">
                    {month.label}
                  </p>
                </div>
              )
            })}
          </div>

          {/* MONTHLY DETAILS */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-gray-400">
                  <th className="px-3 py-3">Month</th>
                  <th className="px-3 py-3 text-right">Income</th>
                  <th className="px-3 py-3 text-right">Expenses</th>
                  <th className="px-3 py-3 text-right">Savings</th>
                </tr>
              </thead>

              <tbody>
                {monthlyData.map((month) => (
                  <tr
                    key={month.key}
                    className="border-b border-white/5 text-gray-300"
                  >
                    <td className="px-3 py-3">
                      {month.label}
                    </td>

                    <td className="px-3 py-3 text-right text-emerald-400">
                      {formatMoney(month.income, currency)}
                    </td>

                    <td className="px-3 py-3 text-right text-red-400">
                      {formatMoney(month.expenses, currency)}
                    </td>

                    <td className={`px-3 py-3 text-right ${
                      month.savings >= 0
                        ? 'text-blue-400'
                        : 'text-red-400'
                    }`}>
                      {formatMoney(month.savings, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
