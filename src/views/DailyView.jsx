
import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Wallet,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  Circle,
  CalendarDays,
  Sparkles,
  Trash2,
  X,
  Banknote,
  PiggyBank,
  Target,
} from 'lucide-react'

import { useFinance } from '../context/FinanceContext'
import { getLocalDate } from '../utils/dateUtils'

const CURRENCIES = {
  INR: 'INR',
  USD: 'USD',
  EUR: 'EUR',
  GBP: 'GBP',
  AED: 'AED',
}

const MOODS = [
  { emoji: '😫', label: 'Stressed' },
  { emoji: '😕', label: 'Worried' },
  { emoji: '😐', label: 'Okay' },
  { emoji: '🙂', label: 'Good' },
  { emoji: '😎', label: 'Great' },
]

const AFFIRMATIONS = [
  'Every small saving brings me closer to financial freedom.',
  'I control my money instead of letting money control me.',
  'Smart spending today creates a better tomorrow.',
  'I am building healthy financial habits every day.',
  'Progress matters more than perfection.',
]

const CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Education',
  'Other',
]

const inputStyle =
  'w-full rounded-xl border border-emerald-900 bg-[#071912] px-4 py-3 text-white outline-none focus:border-emerald-500'

const cardStyle =
  'rounded-2xl border border-emerald-900/60 bg-[#0f291e] p-5'

function formatDate(date) {
  return date.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatMoney(amount, currency) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: CURRENCIES[currency] || 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0)
}

function getGreeting() {
  const hour = new Date().getHours()

  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'

  return 'Good evening'
}

function getDateFromString(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export default function DailyView() {
  const {
    data,
    currency,
    addTransaction,
    deleteTransaction,
    setDailyBudget,
    addTask,
    toggleTask,
    deleteTask,
    updateDailyCheckIn,
    applyPayday,
    addSavingsGoal,
    updateSavingsGoal,
  } = useFinance()

  const [selectedDate, setSelectedDate] = useState(getLocalDate())
  const [modal, setModal] = useState(null)

  const [budgetInput, setBudgetInput] = useState(
    String(data.dailyBudgets?.[getLocalDate()] ?? '')
  )

  const [budgetError, setBudgetError] = useState('')

  const [transactionForm, setTransactionForm] = useState({
    title: '',
    amount: '',
    type: 'expense',
    category: 'Food',
  })

  const [transactionError, setTransactionError] = useState('')

  const [taskTitle, setTaskTitle] = useState('')
  const [taskError, setTaskError] = useState('')

  const [salary, setSalary] = useState('')
  const [salaryError, setSalaryError] = useState('')

  const [goalTitle, setGoalTitle] = useState('')
  const [goalTargetAmount, setGoalTargetAmount] = useState('')
  const [goalInitialAmount, setGoalInitialAmount] = useState('')
  const [newGoalError, setNewGoalError] = useState('')

  const [goalAllocations, setGoalAllocations] = useState({})
  const [goalErrors, setGoalErrors] = useState({})

  const [percentages, setPercentages] = useState({
    needs: 50,
    wants: 30,
    savings: 20,
  })

  const today = getLocalDate()
  const selectedDay = getDateFromString(selectedDate)

  const savingsGoals = data.savingsGoals || []
  const loans = data.loans || []
  const loanEmis = data.loanEmis || []

  // Calculate active monthly EMI reserve.
  const monthlyEmiReserve = loans.length > 0
    ? loans.reduce((total, loan) => {
        if (loan.active === false) return total

        return total + Number(
          loan.monthlyEmi || loan.emiAmount || 0
        )
      }, 0)
    : loanEmis.reduce((total, loan) => {
        if (loan.active === false) return total

        return total + Number(loan.emiAmount || 0)
      }, 0)

  // Get transactions for the selected date.
  const transactions = (data.transactions || []).filter(
    (item) => item.date === selectedDate
  )

  const expenses = transactions
    .filter((item) => item.type === 'expense')
    .reduce(
      (total, item) => total + Number(item.amount || 0),
      0
    )

  const income = transactions
    .filter((item) => item.type === 'income')
    .reduce(
      (total, item) => total + Number(item.amount || 0),
      0
    )

  const budget = Number(data.dailyBudgets?.[selectedDate] || 0)
  const remaining = budget - expenses

  const spendingPercentage =
    budget > 0 ? (expenses / budget) * 100 : 0

  const tasks = data.tasks?.[selectedDate] || []

  const completedTasks = tasks.filter(
    (task) => task.completed
  ).length

  const checkIn = data.dailyCheckIns?.[selectedDate] || {}

  const affirmation = useMemo(() => {
    const dateNumber = Number(selectedDate.replaceAll('-', ''))
    return AFFIRMATIONS[dateNumber % AFFIRMATIONS.length]
  }, [selectedDate])

  const totalPercent =
    Number(percentages.needs) +
    Number(percentages.wants) +
    Number(percentages.savings)

  const salaryAmount = Number(salary) || 0

  // Reserve EMI before calculating the salary split.
  const salaryAfterEmi = Math.max(
    0,
    salaryAmount - monthlyEmiReserve
  )

  const allocationAmounts = {
    needs: (salaryAfterEmi * Number(percentages.needs)) / 100,
    wants: (salaryAfterEmi * Number(percentages.wants)) / 100,
    savings: (salaryAfterEmi * Number(percentages.savings)) / 100,
  }

  const totalGoalTarget = savingsGoals.reduce(
    (total, goal) => total + Number(goal.targetAmount || 0),
    0
  )

  const totalGoalSaved = savingsGoals.reduce(
    (total, goal) => total + Number(goal.savedAmount || 0),
    0
  )

  // Change selected date and load that date's saved budget.
  const changeDate = (days) => {
    const nextDate = new Date(selectedDay)
    nextDate.setDate(nextDate.getDate() + days)

    const nextDateString = getLocalDate(nextDate)

    setSelectedDate(nextDateString)

    setBudgetInput(
      String(data.dailyBudgets?.[nextDateString] ?? '')
    )

    setBudgetError('')
  }

  // Save daily budget.
  const handleSaveBudget = (event) => {
    event.preventDefault()
    setBudgetError('')

    if (budgetInput.trim() === '') {
      setBudgetError('Please enter a budget amount.')
      return
    }

    const amount = Number(budgetInput)

    if (!Number.isFinite(amount) || amount < 0) {
      setBudgetError('Enter a valid budget amount.')
      return
    }

    const saved = setDailyBudget(selectedDate, amount)

    if (!saved) {
      setBudgetError(
        'Unable to save your budget. Please try again.'
      )
      return
    }

    setBudgetInput('')
  }

  // Open transaction modal.
  const openTransactionModal = (type) => {
    setTransactionForm({
      title: '',
      amount: '',
      type,
      category: type === 'income' ? 'Other' : 'Food',
    })

    setTransactionError('')
    setModal('transaction')
  }

  // Save income or expense.
  const handleTransactionSubmit = (event) => {
    event.preventDefault()
    setTransactionError('')

    const amount = Number(transactionForm.amount)

    if (
      transactionForm.amount.trim() === '' ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setTransactionError(
        'Enter an amount greater than zero.'
      )
      return
    }

    const saved = addTransaction({
      ...transactionForm,
      amount: Number(amount),
      date: selectedDate,
    })

    if (!saved) {
      setTransactionError(
        'Unable to save the transaction. Please try again.'
      )
      return
    }

    setTransactionForm({
      title: '',
      amount: '',
      type: 'expense',
      category: 'Food',
    })

    setModal(null)
  }

  // Add a daily task.
  const handleAddTask = (event) => {
    event.preventDefault()
    setTaskError('')

    if (!taskTitle.trim()) {
      setTaskError('Please enter a task.')
      return
    }

    const added = addTask(selectedDate, taskTitle)

    if (!added) {
      setTaskError(
        'You can add a maximum of 3 tasks per day.'
      )
      return
    }

    setTaskTitle('')
    setModal(null)
  }

  // Apply payday.
  const handlePayday = (event) => {
    event.preventDefault()
    setSalaryError('')

    if (
      salary.trim() === '' ||
      !Number.isFinite(salaryAmount) ||
      salaryAmount <= 0
    ) {
      setSalaryError('Enter a valid salary amount.')
      return
    }

    if (totalPercent !== 100) {
      setSalaryError(
        'Your percentages must total 100%.'
      )
      return
    }

    if (salaryAmount < monthlyEmiReserve) {
      setSalaryError(
        'Your salary is lower than your monthly EMI reserve.'
      )
      return
    }

    const saved = applyPayday(salaryAmount, selectedDate)

    if (!saved) {
      setSalaryError(
        'Unable to save salary. Please try again.'
      )
      return
    }

    setSalary('')
    setModal(null)
  }

  // Create a new savings goal directly from Payday Planner.
  const handleCreateSavingsGoal = (event) => {
    event.preventDefault()
    setNewGoalError('')

    const title = goalTitle.trim()
    const targetAmount = Number(goalTargetAmount)
    const savedAmount = Number(goalInitialAmount || 0)

    if (!title) {
      setNewGoalError('Please enter a goal name.')
      return
    }

    if (
      !Number.isFinite(targetAmount) ||
      targetAmount <= 0
    ) {
      setNewGoalError('Enter a target amount greater than zero.')
      return
    }

    if (
      !Number.isFinite(savedAmount) ||
      savedAmount < 0
    ) {
      setNewGoalError('Enter a valid starting saved amount.')
      return
    }

    if (savedAmount > targetAmount) {
      setNewGoalError(
        'Starting saved amount cannot be greater than the target.'
      )
      return
    }

    const created = addSavingsGoal({
      title,
      targetAmount,
      savedAmount,
      monthlyContribution: 0,
    })

    if (!created) {
      setNewGoalError(
        'Unable to create the goal. Please check the details.'
      )
      return
    }

    setGoalTitle('')
    setGoalTargetAmount('')
    setGoalInitialAmount('')
    setNewGoalError('')
  }

  // Add money to an existing savings goal.
  const handleGoalContribution = (goal) => {
    const amount = Number(goalAllocations[goal.id] || 0)
    const savedAmount = Number(goal.savedAmount || 0)
    const targetAmount = Number(goal.targetAmount || 0)
    const remainingTarget = Math.max(0, targetAmount - savedAmount)

    if (!Number.isFinite(amount) || amount <= 0) {
      setGoalErrors((previous) => ({
        ...previous,
        [goal.id]: 'Enter an amount greater than zero.',
      }))
      return
    }

    if (amount > remainingTarget) {
      setGoalErrors((previous) => ({
        ...previous,
        [goal.id]: `You only need ${formatMoney(remainingTarget, currency)} to reach this goal.`,
      }))
      return
    }

    if (typeof updateSavingsGoal !== 'function') {
      setGoalErrors((previous) => ({
        ...previous,
        [goal.id]: 'Savings goal update is not available in FinanceContext.',
      }))
      return
    }

    try {
      updateSavingsGoal(goal.id, {
        savedAmount: savedAmount + amount,
      })

      setGoalErrors((previous) => ({
        ...previous,
        [goal.id]: '',
      }))

      setGoalAllocations((previous) => ({
        ...previous,
        [goal.id]: '',
      }))
    } catch (error) {
      console.error('Savings goal update failed:', error)

      setGoalErrors((previous) => ({
        ...previous,
        [goal.id]: 'Unable to update this goal. Please try again.',
      }))
    }
  }

  // Update budget check-in.
  const handleCheckIn = (value) => {
    updateDailyCheckIn(selectedDate, {
      stuckToBudget: value,
    })
  }

  // Update money mood.
  const handleMood = (mood) => {
    updateDailyCheckIn(selectedDate, {
      mood,
    })
  }

  // Close modal and clear errors.
  const closeModal = () => {
    setModal(null)
    setTransactionError('')
    setTaskError('')
    setSalaryError('')
    setGoalErrors({})
    setNewGoalError('')
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">

      {/* GREETING AND DATE NAVIGATION */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-emerald-400">
            {getGreeting()} 👋
          </p>

          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            Your money, your control.
          </h1>

          <p className="mt-2 text-sm text-gray-400">
            Make today count financially.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-emerald-900 bg-[#0f291e] p-2">
          <button
            type="button"
            onClick={() => changeDate(-1)}
            className="rounded-lg p-2 text-gray-300 hover:bg-emerald-900"
            aria-label="Previous day"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="min-w-0 flex-1 text-center sm:min-w-44">
            <div className="flex items-center justify-center gap-2 text-sm text-white">
              <CalendarDays
                size={16}
                className="text-emerald-400"
              />

              {selectedDate === today
                ? 'Today'
                : selectedDay.toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })}
            </div>

            <p className="text-xs text-gray-400">
              {formatDate(selectedDay)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => changeDate(1)}
            disabled={selectedDate >= today}
            className="rounded-lg p-2 text-gray-300 hover:bg-emerald-900 disabled:opacity-30"
            aria-label="Next day"
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </section>

      {/* DAILY AFFIRMATION */}
      <section className="rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-950 to-[#0f291e] p-5">
        <div className="flex items-center gap-2 text-emerald-400">
          <Sparkles size={18} />

          <span className="text-xs font-semibold uppercase tracking-widest">
            Daily money affirmation
          </span>
        </div>

        <p className="mt-3 text-lg font-medium text-white">
          "{affirmation}"
        </p>
      </section>

      {/* DAILY BUDGET */}
      <section className={cardStyle}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-gray-400">
              Daily budget tracker
            </p>

            <h2 className="mt-1 text-xl font-bold text-white">
              {formatMoney(budget, currency)}
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Your daily spending limit
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              budget > 0 && remaining >= 0
                ? 'bg-emerald-500/15 text-emerald-400'
                : budget > 0
                  ? 'bg-red-500/15 text-red-400'
                  : 'bg-gray-700 text-gray-300'
            }`}
          >
            {budget <= 0
              ? 'Set your budget'
              : remaining >= 0
                ? 'On track'
                : 'Over budget'}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-gray-400">
              Spent today
            </p>

            <p className="mt-2 text-xl font-bold text-white">
              {formatMoney(expenses, currency)}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-400">
              Left to spend
            </p>

            <p
              className={`mt-2 text-xl font-bold ${
                remaining >= 0
                  ? 'text-emerald-400'
                  : 'text-red-400'
              }`}
            >
              {formatMoney(remaining, currency)}
            </p>
          </div>
        </div>

        <div className="mt-5 h-3 overflow-hidden rounded-full bg-[#071912]">
          <div
            className={`h-full rounded-full transition-all ${
              spendingPercentage > 100
                ? 'bg-red-500'
                : 'bg-emerald-500'
            }`}
            style={{
              width: `${Math.min(spendingPercentage, 100)}%`,
            }}
          />
        </div>

        <div className="mt-2 flex justify-between text-xs text-gray-500">
          <span>
            {Math.round(spendingPercentage)}% used
          </span>

          <span>
            {formatMoney(budget, currency)} limit
          </span>
        </div>

        <form
          autoComplete="off"
          noValidate
          onSubmit={handleSaveBudget}
          className="mt-6 space-y-3"
        >
          <label className="block text-xs text-gray-400">
            Set daily spending limit
          </label>

          <input
            autoComplete="off"
            type="number"
            min="0"
            step="0.01"
            value={budgetInput}
            onChange={(event) => {
              setBudgetInput(event.target.value)
              setBudgetError('')
            }}
            placeholder="Enter your daily budget"
            className={inputStyle}
          />

          {budgetError && (
            <p className="text-sm text-red-400">
              {budgetError}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-500 p-3 font-semibold text-[#071912] transition hover:bg-emerald-400"
          >
            Save Daily Budget
          </button>
        </form>
      </section>

      {/* QUICK ACTIONS */}
      <section>
        <h2 className="mb-4 text-lg font-bold text-white">
          Quick actions
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => openTransactionModal('expense')}
            className="flex items-center gap-3 rounded-2xl bg-emerald-500 p-4 text-left font-semibold text-[#071912] transition hover:bg-emerald-400"
          >
            <Plus size={22} />
            <span>Log spend</span>
          </button>

          <button
            type="button"
            onClick={() => openTransactionModal('income')}
            className="flex items-center gap-3 rounded-2xl border border-emerald-800 bg-[#0f291e] p-4 text-left font-semibold text-white transition hover:border-emerald-500"
          >
            <TrendingUp
              className="text-emerald-400"
              size={22}
            />
            <span>Log income</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTaskError('')
              setModal('task')
            }}
            disabled={tasks.length >= 3}
            className="flex items-center gap-3 rounded-2xl border border-emerald-800 bg-[#0f291e] p-4 text-left font-semibold text-white transition hover:border-emerald-500 disabled:opacity-40"
          >
            <CheckCircle2
              className="text-emerald-400"
              size={22}
            />
            <span>Add money task</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setSalaryError('')
            setNewGoalError('')
            setModal('payday')
          }}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-emerald-800 bg-[#0f291e] p-4 text-left font-semibold text-white transition hover:border-emerald-500"
        >
          <Banknote
            className="text-emerald-400"
            size={22}
          />
          <span>Payday planner</span>
        </button>
      </section>

      {/* DAILY SUMMARY */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={cardStyle}>
          <TrendingUp
            className="text-emerald-400"
            size={22}
          />

          <p className="mt-4 text-sm text-gray-400">
            Income today
          </p>

          <h3 className="mt-1 text-xl font-bold text-white">
            {formatMoney(income, currency)}
          </h3>
        </div>

        <div className={cardStyle}>
          <TrendingDown
            className="text-red-400"
            size={22}
          />

          <p className="mt-4 text-sm text-gray-400">
            Expenses today
          </p>

          <h3 className="mt-1 text-xl font-bold text-white">
            {formatMoney(expenses, currency)}
          </h3>
        </div>

        <div className={cardStyle}>
          <PiggyBank
            className="text-emerald-400"
            size={22}
          />

          <p className="mt-4 text-sm text-gray-400">
            Net today
          </p>

          <h3 className="mt-1 text-xl font-bold text-white">
            {formatMoney(income - expenses, currency)}
          </h3>
        </div>
      </section>

      {/* DAILY TASKS */}
      <section className={cardStyle}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-white">
              Top 3 money tasks
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              {completedTasks} of 3 tasks completed
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setTaskError('')
              setModal('task')
            }}
            disabled={tasks.length >= 3}
            className="flex items-center gap-1 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-40"
          >
            <Plus size={16} />
            Add task
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {tasks.length === 0 && (
            <p className="py-4 text-center text-sm text-gray-500">
              No tasks yet. Add your first money task.
            </p>
          )}

          {tasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-[#071912] p-3"
            >
              <button
                type="button"
                onClick={() =>
                  toggleTask(selectedDate, task.id)
                }
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                {task.completed ? (
                  <CheckCircle2
                    className="shrink-0 text-emerald-400"
                    size={20}
                  />
                ) : (
                  <Circle
                    className="shrink-0 text-gray-500"
                    size={20}
                  />
                )}

                <span
                  className={`text-sm ${
                    task.completed
                      ? 'text-gray-500 line-through'
                      : 'text-white'
                  }`}
                >
                  {task.title}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  deleteTask(selectedDate, task.id)
                }
                className="text-gray-500 hover:text-red-400"
                aria-label="Delete task"
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* DAILY TRANSACTIONS */}
      <section className={cardStyle}>
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-white">
            Daily activity
          </h2>

          <span className="text-xs text-gray-400">
            {transactions.length} transactions
          </span>
        </div>

        <div className="mt-5 space-y-3">
          {transactions.length === 0 && (
            <p className="py-5 text-center text-sm text-gray-500">
              No transactions recorded for this day.
            </p>
          )}

          {transactions.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 border-b border-emerald-900/50 pb-3 last:border-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="rounded-xl bg-emerald-500/10 p-3">
                  <Wallet
                    size={19}
                    className="text-emerald-400"
                  />
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">
                    {item.title}
                  </p>

                  <p className="text-xs text-gray-500">
                    {item.category}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <span
                  className={`text-sm font-semibold ${
                    item.type === 'income'
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }`}
                >
                  {item.type === 'income' ? '+' : '-'}
                  {formatMoney(item.amount, currency)}
                </span>

                <button
                  type="button"
                  onClick={() => deleteTransaction(item.id)}
                  className="text-gray-500 hover:text-red-400"
                  aria-label="Delete transaction"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* DAILY CHECK-IN */}
      <section className={cardStyle}>
        <h2 className="font-bold text-white">
          Daily money check-in
        </h2>

        <p className="mt-2 text-sm text-gray-400">
          Did I stick to my budget today?
        </p>

        <div className="mt-4 flex gap-3">
          {[true, false].map((answer) => (
            <button
              type="button"
              key={String(answer)}
              onClick={() => handleCheckIn(answer)}
              className={`flex-1 rounded-xl border p-3 text-sm font-medium ${
                checkIn.stuckToBudget === answer
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                  : 'border-emerald-900 text-gray-400'
              }`}
            >
              {answer ? 'Yes, I did!' : 'Not today'}
            </button>
          ))}
        </div>

        <div className="mt-6">
          <p className="text-sm text-gray-400">
            How do you feel about your money today?
          </p>

          <div className="mt-4 flex flex-wrap justify-between gap-2">
            {MOODS.map((mood) => (
              <button
                type="button"
                key={mood.label}
                onClick={() => handleMood(mood.label)}
                className={`flex flex-1 flex-col items-center gap-2 rounded-xl border p-3 ${
                  checkIn.mood === mood.label
                    ? 'border-emerald-500 bg-emerald-500/15'
                    : 'border-emerald-900 bg-[#071912]'
                }`}
              >
                <span className="text-2xl">
                  {mood.emoji}
                </span>

                <span className="text-xs text-gray-400">
                  {mood.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* MODALS */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal()
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-emerald-800 bg-[#0f291e] p-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {modal === 'transaction' && 'Add transaction'}
                {modal === 'task' && 'Add money task'}
                {modal === 'payday' && 'Payday planner'}
              </h2>

              <button
                type="button"
                onClick={closeModal}
                className="text-gray-400 hover:text-white"
                aria-label="Close modal"
              >
                <X size={21} />
              </button>
            </div>

            {/* TRANSACTION FORM */}
            {modal === 'transaction' && (
              <form
                autoComplete="off"
                noValidate
                onSubmit={handleTransactionSubmit}
                className="space-y-4"
              >
                <div className="grid grid-cols-2 gap-2">
                  {['expense', 'income'].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() =>
                        setTransactionForm((previous) => ({
                          ...previous,
                          type,
                          category:
                            type === 'income' ? 'Other' : 'Food',
                        }))
                      }
                      className={`rounded-xl p-3 text-sm font-semibold capitalize ${
                        transactionForm.type === type
                          ? 'bg-emerald-500 text-[#071912]'
                          : 'bg-[#071912] text-gray-400'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <input
                  autoComplete="off"
                  maxLength={80}
                  placeholder="Transaction title (optional)"
                  value={transactionForm.title}
                  onChange={(event) =>
                    setTransactionForm((previous) => ({
                      ...previous,
                      title: event.target.value,
                    }))
                  }
                  className={inputStyle}
                />

                <input
                  autoComplete="off"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Amount"
                  value={transactionForm.amount}
                  onChange={(event) =>
                    setTransactionForm((previous) => ({
                      ...previous,
                      amount: event.target.value,
                    }))
                  }
                  className={inputStyle}
                />

                <select
                  value={transactionForm.category}
                  onChange={(event) =>
                    setTransactionForm((previous) => ({
                      ...previous,
                      category: event.target.value,
                    }))
                  }
                  className={inputStyle}
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}

                  {transactionForm.type === 'income' && (
                    <option value="Salary">Salary</option>
                  )}
                </select>

                {transactionError && (
                  <p className="text-sm text-red-400">
                    {transactionError}
                  </p>
                )}

                <div className="flex gap-3">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-emerald-500 p-3 font-bold text-[#071912] hover:bg-emerald-400"
                  >
                    Save transaction
                  </button>

                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-xl border border-emerald-800 px-5 py-3 text-gray-300"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* TASK FORM */}
            {modal === 'task' && (
              <form
                autoComplete="off"
                noValidate
                onSubmit={handleAddTask}
                className="space-y-4"
              >
                <p className="text-sm text-gray-400">
                  Add up to 3 tasks to improve your financial habits.
                </p>

                <input
                  autoComplete="off"
                  maxLength={100}
                  placeholder="Example: Review today's expenses"
                  value={taskTitle}
                  onChange={(event) => {
                    setTaskTitle(event.target.value)
                    setTaskError('')
                  }}
                  className={inputStyle}
                />

                <p className="text-xs text-gray-500">
                  {tasks.length}/3 tasks used
                </p>

                {taskError && (
                  <p className="text-sm text-red-400">
                    {taskError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={tasks.length >= 3}
                  className="w-full rounded-xl bg-emerald-500 p-3 font-bold text-[#071912] disabled:opacity-40"
                >
                  Add task
                </button>
              </form>
            )}

            {/* PAYDAY FORM */}
            {modal === 'payday' && (
              <form
                autoComplete="off"
                noValidate
                onSubmit={handlePayday}
                className="space-y-5"
              >
                <p className="text-sm text-gray-400">
                  Enter your salary. Your monthly EMI is reserved first, then the remaining salary is divided using your 50/30/20 plan.
                </p>

                <input
                  autoComplete="off"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Monthly salary"
                  value={salary}
                  onChange={(event) => {
                    setSalary(event.target.value)
                    setSalaryError('')
                  }}
                  className={inputStyle}
                />

                {/* EMI RESERVE */}
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-amber-300">
                      Monthly EMI reserve
                    </span>

                    <span className="font-bold text-white">
                      {formatMoney(monthlyEmiReserve, currency)}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-gray-400">
                    Reserved before calculating your salary allocations.
                  </p>
                </div>

                {/* REMAINING SALARY */}
                <div className="rounded-xl bg-[#071912] p-4">
                  <p className="text-xs text-gray-400">
                    Salary available after EMI
                  </p>

                  <p className="mt-1 text-2xl font-bold text-emerald-400">
                    {formatMoney(salaryAfterEmi, currency)}
                  </p>
                </div>

                {/* 50/30/20 ALLOCATION */}
                {[
                  {
                    key: 'needs',
                    label: 'Needs',
                    color: 'text-blue-400',
                  },
                  {
                    key: 'wants',
                    label: 'Wants',
                    color: 'text-amber-400',
                  },
                  {
                    key: 'savings',
                    label: 'Savings',
                    color: 'text-emerald-400',
                  },
                ].map((item) => (
                  <div key={item.key}>
                    <div className="mb-2 flex justify-between">
                      <label
                        className={`text-sm font-semibold ${item.color}`}
                      >
                        {item.label}
                      </label>

                      <span className="text-sm text-white">
                        {formatMoney(
                          allocationAmounts[item.key],
                          currency
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        autoComplete="off"
                        type="number"
                        min="0"
                        max="100"
                        value={percentages[item.key]}
                        onChange={(event) =>
                          setPercentages((previous) => ({
                            ...previous,
                            [item.key]: Number(event.target.value),
                          }))
                        }
                        className={inputStyle}
                      />

                      <span className="text-gray-400">%</span>
                    </div>
                  </div>
                ))}

                <div
                  className={`rounded-xl p-3 text-sm ${
                    totalPercent === 100
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : 'bg-red-500/10 text-red-400'
                  }`}
                >
                  Total allocation: {totalPercent}%

                  {totalPercent !== 100 &&
                    ' — Must equal 100%'}
                </div>

                {/* SAVINGS GOALS */}
                <div className="border-t border-emerald-900 pt-5">
                  <div className="flex items-center gap-2">
                    <Target
                      size={20}
                      className="text-emerald-400"
                    />

                    <h3 className="font-bold text-white">
                      My savings goals
                    </h3>
                  </div>

                  <p className="mt-1 text-xs text-gray-400">
                    Create a goal, set its target amount, and add money to your existing goals.
                  </p>

                  {/* CREATE NEW GOAL */}
                  <div className="mt-4 rounded-xl border border-emerald-800 bg-[#071912] p-4">
                    <h4 className="flex items-center gap-2 font-semibold text-white">
                      <Plus size={17} className="text-emerald-400" />
                      Create a new goal
                    </h4>

                    <div className="mt-3 space-y-3">
                      <input
                        autoComplete="off"
                        type="text"
                        maxLength={60}
                        placeholder="Goal name (e.g. Emergency Fund)"
                        value={goalTitle}
                        onChange={(event) => {
                          setGoalTitle(event.target.value)
                          setNewGoalError('')
                        }}
                        className={inputStyle}
                      />

                      <input
                        autoComplete="off"
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="Target amount"
                        value={goalTargetAmount}
                        onChange={(event) => {
                          setGoalTargetAmount(event.target.value)
                          setNewGoalError('')
                        }}
                        className={inputStyle}
                      />

                      <input
                        autoComplete="off"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Already saved (optional)"
                        value={goalInitialAmount}
                        onChange={(event) => {
                          setGoalInitialAmount(event.target.value)
                          setNewGoalError('')
                        }}
                        className={inputStyle}
                      />

                      {newGoalError && (
                        <p className="text-sm text-red-400">
                          {newGoalError}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={handleCreateSavingsGoal}
                        className="w-full rounded-lg bg-emerald-500 px-3 py-3 text-sm font-semibold text-[#071912] transition hover:bg-emerald-400"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Plus size={16} />
                          Create Savings Goal
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* EXISTING GOALS */}
                  {savingsGoals.length === 0 ? (
                    <div className="mt-4 rounded-xl bg-[#071912] p-4 text-center">
                      <PiggyBank
                        size={28}
                        className="mx-auto text-emerald-400"
                      />

                      <p className="mt-2 text-sm text-white">
                        No savings goals yet.
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Create your first goal using the form above.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {savingsGoals.map((goal) => {
                        const target = Number(goal.targetAmount || 0)
                        const saved = Number(goal.savedAmount || 0)
                        const remainingGoal = Math.max(0, target - saved)
                        const progress = target > 0
                          ? Math.min((saved / target) * 100, 100)
                          : 0

                        return (
                          <div
                            key={goal.id}
                            className="rounded-xl border border-emerald-900 bg-[#071912] p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-semibold text-white">
                                  {goal.title || goal.name || 'Savings goal'}
                                </p>

                                <p className="mt-1 text-xs text-gray-400">
                                  Saved {formatMoney(saved, currency)} of {formatMoney(target, currency)}
                                </p>
                              </div>

                              <span className="shrink-0 text-sm font-semibold text-emerald-400">
                                {Math.round(progress)}%
                              </span>
                            </div>

                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#0f291e]">
                              <div
                                className="h-full rounded-full bg-emerald-500 transition-all"
                                style={{ width: `${progress}%` }}
                              />
                            </div>

                            <p className="mt-2 text-xs text-gray-500">
                              {remainingGoal > 0
                                ? `${formatMoney(remainingGoal, currency)} left to reach your goal`
                                : 'Goal completed!'}
                            </p>

                            {remainingGoal > 0 && (
                              <div className="mt-4 space-y-2">
                                <input
                                  autoComplete="off"
                                  type="number"
                                  min="0.01"
                                  max={remainingGoal}
                                  step="0.01"
                                  placeholder="Contribution amount"
                                  value={goalAllocations[goal.id] || ''}
                                  onChange={(event) => {
                                    setGoalAllocations((previous) => ({
                                      ...previous,
                                      [goal.id]: event.target.value,
                                    }))

                                    setGoalErrors((previous) => ({
                                      ...previous,
                                      [goal.id]: '',
                                    }))
                                  }}
                                  className={inputStyle}
                                />

                                {goalErrors[goal.id] && (
                                  <p className="text-xs text-red-400">
                                    {goalErrors[goal.id]}
                                  </p>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleGoalContribution(goal)}
                                  className="w-full rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-[#071912] transition hover:bg-emerald-400"
                                >
                                  <span className="inline-flex items-center gap-2">
                                    <Plus size={16} />
                                    Add to this goal
                                  </span>
                                </button>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {savingsGoals.length > 0 && (
                    <div className="mt-4 rounded-xl bg-emerald-500/10 p-3">
                      <div className="flex justify-between text-xs text-gray-400">
                        <span>Total saved across goals</span>
                        <span className="font-semibold text-emerald-400">
                          {formatMoney(totalGoalSaved, currency)}
                        </span>
                      </div>

                      <div className="mt-1 flex justify-between text-xs text-gray-400">
                        <span>Total goal targets</span>
                        <span className="text-white">
                          {formatMoney(totalGoalTarget, currency)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {salaryError && (
                  <p className="text-sm text-red-400">
                    {salaryError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={
                    totalPercent !== 100 ||
                    salaryAmount <= 0 ||
                    salaryAmount < monthlyEmiReserve
                  }
                  className="w-full rounded-xl bg-emerald-500 p-3 font-bold text-[#071912] disabled:opacity-40"
                >
                  Apply salary to income
                </button>

                <p className="text-center text-xs text-gray-500">
                  Creating a goal saves it to your app. Adding money updates its saved amount; it does not make a real bank transfer.
                </p>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
