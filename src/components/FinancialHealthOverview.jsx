
import { useMemo } from 'react'
import {
  HeartPulse,
  PiggyBank,
  TrendingUp,
  TrendingDown,
  Wallet,
  Landmark,
  Lightbulb,
} from 'lucide-react'

const getLocalMonth = () => {
  const now = new Date()

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const getAmount = (value) => {
  const amount = Number(value || 0)

  return Number.isFinite(amount) ? amount : 0
}

export default function FinancialHealthOverview({
  transactions = [],
  loans = [],
  assets = [],
  liabilities = [],
  monthlyIncome = 0,
  currency = 'INR',
  selectedMonth = '',
}) {
  const currentMonth = getLocalMonth()
  const monthKey = selectedMonth || currentMonth

  const formatMoney = (amount) => {
    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(getAmount(amount))
    } catch {
      return `₹${getAmount(amount).toLocaleString('en-IN')}`
    }
  }

  const health = useMemo(() => {
    const monthTransactions = transactions.filter(
      (item) => item.date?.slice(0, 7) === monthKey
    )

    const incomeFromTransactions = monthTransactions
      .filter(
        (item) =>
          String(item.type).toLowerCase() === 'income'
      )
      .reduce(
        (sum, item) =>
          sum + getAmount(item.amount),
        0
      )

    const income =
      incomeFromTransactions > 0
        ? incomeFromTransactions
        : monthKey === currentMonth
          ? getAmount(monthlyIncome)
          : 0

    const expenses = monthTransactions
      .filter(
        (item) =>
          String(item.type).toLowerCase() === 'expense'
      )
      .reduce(
        (sum, item) =>
          sum + getAmount(item.amount),
        0
      )

    const savings = income - expenses

    const savingsRate =
      income > 0
        ? (savings / income) * 100
        : 0

    const monthlyEMI = loans
      .filter((loan) => loan.active !== false)
      .reduce(
        (sum, loan) =>
          sum + getAmount(
            loan.monthlyEmi || loan.emiAmount
          ),
        0
      )

    const debtToIncome =
      income > 0
        ? (monthlyEMI / income) * 100
        : 0

    const totalAssets = assets.reduce(
      (sum, item) =>
        sum + getAmount(item.amount),
      0
    )

    const totalLoanBalance = loans.reduce(
      (sum, loan) =>
        sum + Math.max(
          getAmount(loan.remainingBalance),
          0
        ),
      0
    )

    const totalOtherLiabilities = liabilities.reduce(
      (sum, item) =>
        sum + getAmount(item.amount),
      0
    )

    const netWorth =
      totalAssets -
      totalLoanBalance -
      totalOtherLiabilities

    // Educational score, not a credit score.
    const savingsScore =
      Math.min(
        Math.max(savingsRate, 0) / 20,
        1
      ) * 40

    const debtScore =
      30 * (
        1 -
        Math.min(
          Math.max(debtToIncome, 0) / 50,
          1
        )
      )

    const spendingScore =
      income > 0
        ? 30 * (
            1 -
            Math.min(expenses / income, 1)
          )
        : 0

    const score = Math.round(
      savingsScore +
      debtScore +
      spendingScore
    )

    return {
      income,
      expenses,
      savings,
      savingsRate,
      monthlyEMI,
      debtToIncome,
      totalAssets,
      totalLoanBalance,
      totalOtherLiabilities,
      netWorth,
      score,
    }
  }, [
    transactions,
    loans,
    assets,
    liabilities,
    monthlyIncome,
    monthKey,
    currentMonth,
  ])

  const getHealthLabel = (score) => {
    if (score >= 80) return 'Excellent'
    if (score >= 60) return 'Good'
    if (score >= 40) return 'Needs Improvement'

    return 'Needs Attention'
  }

  const suggestions = []

  if (health.income === 0) {
    suggestions.push(
      'Record your monthly income to improve your financial analysis.'
    )
  }

  if (
    health.savingsRate < 20 &&
    health.income > 0
  ) {
    suggestions.push(
      'Try to increase your savings rate towards 20%.'
    )
  }

  if (health.debtToIncome > 30) {
    suggestions.push(
      'Your EMI commitment is high compared with your income.'
    )
  }

  if (
    health.expenses > health.income &&
    health.income > 0
  ) {
    suggestions.push(
      'Your expenses exceed your recorded income. Review your spending.'
    )
  }

  if (suggestions.length === 0) {
    suggestions.push(
      'Keep tracking your income, expenses and loan repayments regularly.'
    )
  }

  const MetricCard = ({
    icon: Icon,
    title,
    value,
    color,
  }) => (
    <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
      <div className={`mb-3 flex items-center gap-2 ${color}`}>
        <Icon size={19} />

        <span className="text-sm">
          {title}
        </span>
      </div>

      <p className="text-xl font-bold text-white">
        {value}
      </p>
    </div>
  )

  return (
    <section className="space-y-5 rounded-2xl border border-white/10 bg-[#102820] p-5 sm:p-6">

      {/* HEADER */}
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
          <HeartPulse size={24} />
        </div>

        <div>
          <h2 className="text-xl font-bold text-white">
            Financial Health Overview
          </h2>

          <p className="text-sm text-gray-400">
            Understand your financial position for {monthKey}
          </p>
        </div>
      </div>

      {/* HEALTH SCORE */}
      <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-gray-400">
              Financial Health Score
            </p>

            <p className="mt-2 text-4xl font-bold text-emerald-400">
              {health.score}

              <span className="text-lg text-gray-400">
                {' '}/ 100
              </span>
            </p>

            <p className="mt-2 text-sm text-white">
              {getHealthLabel(health.score)}
            </p>
          </div>

          <HeartPulse
            size={46}
            className="text-emerald-400"
          />
        </div>

        <div className="mt-5 h-3 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all"
            style={{
              width: `${Math.min(
                Math.max(health.score, 0),
                100
              )}%`,
            }}
          />
        </div>
      </div>

      {/* METRICS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">

        <MetricCard
          icon={Wallet}
          title="Monthly Income"
          value={formatMoney(health.income)}
          color="text-emerald-400"
        />

        <MetricCard
          icon={TrendingDown}
          title="Monthly Expenses"
          value={formatMoney(health.expenses)}
          color="text-red-400"
        />

        <MetricCard
          icon={PiggyBank}
          title="Monthly Savings"
          value={formatMoney(health.savings)}
          color="text-blue-400"
        />

        <MetricCard
          icon={TrendingUp}
          title="Savings Rate"
          value={`${health.savingsRate.toFixed(1)}%`}
          color="text-emerald-400"
        />

        <MetricCard
          icon={Landmark}
          title="Debt-to-Income"
          value={`${health.debtToIncome.toFixed(1)}%`}
          color="text-orange-400"
        />

        <MetricCard
          icon={Wallet}
          title="Net Worth"
          value={formatMoney(health.netWorth)}
          color="text-purple-400"
        />
      </div>

      {/* FINANCIAL INSIGHTS */}
      <div className="rounded-xl border border-white/10 bg-[#18372c] p-4">
        <div className="mb-3 flex items-center gap-2 text-amber-400">
          <Lightbulb size={20} />

          <h3 className="font-semibold text-white">
            Financial Insights
          </h3>
        </div>

        <ul className="space-y-3">
          {suggestions.map((suggestion, index) => (
            <li
              key={index}
              className="flex gap-2 text-sm text-gray-300"
            >
              <span className="text-emerald-400">
                •
              </span>

              {suggestion}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs text-gray-500">
        This is an educational indicator based on recorded data,
        not a credit score or professional financial assessment.
      </p>
    </section>
  )
}
