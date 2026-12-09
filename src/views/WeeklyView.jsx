import { useMemo, useState } from 'react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'
import {
  CalendarDays,
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  CheckCircle2,
} from 'lucide-react'
import { useFinance } from '../context/FinanceContext'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
)

const getDateKey = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const getWeekDates = (date) => {
  const current = new Date(date)
  const day = current.getDay()
  const difference = day === 0 ? -6 : 1 - day

  current.setDate(current.getDate() + difference)
  current.setHours(0, 0, 0, 0)

  return Array.from({ length: 7 }, (_, index) => {
    const weekDate = new Date(current)
    weekDate.setDate(current.getDate() + index)
    return weekDate
  })
}

const isVaultTransfer = (tx) =>
  Boolean(
    tx?.goalAllocated ||
      tx?.category === 'Emergency Fund' ||
      tx?.category === 'Gold / Savings'
  )

const formatMoney = (amount, currency) => {
  const symbols = {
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

  const num = Number(amount || 0)
  const sign = num < 0 ? '-' : ''
  return `${sign}${symbols[currency] || '₹'}${Math.abs(num).toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  })}`
}

function SummaryCard({ title, amount, icon: Icon, color, negative = false }) {
  return (
    <div className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs text-gray-500">{title}</p>
        <div className={`rounded-xl p-2 ${color}`}>
          <Icon size={17} />
        </div>
      </div>

      <h3 className={`text-xl font-semibold ${negative ? 'text-red-600' : 'text-[#1f2937]'}`}>
        {amount}
      </h3>
    </div>
  )
}

export default function WeeklyView() {
  const { data, updateSettings } = useFinance()

  const [selectedDate, setSelectedDate] = useState(new Date())
  const [activeSection, setActiveSection] = useState('Activity')
  const [reflection, setReflection] = useState(data.settings?.weeklyReflection || '')

  const weekDates = useMemo(
    () => getWeekDates(selectedDate),
    [selectedDate]
  )

  const previousWeekDates = useMemo(() => {
    const previousMonday = new Date(weekDates[0])
    previousMonday.setDate(previousMonday.getDate() - 7)

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(previousMonday)
      date.setDate(previousMonday.getDate() + index)
      return date
    })
  }, [weekDates])

  const weekKeys = useMemo(() => weekDates.map(getDateKey), [weekDates])
  const previousWeekKeys = useMemo(
    () => previousWeekDates.map(getDateKey),
    [previousWeekDates]
  )

  const transactions = data.transactions || []
  const bills = data.bills || []

  const currentTransactions = useMemo(
    () => transactions.filter((transaction) => weekKeys.includes(transaction.date)),
    [transactions, weekKeys]
  )

  const previousTransactions = useMemo(
    () =>
      transactions.filter((transaction) =>
        previousWeekKeys.includes(transaction.date)
      ),
    [transactions, previousWeekKeys]
  )

  const calculateTotals = (items) => {
    const income = items
      .filter((item) => item.type === 'income')
      .reduce((total, item) => total + Number(item.amount || 0), 0)

    const expenses = items
      .filter((item) => item.type === 'expense' && !isVaultTransfer(item))
      .reduce((total, item) => total + Number(item.amount || 0), 0)

    return {
      income,
      expenses,
      savings: income - expenses,
    }
  }

  const currentTotals = calculateTotals(currentTransactions)
  const previousTotals = calculateTotals(previousTransactions)
  const currency = data.currency || 'INR'

  const chartData = {
    labels: weekDates.map((date) =>
      date.toLocaleDateString('en-IN', { weekday: 'short' })
    ),
    datasets: [
      {
        label: 'Expenses',
        data: weekKeys.map((key) =>
          currentTransactions
            .filter(
              (transaction) =>
                transaction.date === key &&
                transaction.type === 'expense' &&
                !isVaultTransfer(transaction)
            )
            .reduce(
              (total, transaction) =>
                total + Number(transaction.amount || 0),
              0
            )
        ),
        backgroundColor: '#133326',
        borderRadius: 8,
      },
      {
        label: 'Income',
        data: weekKeys.map((key) =>
          currentTransactions
            .filter(
              (transaction) =>
                transaction.date === key &&
                transaction.type === 'income'
            )
            .reduce(
              (total, transaction) =>
                total + Number(transaction.amount || 0),
              0
            )
        ),
        backgroundColor: '#a3e635',
        borderRadius: 8,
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
          boxWidth: 10,
          usePointStyle: true,
          font: { size: 11, weight: '500' },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#6b7280', font: { size: 10 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: '#f3f4f6' },
        ticks: { color: '#6b7280', font: { size: 10 } },
      },
    },
  }

  const weekBills = bills.filter((bill) => {
    const dueDate = bill.dueDate || bill.date
    return weekKeys.includes(dueDate) && !bill.paid
  })

  const weekStart = weekDates[0].toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })

  const weekEnd = weekDates[6].toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  const changeWeek = (amount) => {
    const nextDate = new Date(selectedDate)
    nextDate.setDate(nextDate.getDate() + amount * 7)
    setSelectedDate(nextDate)
  }

  const handleReflectionChange = (value) => {
    setReflection(value)
    if (typeof updateSettings === 'function') {
      updateSettings({ weeklyReflection: value })
    }
  }

  return (
    <div className="space-y-4 text-[#1f2937]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Weekly Overview</h1>
          <p className="text-xs text-gray-500">
            Understand your spending habits every week.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-2xl border border-gray-200 bg-[#f3f5f4] p-1.5">
          <button
            onClick={() => changeWeek(-1)}
            className="rounded-xl bg-white px-2.5 py-1.5 text-xs shadow-2xs hover:bg-gray-50"
            type="button"
          >
            ←
          </button>

          <div className="flex items-center gap-1.5 px-2 text-xs font-medium">
            <CalendarDays size={15} />
            <span>
              {weekStart} – {weekEnd}
            </span>
          </div>

          <button
            onClick={() => changeWeek(1)}
            className="rounded-xl bg-white px-2.5 py-1.5 text-xs shadow-2xs hover:bg-gray-50"
            type="button"
          >
            →
          </button>

          <button
            onClick={() => setSelectedDate(new Date())}
            className="rounded-xl bg-[#133326] px-3 py-1.5 text-xs font-medium text-[#a3e635]"
            type="button"
          >
            Today
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard
          title="Weekly Income"
          amount={formatMoney(currentTotals.income, currency)}
          icon={TrendingUp}
          color="bg-lime-100 text-lime-700"
        />

        <SummaryCard
          title="Weekly Expenses"
          amount={formatMoney(currentTotals.expenses, currency)}
          icon={TrendingDown}
          color="bg-rose-100 text-rose-600"
        />

        <SummaryCard
          title="Net Savings"
          amount={formatMoney(currentTotals.savings, currency)}
          icon={Wallet}
          color="bg-emerald-100 text-emerald-700"
          negative={currentTotals.savings < 0}
        />
      </div>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
        <div className="mb-3">
          <h2 className="text-sm font-semibold">Weekly Activity</h2>
          <p className="text-xs text-gray-500">
            Income and expenses from Monday to Sunday
          </p>
        </div>

        <div className="h-60">
          <Bar data={chartData} options={chartOptions} />
        </div>
      </section>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
        <h2 className="mb-3 text-sm font-semibold">Compared to Last Week</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-[#f8faf9] p-3">
            <p className="text-xs text-gray-500">Income</p>
            <p className="mt-1 text-base font-semibold">
              {formatMoney(currentTotals.income, currency)}
            </p>
            <p className="text-[11px] text-gray-400">
              Previous: {formatMoney(previousTotals.income, currency)}
            </p>
          </div>

          <div className="rounded-2xl bg-[#f8faf9] p-3">
            <p className="text-xs text-gray-500">Expenses</p>
            <p className="mt-1 text-base font-semibold">
              {formatMoney(currentTotals.expenses, currency)}
            </p>
            <p className="text-[11px] text-gray-400">
              Previous: {formatMoney(previousTotals.expenses, currency)}
            </p>
          </div>

          <div className="rounded-2xl bg-[#f8faf9] p-3">
            <p className="text-xs text-gray-500">Net Savings</p>
            <p
              className={`mt-1 text-base font-semibold ${
                currentTotals.savings < 0 ? 'text-red-600' : ''
              }`}
            >
              {formatMoney(currentTotals.savings, currency)}
            </p>
            <p className="text-[11px] text-gray-400">
              Previous: {formatMoney(previousTotals.savings, currency)}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center gap-2">
          <Receipt className="text-amber-600" size={18} />
          <h2 className="text-sm font-semibold">Bills Due This Week</h2>
        </div>

        {weekBills.length === 0 ? (
          <p className="text-xs text-gray-400">
            No unpaid bills due this week.
          </p>
        ) : (
          <div className="space-y-2">
            {weekBills.map((bill, index) => (
              <div
                key={bill.id || index}
                className="flex items-center justify-between rounded-2xl bg-[#f8faf9] p-3"
              >
                <div>
                  <p className="text-xs font-medium">
                    {bill.title || bill.name || 'Bill'}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Due: {bill.dueDate || bill.date}
                  </p>
                </div>

                <p className="text-xs font-semibold text-amber-700">
                  {formatMoney(bill.amount, currency)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
        <div className="mb-4 flex gap-2">
          {['Activity', 'Reflection'].map((section) => (
            <button
              key={section}
              type="button"
              onClick={() => setActiveSection(section)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                activeSection === section
                  ? 'bg-[#133326] text-white'
                  : 'bg-[#f3f5f4] text-gray-600'
              }`}
            >
              {section}
            </button>
          ))}
        </div>

        {activeSection === 'Activity' && (
          <div className="space-y-2.5">
            {currentTransactions.length === 0 ? (
              <p className="text-xs text-gray-400">
                No transactions recorded for this week.
              </p>
            ) : (
              currentTransactions.map((transaction, index) => (
                <div
                  key={transaction.id || index}
                  className="flex items-center justify-between border-b border-gray-100 pb-2.5 last:border-0"
                >
                  <div>
                    <p className="text-xs font-medium">
                      {transaction.description ||
                        transaction.category ||
                        transaction.title ||
                        'Transaction'}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {transaction.date}
                    </p>
                  </div>

                  <p
                    className={`text-xs font-semibold ${
                      transaction.type === 'income'
                        ? 'text-lime-700'
                        : 'text-[#1f2937]'
                    }`}
                  >
                    {transaction.type === 'income' ? '+' : '-'}
                    {formatMoney(transaction.amount, currency)}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {activeSection === 'Reflection' && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <CheckCircle2 className="text-lime-700" size={18} />
              <h3 className="text-xs font-semibold">Your Weekly Reflection</h3>
            </div>

            <textarea
              value={reflection}
              onChange={(event) => handleReflectionChange(event.target.value)}
              placeholder="What went well this week? What can you improve next week?"
              rows={4}
              autoComplete="off"
              className="w-full rounded-2xl border border-gray-200 bg-[#f8faf9] p-3 text-xs text-[#1f2937] outline-none focus:border-[#133326]"
            />
          </div>
        )}
      </section>
    </div>
  )
}
