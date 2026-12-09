import { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  BarChart3,
  Target,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Landmark,
  Pencil,
  X,
  Save,
  Receipt,
} from 'lucide-react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { useFinance } from '../context/FinanceContext'
import { getLocalDate } from '../utils/dateUtils'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
)

const getMonthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

const getBillMonth = (bill) =>
  bill.monthKey || String(bill.dueDate || bill.date || '').slice(0, 7)

const isLoanBill = (bill) => Boolean(bill.loanId || bill.loanEmiId)

const isVaultTransfer = (tx) =>
  Boolean(
    tx?.goalAllocated ||
      tx?.category === 'Emergency Fund' ||
      tx?.category === 'Gold / Savings'
  )

const getTransactionType = (transaction) =>
  String(transaction?.type || '').toLowerCase()

const getAmount = (value) => {
  const amount = Number(value || 0)
  return Number.isFinite(amount) ? amount : 0
}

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
  const num = getAmount(amount)
  const sign = num < 0 ? '-' : ''
  return `${sign}${symbols[currency] || '₹'}${Math.abs(num).toLocaleString(
    'en-IN',
    { maximumFractionDigits: 0 }
  )}`
}

const formatMonth = (date) =>
  date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })

const getPreviousMonths = (count = 6, referenceDate = new Date()) => {
  const months = []
  for (let i = count - 1; i >= 0; i--) {
    const date = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() - i,
      1
    )
    months.push({
      key: getMonthKey(date),
      label: date.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
      }),
    })
  }
  return months
}

const getBudgetAmount = (value) => {
  if (typeof value === 'object' && value !== null) {
    return getAmount(value.amount ?? value.limit ?? 0)
  }
  return getAmount(value)
}

export default function MonthlyView() {
  const {
    data,
    addLoanEmi,
    deleteLoanEmi,
    ensureLoanEmiBills,
    toggleBillPaid,
    addExtraLoanPayment,
    updateLoan,
    setCategoryBudget,
    addBill,
    updateBill,
    deleteBill,
  } = useFinance()

  const [selectedMonth, setSelectedMonth] = useState(() =>
    getMonthKey(new Date())
  )

  // Loan form
  const [showLoanForm, setShowLoanForm] = useState(false)
  const [editingLoanId, setEditingLoanId] = useState(null)
  const [loanName, setLoanName] = useState('')
  const [loanAmount, setLoanAmount] = useState('')
  const [monthlyEmi, setMonthlyEmi] = useState('3000')
  const [dueDay, setDueDay] = useState('5')
  const [loanMessage, setLoanMessage] = useState('')
  const [extraAmounts, setExtraAmounts] = useState({})

  // Category budget form
  const [budgetCategory, setBudgetCategory] = useState('')
  const [budgetAmount, setBudgetAmount] = useState('')
  const [budgetError, setBudgetError] = useState('')
  const [editingBudgetCategory, setEditingBudgetCategory] = useState(null)

  // Regular bill form
  const [showBillForm, setShowBillForm] = useState(false)
  const [editingBillId, setEditingBillId] = useState(null)
  const [billTitle, setBillTitle] = useState('')
  const [billAmount, setBillAmount] = useState('')
  const [billDueDate, setBillDueDate] = useState('')
  const [billError, setBillError] = useState('')

  const currency = data?.currency || 'INR'
  const transactions = Array.isArray(data?.transactions)
    ? data.transactions
    : []
  const loans = Array.isArray(data?.loans) ? data.loans : []
  const bills = Array.isArray(data?.bills) ? data.bills : []
  const categoryBudgets = data?.categoryBudgets || {}

  const monthDate = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number)
    return new Date(year, month - 1, 1)
  }, [selectedMonth])

  const monthKey = selectedMonth

  useEffect(() => {
    if (typeof ensureLoanEmiBills === 'function') {
      ensureLoanEmiBills(monthKey)
    }
  }, [monthKey])

  const monthlyTransactions = useMemo(
    () =>
      transactions.filter(
        (transaction) => String(transaction.date || '').slice(0, 7) === monthKey
      ),
    [transactions, monthKey]
  )

  const monthlyIncome = monthlyTransactions
    .filter((transaction) => getTransactionType(transaction) === 'income')
    .reduce((total, transaction) => total + getAmount(transaction.amount), 0)

  const monthlyExpenses = monthlyTransactions
    .filter(
      (transaction) =>
        getTransactionType(transaction) === 'expense' &&
        !isVaultTransfer(transaction)
    )
    .reduce((total, transaction) => total + getAmount(transaction.amount), 0)

  const monthlySavings = monthlyIncome - monthlyExpenses
  const savingsRate =
    monthlyIncome > 0 ? (monthlySavings / monthlyIncome) * 100 : 0

  const monthlyBills = bills.filter((bill) => getBillMonth(bill) === monthKey)
  const regularBills = monthlyBills.filter((bill) => !isLoanBill(bill))

  const expenseCategories = useMemo(() => {
    const result = {}
    monthlyTransactions
      .filter((transaction) => getTransactionType(transaction) === 'expense')
      .forEach((transaction) => {
        const category = transaction.category || 'Other'
        result[category] =
          (result[category] || 0) + getAmount(transaction.amount)
      })
    return result
  }, [monthlyTransactions])

  const chartMonths = useMemo(() => getPreviousMonths(6, monthDate), [monthDate])

  const chartData = useMemo(() => {
    const incomeData = chartMonths.map(({ key }) =>
      transactions
        .filter(
          (transaction) =>
            String(transaction.date || '').slice(0, 7) === key &&
            getTransactionType(transaction) === 'income'
        )
        .reduce((total, transaction) => total + getAmount(transaction.amount), 0)
    )

    const expenseData = chartMonths.map(({ key }) =>
      transactions
        .filter(
          (transaction) =>
            String(transaction.date || '').slice(0, 7) === key &&
            getTransactionType(transaction) === 'expense' &&
            !isVaultTransfer(transaction)
        )
        .reduce((total, transaction) => total + getAmount(transaction.amount), 0)
    )

    return {
      labels: chartMonths.map((month) => month.label),
      datasets: [
        {
          label: 'Income',
          data: incomeData,
          backgroundColor: '#a3e635',
          borderRadius: 6,
        },
        {
          label: 'Expenses',
          data: expenseData,
          backgroundColor: '#133326',
          borderRadius: 6,
        },
      ],
    }
  }, [transactions, chartMonths])

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
    },
    scales: {
      y: { beginAtZero: true },
    },
  }

  const handlePreviousMonth = () => {
    const previous = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth() - 1,
      1
    )
    setSelectedMonth(getMonthKey(previous))
  }

  const handleNextMonth = () => {
    const next = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth() + 1,
      1
    )
    setSelectedMonth(getMonthKey(next))
  }

  const resetBudgetForm = () => {
    setBudgetCategory('')
    setBudgetAmount('')
    setBudgetError('')
    setEditingBudgetCategory(null)
  }

  const handleSaveCategoryBudget = (event) => {
    event.preventDefault()
    const category = budgetCategory.trim()
    const amount = Number(budgetAmount)

    if (!category || !Number.isFinite(amount) || amount <= 0) {
      setBudgetError('Enter a category and a valid budget amount.')
      return
    }
    if (category === 'Loan EMI') {
      setBudgetError('Loan EMI budget is managed automatically.')
      return
    }

    setCategoryBudget(category, amount)
    resetBudgetForm()
  }

  const resetBillForm = () => {
    setShowBillForm(false)
    setEditingBillId(null)
    setBillTitle('')
    setBillAmount('')
    setBillDueDate('')
    setBillError('')
  }

  const openAddBillForm = () => {
    resetBillForm()
    setBillDueDate(
      `${monthKey}-${String(new Date().getDate()).padStart(2, '0')}`
    )
    setShowBillForm(true)
  }

  const openEditBillForm = (bill) => {
    if (isLoanBill(bill)) return
    setEditingBillId(bill.id)
    setBillTitle(bill.title || bill.name || '')
    setBillAmount(String(bill.amount ?? ''))
    setBillDueDate(bill.dueDate || bill.date || `${monthKey}-01`)
    setBillError('')
    setShowBillForm(true)
  }

  const handleSaveBill = (event) => {
    event.preventDefault()
    const title = billTitle.trim()
    const amount = Number(billAmount)

    if (!title) {
      setBillError('Please enter a bill name.')
      return
    }
    if (billAmount.trim() === '' || !Number.isFinite(amount) || amount <= 0) {
      setBillError('Enter a valid amount greater than zero.')
      return
    }
    if (!billDueDate) {
      setBillError('Please select a due date.')
      return
    }

    const billData = {
      title,
      name: title,
      amount,
      dueDate: billDueDate,
      date: billDueDate,
      monthKey: billDueDate.slice(0, 7),
    }

    if (editingBillId) {
      updateBill(editingBillId, billData)
    } else {
      addBill({ ...billData, paid: false })
    }
    resetBillForm()
  }

  const resetLoanForm = () => {
    setLoanName('')
    setLoanAmount('')
    setMonthlyEmi('3000')
    setDueDay('5')
    setEditingLoanId(null)
    setShowLoanForm(false)
  }

  const handleAddLoan = (event) => {
    event.preventDefault()
    const name = loanName.trim()
    const amount = Number(loanAmount)
    const emi = Number(monthlyEmi)
    const day = Number(dueDay)

    if (
      !name ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isFinite(emi) ||
      emi <= 0 ||
      !Number.isInteger(day) ||
      day < 1 ||
      day > 31
    ) {
      setLoanMessage('Please enter valid loan details.')
      return
    }

    addLoanEmi({
      name,
      principalAmount: amount,
      totalAmount: amount,
      remainingBalance: amount,
      emiAmount: emi,
      monthlyEmi: emi,
      dueDay: day,
      active: true,
    })
    setLoanMessage('')
    resetLoanForm()
  }

  const startEditingLoan = (loan) => {
    setEditingLoanId(loan.id)
    setLoanName(loan.name || '')
    setLoanAmount(String(loan.totalAmount || loan.principalAmount || ''))
    setMonthlyEmi(String(loan.monthlyEmi || loan.emiAmount || 3000))
    setDueDay(String(loan.dueDay || 5))
    setShowLoanForm(true)
  }

  const handleUpdateLoan = (event) => {
    event.preventDefault()
    const name = loanName.trim()
    const amount = Number(loanAmount)
    const emi = Number(monthlyEmi)
    const day = Number(dueDay)

    if (
      !name ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isFinite(emi) ||
      emi <= 0 ||
      !Number.isInteger(day) ||
      day < 1 ||
      day > 31
    ) {
      setLoanMessage('Please enter valid loan details.')
      return
    }

    updateLoan(editingLoanId, {
      name,
      totalAmount: amount,
      monthlyEmi: emi,
      dueDay: day,
    })
    setLoanMessage('')
    resetLoanForm()
  }

  const handleExtraPayment = (loan) => {
    const amount = Number(extraAmounts[loan.id])
    if (!Number.isFinite(amount) || amount <= 0) {
      setLoanMessage('Enter a valid extra payment amount.')
      return
    }
    if (amount > getAmount(loan.remainingBalance)) {
      setLoanMessage('Extra payment cannot exceed remaining loan balance.')
      return
    }

    addExtraLoanPayment(loan.id, amount, getLocalDate())
    setExtraAmounts((previous) => ({ ...previous, [loan.id]: '' }))
    setLoanMessage('')
  }

  return (
    <div className="space-y-4 text-[#1f2937] pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Monthly Overview</h2>
          <p className="text-xs text-gray-500">
            Track your monthly financial progress.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-[#f3f5f4] p-1.5">
          <button
            type="button"
            onClick={handlePreviousMonth}
            className="rounded-xl bg-white p-2 text-[#1f2937] shadow-2xs"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-28 text-center text-xs font-semibold">
            {formatMonth(monthDate)}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            className="rounded-xl bg-white p-2 text-[#1f2937] shadow-2xs"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500">Monthly Income</span>
            <TrendingUp size={16} className="text-lime-700" />
          </div>
          <p className="mt-2 text-lg font-semibold text-lime-700">
            {formatMoney(monthlyIncome, currency)}
          </p>
        </div>

        <div className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500">Monthly Expenses</span>
            <TrendingDown size={16} className="text-red-600" />
          </div>
          <p className="mt-2 text-lg font-semibold text-red-600">
            {formatMoney(monthlyExpenses, currency)}
          </p>
        </div>

        <div className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500">Monthly Savings</span>
            <PiggyBank size={16} className="text-[#133326]" />
          </div>
          <p
            className={`mt-2 text-lg font-semibold ${
              monthlySavings < 0 ? 'text-red-600' : 'text-[#1f2937]'
            }`}
          >
            {formatMoney(monthlySavings, currency)}
          </p>
        </div>

        <div className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500">Savings Rate</span>
            <Target size={16} className="text-lime-700" />
          </div>
          <p className="mt-2 text-lg font-semibold text-[#1f2937]">
            {savingsRate.toFixed(1)}%
          </p>
        </div>
      </div>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 size={18} className="text-lime-700" />
          <div>
            <h3 className="text-sm font-semibold">Financial Overview</h3>
            <p className="text-[11px] text-gray-500">
              Income and expenses over 6 months
            </p>
          </div>
        </div>
        <div className="h-56">
          <Bar data={chartData} options={chartOptions} />
        </div>
      </section>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex items-center gap-2">
          <Target size={18} className="text-lime-700" />
          <h3 className="text-sm font-semibold">Monthly Category Budgets</h3>
        </div>

        <form
          onSubmit={handleSaveCategoryBudget}
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          <input
            type="text"
            value={budgetCategory}
            onChange={(e) => {
              setBudgetCategory(e.target.value)
              setBudgetError('')
            }}
            placeholder="Category (e.g. Food)"
            className="rounded-xl border border-gray-200 bg-[#f3f5f4] px-3 py-2 text-xs outline-none"
          />
          <input
            type="number"
            min="1"
            value={budgetAmount}
            onChange={(e) => {
              setBudgetAmount(e.target.value)
              setBudgetError('')
            }}
            placeholder="Limit (₹)"
            className="rounded-xl border border-gray-200 bg-[#f3f5f4] px-3 py-2 text-xs outline-none"
          />
          <button
            type="submit"
            className="flex items-center justify-center gap-1 rounded-xl bg-[#133326] px-4 py-2 text-xs font-medium text-[#a3e635]"
          >
            {editingBudgetCategory ? <Save size={14} /> : <Plus size={14} />}
            {editingBudgetCategory ? 'Update' : 'Save Budget'}
          </button>
        </form>

        {budgetError && (
          <p className="text-xs text-red-600">{budgetError}</p>
        )}

        <div className="space-y-2">
          {Object.entries(categoryBudgets)
            .filter(([category]) => category !== 'Loan EMI')
            .map(([category, amount]) => {
              const budget = getBudgetAmount(amount)
              const spent = getAmount(expenseCategories[category])
              const remaining = budget - spent
              const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0

              return (
                <div
                  key={category}
                  className="rounded-2xl bg-[#f8faf9] p-3 border border-gray-100 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{category}</span>
                    <div className="flex items-center gap-2">
                      <span>
                        {budget > 0
                          ? `${formatMoney(spent, currency)} / ${formatMoney(budget, currency)}`
                          : `${formatMoney(spent, currency)} · No limit`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBudgetCategory(category)
                          setBudgetCategory(category)
                          setBudgetAmount(String(budget))
                        }}
                        className="text-gray-500 hover:text-[#133326]"
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        remaining < 0 ? 'bg-red-600' : 'bg-[#a3e635]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
        </div>
      </section>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Landmark size={18} className="text-lime-700" />
            <h3 className="text-sm font-semibold">Loan &amp; EMI Tracker</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              resetLoanForm()
              setShowLoanForm(true)
            }}
            className="flex items-center gap-1 rounded-xl bg-[#133326] px-3 py-1.5 text-xs font-medium text-[#a3e635]"
          >
            <Plus size={14} /> Add Loan
          </button>
        </div>

        {loanMessage && (
          <p className="text-xs text-red-600">{loanMessage}</p>
        )}

        {showLoanForm && (
          <form
            onSubmit={editingLoanId ? handleUpdateLoan : handleAddLoan}
            className="space-y-2 rounded-2xl bg-[#f3f5f4] p-3"
          >
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold">
                {editingLoanId ? 'Edit Loan' : 'Add New Loan'}
              </span>
              <button type="button" onClick={resetLoanForm}>
                <X size={15} />
              </button>
            </div>
            <input
              type="text"
              value={loanName}
              onChange={(e) => setLoanName(e.target.value)}
              placeholder="Loan name"
              required
              className="w-full rounded-xl bg-white px-3 py-2 text-xs outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min="1"
                value={loanAmount}
                onChange={(e) => setLoanAmount(e.target.value)}
                placeholder="Total (₹)"
                required
                className="rounded-xl bg-white px-3 py-2 text-xs outline-none"
              />
              <input
                type="number"
                min="1"
                value={monthlyEmi}
                onChange={(e) => setMonthlyEmi(e.target.value)}
                placeholder="EMI (₹)"
                required
                className="rounded-xl bg-white px-3 py-2 text-xs outline-none"
              />
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                placeholder="Due day"
                required
                className="rounded-xl bg-white px-3 py-2 text-xs outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#a3e635] py-2 text-xs font-semibold text-[#133326]"
            >
              {editingLoanId ? 'Update Loan' : 'Save Loan'}
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {loans.map((loan) => (
            <div
              key={loan.id}
              className="rounded-2xl bg-[#f8faf9] p-3.5 border border-gray-100 space-y-2"
            >
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-xs font-semibold">{loan.name}</p>
                  <p className="text-[11px] text-gray-500">
                    EMI: {formatMoney(loan.monthlyEmi || loan.emiAmount, currency)}/mo
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startEditingLoan(loan)}
                    className="p-1.5 text-gray-500 hover:text-[#133326]"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteLoanEmi(loan.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <p className="text-base font-semibold">
                {formatMoney(loan.remainingBalance, currency)}
              </p>

              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={extraAmounts[loan.id] || ''}
                  onChange={(e) =>
                    setExtraAmounts((p) => ({ ...p, [loan.id]: e.target.value }))
                  }
                  placeholder="Extra payment (₹)"
                  className="flex-1 rounded-xl bg-white border border-gray-200 px-3 py-1.5 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleExtraPayment(loan)}
                  className="rounded-xl bg-[#133326] px-3.5 py-1.5 text-xs font-medium text-[#a3e635]"
                >
                  + Pay
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt size={18} className="text-amber-600" />
            <h3 className="text-sm font-semibold">Bills &amp; EMIs</h3>
          </div>
          <button
            type="button"
            onClick={openAddBillForm}
            className="flex items-center gap-1 rounded-xl bg-[#f3f5f4] px-3 py-1.5 text-xs font-medium"
          >
            <Plus size={14} /> Add Bill
          </button>
        </div>

        {showBillForm && (
          <form
            onSubmit={handleSaveBill}
            className="space-y-2 rounded-2xl bg-[#f3f5f4] p-3"
          >
            <input
              type="text"
              value={billTitle}
              onChange={(e) => setBillTitle(e.target.value)}
              placeholder="Bill title"
              className="w-full rounded-xl bg-white px-3 py-2 text-xs outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="1"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="rounded-xl bg-white px-3 py-2 text-xs outline-none"
              />
              <input
                type="date"
                value={billDueDate}
                onChange={(e) => setBillDueDate(e.target.value)}
                className="rounded-xl bg-white px-3 py-2 text-xs outline-none"
              />
            </div>
            {billError && <p className="text-xs text-red-600">{billError}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#133326] py-2 text-xs font-medium text-[#a3e635]"
              >
                Save Bill
              </button>
              <button
                type="button"
                onClick={resetBillForm}
                className="rounded-xl bg-white px-3 py-2 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {monthlyBills.map((bill) => (
            <div
              key={bill.id}
              className="flex items-center justify-between rounded-2xl bg-[#f8faf9] p-3"
            >
              <button
                type="button"
                onClick={() => toggleBillPaid(bill.id)}
                className="flex items-center gap-2 text-left"
              >
                {bill.paid ? (
                  <CheckCircle2 size={17} className="text-lime-700" />
                ) : (
                  <Circle size={17} className="text-gray-400" />
                )}
                <div>
                  <p
                    className={`text-xs font-medium ${
                      bill.paid ? 'line-through text-gray-400' : ''
                    }`}
                  >
                    {bill.title || bill.name}
                  </p>
                  <p className="text-[10px] text-gray-400">
                    Due: {bill.dueDate || bill.date || 'No date'}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold">
                  {formatMoney(bill.amount, currency)}
                </span>
                {!isLoanBill(bill) && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditBillForm(bill)}
                      className="text-gray-400 hover:text-[#133326]"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBill(bill.id)}
                      className="text-gray-400 hover:text-red-600"
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

          {regularBills.length === 0 && monthlyBills.length === 0 && (
            <p className="text-xs text-gray-400">No bills for this month.</p>
          )}
        </div>
      </section>
    </div>
  )
}
