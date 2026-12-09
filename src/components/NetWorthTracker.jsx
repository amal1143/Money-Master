import { useState } from 'react'
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Trash2,
  Landmark,
  PiggyBank,
  Target,
  Pencil,
  X,
  Save,
  AlertCircle,
} from 'lucide-react'
import { useFinance } from '../context/FinanceContext'

const formatMoney = (amount, currency = 'INR') => {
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
  return `${sign}${symbols[currency] || '₹'}${Math.abs(num).toLocaleString(
    'en-IN',
    { maximumFractionDigits: 2 }
  )}`
}

const getEstimatedDate = (months) => {
  if (!Number.isFinite(months) || months <= 0) return null
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  return date.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  })
}

const getProgress = (current, target) => {
  if (target <= 0) return 0
  return Math.min(100, Math.max(0, (current / target) * 100))
}

function SummaryCard({ title, amount, currency, icon: Icon, color, negative = false }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-[#f8faf9] p-4">
      <div className={`mb-2 flex items-center gap-2 ${color}`}>
        <Icon size={17} />
        <span className="text-xs font-medium text-gray-600">{title}</span>
      </div>
      <p
        className={`text-lg font-semibold ${
          negative ? 'text-red-600' : 'text-[#1f2937]'
        }`}
      >
        {formatMoney(amount, currency)}
      </p>
    </div>
  )
}

function FinancialItemCard({ item, currency, type, onEdit, onDelete }) {
  const isAsset = type === 'assets'

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-[#f8faf9] p-3">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-[#1f2937]">
          {item.name}
        </p>
        <p
          className={`mt-0.5 text-xs font-medium ${
            isAsset ? 'text-lime-700' : 'text-red-600'
          }`}
        >
          {formatMoney(item.amount, currency)}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onEdit(type, item)}
          className="rounded-lg p-2 text-gray-500 hover:bg-white hover:text-[#133326]"
          aria-label={`Edit ${item.name}`}
        >
          <Pencil size={15} />
        </button>

        <button
          type="button"
          onClick={() => onDelete(type, item.id)}
          className="rounded-lg p-2 text-gray-400 hover:bg-white hover:text-red-600"
          aria-label={`Delete ${item.name}`}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  )
}

function SavingsGoalCard({ goal, currency, onUpdate, onDelete }) {
  const initialMonthly = goal.monthlyContribution ?? goal.monthly ?? 0
  const [editing, setEditing] = useState(false)
  const [monthlyContribution, setMonthlyContribution] = useState(
    String(initialMonthly)
  )
  const [targetDate, setTargetDate] = useState(goal.targetDate || '')
  const [error, setError] = useState('')

  const target = Math.max(0, Number(goal.targetAmount ?? goal.target ?? 0))
  const saved = Math.max(0, Number(goal.savedAmount ?? goal.saved ?? 0))
  const remaining = Math.max(0, target - saved)
  const percentage = getProgress(saved, target)
  const completed = target > 0 && saved >= target
  const contribution = Number(initialMonthly)

  const estimatedMonths =
    contribution > 0 && remaining > 0
      ? Math.ceil(remaining / contribution)
      : 0

  const estimatedDate = getEstimatedDate(estimatedMonths)

  const handleSave = () => {
    const amount = Number(monthlyContribution)
    if (
      monthlyContribution.trim() === '' ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      setError('Enter a valid monthly contribution.')
      return
    }

    onUpdate(goal.id, {
      monthlyContribution: amount,
      monthly: amount,
      targetDate,
    })

    setError('')
    setEditing(false)
  }

  const cancelEdit = () => {
    setMonthlyContribution(String(initialMonthly))
    setTargetDate(goal.targetDate || '')
    setError('')
    setEditing(false)
  }

  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="rounded-xl bg-[#a3e635]/30 p-2 text-[#133326]">
            <Target size={18} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#1f2937]">
              {goal.title || goal.name || 'Savings Goal'}
            </p>
            <p className="text-xs text-gray-500">
              Target: {formatMoney(target, currency)}
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium ${
            completed
              ? 'bg-[#a3e635] text-[#133326]'
              : 'bg-[#f3f5f4] text-gray-600'
          }`}
        >
          {completed ? 'Completed' : 'In Progress'}
        </span>
      </div>

      <div>
        <div className="mb-1.5 flex justify-between text-xs">
          <span className="text-gray-500">Goal progress</span>
          <span className="font-semibold text-lime-700">
            {percentage.toFixed(1)}%
          </span>
        </div>

        <div className="h-2.5 overflow-hidden rounded-full bg-[#f3f5f4]">
          <div
            className="h-full rounded-full bg-[#a3e635] transition-all duration-500"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <div className="mt-1.5 flex justify-between gap-2 text-[11px] text-gray-500">
          <span>Saved: {formatMoney(saved, currency)}</span>
          <span>Remaining: {formatMoney(remaining, currency)}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-[#f8faf9] p-3">
          <p className="text-[11px] text-gray-500">Monthly Contribution</p>
          <p className="mt-0.5 text-xs font-semibold text-[#1f2937]">
            {formatMoney(contribution, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-[#f8faf9] p-3">
          <p className="text-[11px] text-gray-500">Target Date</p>
          <p className="mt-0.5 text-xs font-semibold text-[#1f2937]">
            {goal.targetDate || 'Not set'}
          </p>
        </div>
      </div>

      {!completed && estimatedMonths > 0 && (
        <div className="rounded-xl border border-[#a3e635]/50 bg-[#a3e635]/15 p-3">
          <p className="text-xs font-medium text-[#133326]">
            Estimated completion: {estimatedDate}
          </p>
          <p className="mt-0.5 text-[11px] text-gray-600">
            Approximately {estimatedMonths} months remaining
          </p>
        </div>
      )}

      {editing ? (
        <div className="space-y-2.5 rounded-xl bg-[#f3f5f4] p-3">
          <div>
            <label className="mb-1 block text-[11px] text-gray-600">
              Monthly Contribution
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={monthlyContribution}
              onChange={(event) => setMonthlyContribution(event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white p-2 text-xs text-[#1f2937] outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-gray-600">
              Target Date
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(event) => setTargetDate(event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white p-2 text-xs text-[#1f2937] outline-none"
            />
          </div>

          {error && (
            <p className="flex items-center gap-1 text-xs text-red-600">
              <AlertCircle size={13} />
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1 rounded-xl bg-[#133326] px-3 py-2 text-xs font-medium text-[#a3e635]"
            >
              <Save size={13} />
              Save Changes
            </button>

            <button
              type="button"
              onClick={cancelEdit}
              className="flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs text-[#1f2937]"
            >
              <X size={13} />
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex items-center gap-1 rounded-xl bg-[#f3f5f4] px-3 py-2 text-xs font-medium text-[#1f2937] hover:bg-gray-200/70"
          >
            <Pencil size={13} />
            Edit Goal Plan
          </button>

          <button
            type="button"
            onClick={() => onDelete(goal.id)}
            className="flex items-center gap-1 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-100"
          >
            <Trash2 size={13} />
            Delete Goal
          </button>
        </div>
      )}
    </div>
  )
}

export default function NetWorthTracker() {
  const {
    data,
    setFinancialItems,
    deleteLoanEmi,
    updateSavingsGoal,
    deleteSavingsGoal,
  } = useFinance()

  const [activeForm, setActiveForm] = useState(null)
  const [editingItem, setEditingItem] = useState(null)
  const [itemName, setItemName] = useState('')
  const [itemAmount, setItemAmount] = useState('')
  const [formError, setFormError] = useState('')

  const assets = Array.isArray(data?.assets) ? data.assets : []
  const liabilities = Array.isArray(data?.liabilities) ? data.liabilities : []
  const loans = Array.isArray(data?.loans) ? data.loans : []
  const savingsGoals = Array.isArray(data?.savingsGoals)
    ? data.savingsGoals
    : []
  const currency = data?.currency || 'INR'

  const totalAssets = assets.reduce(
    (total, item) => total + Math.max(0, Number(item.amount || 0)),
    0
  )

  const totalOtherLiabilities = liabilities.reduce(
    (total, item) => total + Math.max(0, Number(item.amount || 0)),
    0
  )

  const totalDebts =
    loans.length > 0
      ? loans.reduce(
          (total, loan) =>
            total + Math.max(0, Number(loan.remainingBalance || 0)),
          0
        )
      : (data?.debts || []).reduce(
          (total, debt) => total + Math.max(0, Number(debt.amount || 0)),
          0
        )

  const totalLiabilities = totalOtherLiabilities + totalDebts
  const netWorth = totalAssets - totalLiabilities

  const totalGoalTarget = savingsGoals.reduce(
    (sum, goal) =>
      sum + Math.max(0, Number(goal.targetAmount ?? goal.target ?? 0)),
    0
  )

  const totalGoalSaved = savingsGoals.reduce(
    (sum, goal) =>
      sum + Math.max(0, Number(goal.savedAmount ?? goal.saved ?? 0)),
    0
  )

  const completedGoals = savingsGoals.filter((goal) => {
    const t = Number(goal.targetAmount ?? goal.target ?? 0)
    const s = Number(goal.savedAmount ?? goal.saved ?? 0)
    return t > 0 && s >= t
  }).length

  const overallGoalProgress = getProgress(totalGoalSaved, totalGoalTarget)

  const resetForm = () => {
    setItemName('')
    setItemAmount('')
    setActiveForm(null)
    setEditingItem(null)
    setFormError('')
  }

  const openAddForm = (type) => {
    setItemName('')
    setItemAmount('')
    setEditingItem(null)
    setFormError('')
    setActiveForm(type)
  }

  const openEditForm = (type, item) => {
    setItemName(item.name || '')
    setItemAmount(String(item.amount ?? ''))
    setEditingItem(item)
    setFormError('')
    setActiveForm(type)
  }

  const handleSaveItem = (event) => {
    event.preventDefault()
    const name = itemName.trim()
    const amount = Number(itemAmount)

    if (!name) {
      setFormError('Please enter a name.')
      return
    }
    if (itemAmount.trim() === '' || !Number.isFinite(amount) || amount <= 0) {
      setFormError('Enter an amount greater than zero.')
      return
    }

    const type = activeForm
    if (type !== 'assets' && type !== 'liabilities') {
      setFormError('Invalid financial item type.')
      return
    }

    const currentItems = Array.isArray(data?.[type]) ? data[type] : []
    const updatedItems = editingItem
      ? currentItems.map((item) =>
          item.id === editingItem.id ? { ...item, name, amount } : item
        )
      : [
          ...currentItems,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            name,
            amount,
          },
        ]

    setFinancialItems(type, updatedItems)
    resetForm()
  }

  const handleDeleteItem = (type, id) => {
    const updatedItems = (data?.[type] || []).filter(
      (entry) => entry.id !== id
    )
    setFinancialItems(type, updatedItems)
  }

  return (
    <section className="space-y-4 rounded-3xl border border-gray-200 bg-white p-4 text-[#1f2937] shadow-2xs">
      <div>
        <div className="flex items-center gap-2">
          <Wallet className="text-lime-700" size={20} />
          <h2 className="text-lg font-semibold">Net Worth Tracker</h2>
        </div>
        <p className="mt-0.5 text-xs text-gray-500">
          Track your assets, liabilities, savings goals and loans.
        </p>
      </div>

      <div className="rounded-3xl bg-[#a3e635] p-5 text-[#133326]">
        <p className="text-xs font-medium">Your Net Worth</p>
        <h3
          className={`mt-1 break-words text-3xl font-semibold ${
            netWorth < 0 ? 'text-red-600' : 'text-[#133326]'
          }`}
        >
          {formatMoney(netWorth, currency)}
        </h3>
        <p className="mt-1 text-[11px] text-[#133326]/75">
          Total assets minus total liabilities and outstanding loans.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard
          title="Assets"
          amount={totalAssets}
          currency={currency}
          icon={TrendingUp}
          color="text-lime-700"
        />
        <SummaryCard
          title="Liabilities"
          amount={totalLiabilities}
          currency={currency}
          icon={TrendingDown}
          color="text-red-600"
          negative={totalLiabilities > 0}
        />
        <SummaryCard
          title="Outstanding Loans"
          amount={totalDebts}
          currency={currency}
          icon={Landmark}
          color="text-amber-600"
        />
      </div>

      <div className="space-y-3 rounded-2xl border border-gray-200 bg-[#f8faf9] p-4">
        <div className="flex items-center gap-2">
          <Target className="text-lime-700" size={19} />
          <div>
            <h3 className="text-sm font-semibold">Savings Goals Dashboard</h3>
            <p className="text-[11px] text-gray-500">
              Track your savings progress and target dates.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-white p-3 border border-gray-100">
            <p className="text-[10px] text-gray-500">Total Target</p>
            <p className="mt-0.5 text-xs font-semibold">
              {formatMoney(totalGoalTarget, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-white p-3 border border-gray-100">
            <p className="text-[10px] text-gray-500">Total Saved</p>
            <p className="mt-0.5 text-xs font-semibold text-lime-700">
              {formatMoney(totalGoalSaved, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-white p-3 border border-gray-100">
            <p className="text-[10px] text-gray-500">Completed</p>
            <p className="mt-0.5 text-xs font-semibold">
              {completedGoals} / {savingsGoals.length}
            </p>
          </div>
        </div>

        {totalGoalTarget > 0 && (
          <div>
            <div className="mb-1 flex justify-between text-[11px] text-gray-500">
              <span>Overall savings progress</span>
              <span>{overallGoalProgress.toFixed(1)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full rounded-full bg-[#a3e635] transition-all"
                style={{ width: `${overallGoalProgress}%` }}
              />
            </div>
          </div>
        )}

        {savingsGoals.length === 0 ? (
          <div className="rounded-xl bg-white p-4 text-center">
            <PiggyBank className="mx-auto mb-1.5 text-gray-400" size={24} />
            <p className="text-xs font-medium">No savings goals created yet.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {savingsGoals.map((goal) => (
              <SavingsGoalCard
                key={goal.id}
                goal={goal}
                currency={currency}
                onUpdate={updateSavingsGoal}
                onDelete={deleteSavingsGoal}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => openAddForm('assets')}
          className="flex items-center gap-1.5 rounded-xl bg-[#133326] px-4 py-2 text-xs font-medium text-[#a3e635]"
        >
          <Plus size={15} />
          Add Asset
        </button>

        <button
          type="button"
          onClick={() => openAddForm('liabilities')}
          className="flex items-center gap-1.5 rounded-xl bg-red-50 px-4 py-2 text-xs font-medium text-red-600"
        >
          <Plus size={15} />
          Add Liability
        </button>
      </div>

      {activeForm && (
        <form
          onSubmit={handleSaveItem}
          className="space-y-3 rounded-2xl border border-gray-200 bg-[#f3f5f4] p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold">
              {editingItem ? 'Edit' : 'Add'}{' '}
              {activeForm === 'assets' ? 'Asset' : 'Liability'}
            </h3>
            <button type="button" onClick={resetForm}>
              <X size={16} />
            </button>
          </div>

          <input
            type="text"
            value={itemName}
            onChange={(e) => {
              setItemName(e.target.value)
              setFormError('')
            }}
            placeholder="Example: Savings Account"
            required
            className="w-full rounded-xl border border-gray-200 bg-white p-2.5 text-xs outline-none"
          />

          <input
            type="number"
            value={itemAmount}
            onChange={(e) => {
              setItemAmount(e.target.value)
              setFormError('')
            }}
            placeholder="Enter amount"
            min="1"
            step="any"
            required
            className="w-full rounded-xl border border-gray-200 bg-white p-2.5 text-xs outline-none"
          />

          {formError && (
            <p className="flex items-center gap-1 text-xs text-red-600">
              <AlertCircle size={13} />
              {formError}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex items-center gap-1 rounded-xl bg-[#133326] px-4 py-2 text-xs font-medium text-[#a3e635]"
            >
              <Save size={14} />
              {editingItem ? 'Update' : 'Save'}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl bg-white px-4 py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          My Assets ({assets.length})
        </h3>
        {assets.length === 0 ? (
          <p className="rounded-xl bg-[#f8faf9] p-3 text-xs text-gray-400">
            No assets added yet.
          </p>
        ) : (
          assets.map((asset) => (
            <FinancialItemCard
              key={asset.id}
              item={asset}
              currency={currency}
              type="assets"
              onEdit={openEditForm}
              onDelete={handleDeleteItem}
            />
          ))
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Other Liabilities ({liabilities.length})
        </h3>
        {liabilities.length === 0 ? (
          <p className="rounded-xl bg-[#f8faf9] p-3 text-xs text-gray-400">
            No other liabilities added.
          </p>
        ) : (
          liabilities.map((item) => (
            <FinancialItemCard
              key={item.id}
              item={item}
              currency={currency}
              type="liabilities"
              onEdit={openEditForm}
              onDelete={handleDeleteItem}
            />
          ))
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Debts / Loans ({loans.length})
        </h3>
        {loans.length === 0 ? (
          <p className="rounded-xl bg-[#f8faf9] p-3 text-xs text-gray-400">
            No outstanding loans.
          </p>
        ) : (
          loans.map((loan) => {
            const totalAmount = Math.max(0, Number(loan.totalAmount || 0))
            const remainingBalance = Math.max(
              0,
              Number(loan.remainingBalance || 0)
            )
            const paidAmount = Math.max(0, totalAmount - remainingBalance)
            const progress = getProgress(paidAmount, totalAmount)
            const emiVal = Number(loan.monthlyEmi ?? loan.emiAmount ?? 0)

            return (
              <div
                key={loan.id}
                className="space-y-2.5 rounded-2xl border border-gray-200 bg-[#f8faf9] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1f2937]">
                      {loan.name || 'Loan'}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-red-600">
                      Remaining: {formatMoney(remainingBalance, currency)}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      EMI: {formatMoney(emiVal, currency)}/mo · Original:{' '}
                      {formatMoney(totalAmount, currency)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteLoanEmi(loan.id)}
                    className="flex items-center gap-1 rounded-xl bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-600"
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>

                <div className="h-1.5 overflow-hidden rounded-full bg-gray-200">
                  <div
                    className="h-full rounded-full bg-[#a3e635]"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}
