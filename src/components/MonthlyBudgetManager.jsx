
import { useMemo, useState } from 'react'
import {
  Wallet,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react'

import { useFinance } from '../context/FinanceContext'

// GET CURRENT MONTH
const getCurrentMonth = () => {
  const now = new Date()

  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}`
}

// FORMAT CURRENCY
const formatMoney = (amount, currency = 'INR') => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0)
}

// GET BUDGET AMOUNT
const getBudgetAmount = (value) => {
  const amount =
    typeof value === 'object' && value !== null
      ? value.amount ?? value.limit ?? 0
      : value

  const number = Number(amount)

  return Number.isFinite(number) && number > 0 ? number : 0
}

// MONTHLY BUDGET MANAGER
function MonthlyBudgetManager({
  selectedMonth = '',
}) {
  const {
    data,
    setCategoryBudget,
    deleteCategoryBudget,
  } = useFinance()

  const [category, setCategory] = useState('')
  const [amount, setAmount] = useState('')
  const [editingCategory, setEditingCategory] = useState(null)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')

  const currency = data?.currency || 'INR'
  const transactions = data?.transactions || []
  const categoryBudgets = data?.categoryBudgets || {}

  const currentMonth = selectedMonth || getCurrentMonth()

  // MONTHLY SPENDING
  const monthlySpending = useMemo(() => {
    const spending = {}

    transactions.forEach((transaction) => {
      const type = String(transaction.type || '').toLowerCase()

      if (
        type !== 'expense' ||
        String(transaction.date || '').slice(0, 7) !== currentMonth
      ) {
        return
      }

      const name =
        String(transaction.category || 'Other').trim() || 'Other'

      const transactionAmount = Number(transaction.amount || 0)

      if (!Number.isFinite(transactionAmount) || transactionAmount <= 0) {
        return
      }

      spending[name] =
        (spending[name] || 0) + transactionAmount
    })

    return spending
  }, [transactions, currentMonth])

  // CATEGORY BUDGETS
  const budgets = useMemo(() => {
    return Object.entries(categoryBudgets)
      .filter(([name]) => name !== 'Loan EMI')
      .map(([name, value]) => {
        const budget = getBudgetAmount(value)
        const spent = monthlySpending[name] || 0

        return {
          name,
          budget,
          spent,
          remaining: budget - spent,
          percentage: budget > 0
            ? (spent / budget) * 100
            : 0,
        }
      })
      .filter((item) => item.budget > 0)
      .sort((a, b) => b.percentage - a.percentage)
  }, [categoryBudgets, monthlySpending])

  // SUMMARY
  const totalBudget = budgets.reduce(
    (sum, item) => sum + item.budget,
    0
  )

  const totalSpent = budgets.reduce(
    (sum, item) => sum + item.spent,
    0
  )

  const totalRemaining = totalBudget - totalSpent

  // SHOW MESSAGE
  const showMessage = (text, type = 'success') => {
    setMessage(text)
    setMessageType(type)
  }

  // RESET FORM
  const resetForm = () => {
    setCategory('')
    setAmount('')
    setEditingCategory(null)
    setMessage('')
  }

  // ADD / UPDATE BUDGET
  const handleSubmit = (event) => {
    event.preventDefault()

    const cleanCategory = category.trim()
    const budgetAmount = Number(amount)

    if (!cleanCategory) {
      showMessage('Please enter a category name.', 'error')
      return
    }

    if (cleanCategory.toLowerCase() === 'loan emi') {
      showMessage(
        'Loan EMI budget is managed automatically.',
        'error'
      )
      return
    }

    if (!Number.isFinite(budgetAmount) || budgetAmount <= 0) {
      showMessage('Please enter a valid budget amount.', 'error')
      return
    }

    // PREVENT DUPLICATE CATEGORY
    if (
      !editingCategory &&
      Object.keys(categoryBudgets).some(
        (name) => name.toLowerCase() === cleanCategory.toLowerCase()
      )
    ) {
      showMessage(
        'A budget already exists for this category.',
        'error'
      )
      return
    }

    const success = setCategoryBudget(
      editingCategory || cleanCategory,
      budgetAmount
    )

    if (!success) {
      showMessage('Unable to save this budget.', 'error')
      return
    }

    resetForm()
    showMessage(
      editingCategory
        ? 'Budget updated successfully.'
        : 'Budget added successfully.',
      'success'
    )
  }

  // EDIT BUDGET
  const handleEdit = (item) => {
    setCategory(item.name)
    setAmount(String(item.budget))
    setEditingCategory(item.name)
    setMessage('')
  }

  // CANCEL EDIT
  const handleCancelEdit = () => {
    resetForm()
  }

  // DELETE BUDGET
  const handleDelete = (name) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete the ${name} budget?`
    )

    if (!confirmed) return

    const success = deleteCategoryBudget(name)

    if (!success) {
      showMessage('Unable to delete this budget.', 'error')
      return
    }

    if (editingCategory === name) {
      resetForm()
    }

    showMessage('Budget deleted successfully.', 'success')
  }

  // PROGRESS COLOR
  const getProgressColor = (percentage) => {
    if (percentage >= 100) return 'bg-red-500'
    if (percentage >= 80) return 'bg-yellow-500'
    return 'bg-emerald-500'
  }

  const monthLabel = new Date(
    Number(currentMonth.slice(0, 4)),
    Number(currentMonth.slice(5, 7)) - 1,
    1
  ).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="space-y-6 rounded-2xl border border-white/10 bg-slate-900 p-5 text-white shadow-lg">

      {/* HEADER */}
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-500/10 p-3">
          <Wallet className="h-6 w-6 text-emerald-400" />
        </div>

        <div>
          <h2 className="text-xl font-bold">
            Monthly Budget Manager
          </h2>

          <p className="text-sm text-slate-400">
            Set category limits and track your spending
          </p>

          <p className="mt-1 text-xs text-emerald-400">
            Showing {monthLabel}
          </p>
        </div>
      </div>

      {/* SUMMARY */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

        <div className="rounded-xl bg-slate-800 p-4">
          <p className="text-sm text-slate-400">
            Total Budget
          </p>

          <p className="mt-2 text-xl font-bold">
            {formatMoney(totalBudget, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-800 p-4">
          <p className="text-sm text-slate-400">
            Total Spent
          </p>

          <p className="mt-2 text-xl font-bold text-orange-400">
            {formatMoney(totalSpent, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-800 p-4">
          <p className="text-sm text-slate-400">
            {totalRemaining >= 0
              ? 'Remaining'
              : 'Over Budget'}
          </p>

          <p
            className={`mt-2 text-xl font-bold ${
              totalRemaining < 0
                ? 'text-red-400'
                : 'text-emerald-400'
            }`}
          >
            {formatMoney(Math.abs(totalRemaining), currency)}
          </p>
        </div>
      </div>

      {/* ADD / EDIT FORM */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-white/10 bg-slate-800/70 p-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">
            {editingCategory
              ? 'Edit Budget'
              : 'Add Category Budget'}
          </h3>

          {editingCategory && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white"
              title="Cancel editing"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Category Name
            </label>

            <input
              type="text"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="Example: Food, Travel, Shopping"
              disabled={Boolean(editingCategory)}
              className="w-full rounded-lg border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Monthly Budget ({currency})
            </label>

            <input
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Enter budget amount"
              className="w-full rounded-lg border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white transition hover:bg-emerald-500"
        >
          {editingCategory
            ? <Pencil size={18} />
            : <Plus size={18} />}

          {editingCategory
            ? 'Update Budget'
            : 'Add Budget'}
        </button>

        {message && (
          <p
            className={`text-sm ${
              messageType === 'error'
                ? 'text-red-400'
                : 'text-emerald-400'
            }`}
          >
            {message}
          </p>
        )}
      </form>

      {/* BUDGET LIST */}
      <div className="space-y-4">
        <h3 className="font-semibold">
          Category Budgets
        </h3>

        {budgets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/20 p-6 text-center">
            <Wallet className="mx-auto mb-3 h-8 w-8 text-slate-500" />

            <p className="font-medium text-slate-300">
              No category budgets yet
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Add your first monthly category budget above.
            </p>
          </div>
        ) : (
          budgets.map((item) => {
            const overBudget = item.percentage >= 100

            const nearLimit =
              item.percentage >= 80 &&
              item.percentage < 100

            return (
              <div
                key={item.name}
                className="space-y-3 rounded-xl border border-white/10 bg-slate-800 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold">
                      {item.name}
                    </h4>

                    <p className="mt-1 text-sm text-slate-400">
                      {formatMoney(item.spent, currency)} spent of{' '}
                      {formatMoney(item.budget, currency)}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="rounded-lg p-2 text-blue-400 hover:bg-slate-700"
                      title="Edit budget"
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.name)}
                      className="rounded-lg p-2 text-red-400 hover:bg-slate-700"
                      title="Delete budget"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>

                {/* PROGRESS BAR */}
                <div className="h-3 overflow-hidden rounded-full bg-slate-700">
                  <div
                    className={`h-full rounded-full transition-all ${getProgressColor(
                      item.percentage
                    )}`}
                    style={{
                      width: `${Math.min(
                        Math.max(item.percentage, 0),
                        100
                      )}%`,
                    }}
                  />
                </div>

                {/* BUDGET DETAILS */}
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <span className="text-slate-400">
                    {item.percentage.toFixed(1)}% used
                  </span>

                  <span
                    className={
                      item.remaining < 0
                        ? 'font-semibold text-red-400'
                        : 'text-emerald-400'
                    }
                  >
                    {item.remaining < 0
                      ? `${formatMoney(
                          Math.abs(item.remaining),
                          currency
                        )} over budget`
                      : `${formatMoney(
                          item.remaining,
                          currency
                        )} remaining`}
                  </span>
                </div>

                {/* ALERTS */}
                {overBudget && (
                  <div className="flex items-center gap-2 text-sm text-red-400">
                    <AlertTriangle size={16} />
                    You have exceeded this category budget.
                  </div>
                )}

                {nearLimit && (
                  <div className="flex items-center gap-2 text-sm text-yellow-400">
                    <AlertTriangle size={16} />
                    You are close to reaching this budget limit.
                  </div>
                )}

                {!overBudget && !nearLimit && (
                  <div className="flex items-center gap-2 text-sm text-emerald-400">
                    <CheckCircle2 size={16} />
                    Spending is within your budget.
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* FOOTER */}
      <p className="text-xs text-slate-500">
        Spending is calculated from expense transactions for the
        selected calendar month. Loan EMI is managed separately.
      </p>
    </div>
  )
}

export default MonthlyBudgetManager
