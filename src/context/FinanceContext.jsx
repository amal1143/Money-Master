import { createContext, useContext, useRef, useState } from 'react'
import { getLocalDate } from '../utils/dateUtils'

const FinanceContext = createContext(null)
const STORAGE_KEY = 'finance-planner-data-v1'
export const DEFAULT_DAILY_BUDGET = 1000

const initialLoans = [
  {
    id: 'loan-emi-5000',
    name: 'Monthly Fixed EMI',
    principalAmount: 150000,
    totalAmount: 150000,
    emiAmount: 5000,
    monthlyEmi: 5000,
    dueDay: 5,
    remainingBalance: 150000,
    active: true,
    paidMonths: [],
    payments: [],
  },
  {
    id: 'default-personal-loan',
    name: 'Personal Loan',
    principalAmount: 217000,
    totalAmount: 217000,
    emiAmount: 3000,
    monthlyEmi: 3000,
    dueDay: 10,
    remainingBalance: 217000,
    active: true,
    paidMonths: [],
    payments: [],
  },
]

const initialData = {
  currency: 'INR',
  transactions: [],
  dailyBudgets: {},
  tasks: [],
  dailyCheckIns: {},
  monthlyIncome: 0,
  bills: [],
  savingsGoals: [],
  assets: [],
  liabilities: [],
  debts: [],
  loans: initialLoans,
  loanEmis: [],
  categoryBudgets: {
    Food: 4000,
    Transport: 2000,
    Groceries: 3500,
    Shopping: 2500,
    'Loan EMI': 8000,
  },
  settings: {
    notes: '',
    profileName: 'Amal C',
    profileAvatar: '',
  },
}

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const generateId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

const getMonthKey = (date = getLocalDate()) => String(date || '').slice(0, 7)

const getLoanDueDate = (year, month, dueDay) => {
  const lastDay = new Date(year, month, 0).getDate()
  const day = Math.min(Math.max(Number(dueDay) || 1, 1), lastDay)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const createLoanRecord = (loan = {}) => {
  const principalAmount = Number(loan.principalAmount ?? loan.totalAmount ?? 0)
  const emiAmount = Number(loan.emiAmount ?? loan.monthlyEmi ?? 0)

  return {
    id: loan.id || generateId(),
    name: loan.name || 'New Loan',
    principalAmount,
    totalAmount: Number(loan.totalAmount ?? principalAmount),
    emiAmount,
    monthlyEmi: Number(loan.monthlyEmi ?? emiAmount),
    dueDay: Number(loan.dueDay || 5),
    remainingBalance: Number(loan.remainingBalance ?? principalAmount),
    active: loan.active !== false,
    paidMonths: Array.isArray(loan.paidMonths) ? loan.paidMonths : [],
    payments: Array.isArray(loan.payments) ? loan.payments : [],
  }
}

const normalizeData = (savedData = {}) => {
  const source = isObject(savedData) ? savedData : {}

  const normalized = {
    ...initialData,
    ...source,
    transactions: Array.isArray(source.transactions) ? source.transactions : [],
    dailyBudgets: isObject(source.dailyBudgets) ? source.dailyBudgets : {},
    tasks: Array.isArray(source.tasks) ? source.tasks : [],
    dailyCheckIns: isObject(source.dailyCheckIns) ? source.dailyCheckIns : {},
    bills: Array.isArray(source.bills) ? source.bills : [],
    savingsGoals: Array.isArray(source.savingsGoals) ? source.savingsGoals : [],
    assets: Array.isArray(source.assets) ? source.assets : [],
    liabilities: Array.isArray(source.liabilities) ? source.liabilities : [],
    debts: Array.isArray(source.debts) ? source.debts : [],
    loans: Array.isArray(source.loans)
      ? source.loans.map(createLoanRecord)
      : initialLoans.map(createLoanRecord),
    loanEmis: Array.isArray(source.loanEmis) ? source.loanEmis : [],
    categoryBudgets: isObject(source.categoryBudgets)
      ? source.categoryBudgets
      : initialData.categoryBudgets,
    settings: isObject(source.settings)
      ? { ...initialData.settings, ...source.settings }
      : initialData.settings,
    currency: source.currency || 'INR',
    monthlyIncome: Number(source.monthlyIncome || 0),
  }

  normalized.debts = normalized.loans
    .filter((loan) => loan.active !== false)
    .map((loan) => ({
      id: loan.id,
      name: loan.name,
      amount: Number(loan.remainingBalance || 0),
      totalAmount: Number(loan.totalAmount || loan.principalAmount || 0),
    }))

  return normalized
}

const loadData = () => {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY)
    if (!savedData) return normalizeData(initialData)
    return normalizeData(JSON.parse(savedData))
  } catch (error) {
    console.error('Unable to load finance data:', error)
    return normalizeData(initialData)
  }
}

const validateBackup = (backup) => {
  try {
    const parsed = typeof backup === 'string' ? JSON.parse(backup) : backup
    if (!isObject(parsed)) return false
    const backupData = isObject(parsed.data) ? parsed.data : parsed
    const recognizedKeys = [
      'currency',
      'transactions',
      'dailyBudgets',
      'tasks',
      'monthlyIncome',
      'bills',
      'savingsGoals',
      'loans',
    ]
    return recognizedKeys.some((key) =>
      Object.prototype.hasOwnProperty.call(backupData, key)
    )
  } catch {
    return false
  }
}

export function FinanceProvider({ children }) {
  const [data, setData] = useState(loadData)
  const dataRef = useRef(data)

  const saveData = (newData) => {
    const normalized = normalizeData(newData)
    dataRef.current = normalized
    setData(normalized)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
    } catch (error) {
      console.error('Unable to save finance data:', error)
    }
    return normalized
  }

  const updateData = (updater) => {
    const currentData = dataRef.current
    const updatedData =
      typeof updater === 'function'
        ? updater(currentData)
        : { ...currentData, ...updater }
    return saveData(updatedData)
  }

  const createBackup = () =>
    JSON.stringify(
      {
        app: 'MoneyMate',
        version: 2,
        exportedAt: new Date().toISOString(),
        data: dataRef.current,
      },
      null,
      2
    )

  const restoreData = (backup) => {
    try {
      const parsed = typeof backup === 'string' ? JSON.parse(backup) : backup
      if (!validateBackup(parsed)) return false
      const backupData = isObject(parsed.data) ? parsed.data : parsed
      saveData(backupData)
      return true
    } catch {
      return false
    }
  }

  const setCurrency = (newCurrency) =>
    updateData((current) => ({ ...current, currency: newCurrency }))

  const addTransaction = (transaction) => {
    const newTransaction = {
      ...transaction,
      id: transaction.id || generateId(),
      createdAt: transaction.createdAt || new Date().toISOString(),
    }
    updateData((current) => ({
      ...current,
      transactions: [newTransaction, ...current.transactions],
    }))
    return newTransaction
  }

  const deleteTransaction = (id) =>
    updateData((current) => ({
      ...current,
      transactions: current.transactions.filter((item) => item.id !== id),
    }))

  const setDailyBudget = (date, amount) =>
    updateData((current) => ({
      ...current,
      dailyBudgets: {
        ...current.dailyBudgets,
        [date]: Number(amount),
      },
    }))

  const getDailyBudget = (date = getLocalDate()) => {
    const saved = dataRef.current.dailyBudgets?.[date]
    return saved !== undefined ? Number(saved) : DEFAULT_DAILY_BUDGET
  }

  const getSpentToday = (date = getLocalDate()) =>
    dataRef.current.transactions
      .filter((t) => t.date === date && t.type === 'expense')
      .reduce((total, t) => total + Number(t.amount || 0), 0)

  const dailyBudget = getDailyBudget()
  const spentToday = getSpentToday()
  const remainingBudget = dailyBudget - spentToday

  const addTask = (task) => {
    const newTask = {
      ...task,
      id: task.id || generateId(),
      completed: Boolean(task.completed),
    }
    updateData((current) => ({
      ...current,
      tasks: [...current.tasks, newTask],
    }))
    return newTask
  }

  const toggleTask = (id) =>
    updateData((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task
      ),
    }))

  const deleteTask = (id) =>
    updateData((current) => ({
      ...current,
      tasks: current.tasks.filter((task) => task.id !== id),
    }))

  const updateDailyCheckIn = (date, checkIn) =>
    updateData((current) => ({
      ...current,
      dailyCheckIns: {
        ...current.dailyCheckIns,
        [date]: { ...(current.dailyCheckIns[date] || {}), ...checkIn },
      },
    }))

  const setMonthlyIncome = (amount) =>
    updateData((current) => ({
      ...current,
      monthlyIncome: Number(amount || 0),
    }))

  const applyPayday = (amount, date = getLocalDate()) => {
    const incomeAmount = Number(amount || 0)
    if (incomeAmount <= 0) return false

    updateData((current) => ({
      ...current,
      monthlyIncome: incomeAmount,
      transactions: [
        {
          id: generateId(),
          type: 'income',
          title: 'Monthly Salary',
          category: 'Salary',
          amount: incomeAmount,
          date,
          createdAt: new Date().toISOString(),
        },
        ...current.transactions,
      ],
    }))
    return true
  }

  const addSavingsGoal = (goal) => {
    const newGoal = { ...goal, id: goal.id || generateId() }
    updateData((current) => ({
      ...current,
      savingsGoals: [...current.savingsGoals, newGoal],
    }))
    return newGoal
  }

  const updateSavingsGoal = (id, changes) =>
    updateData((current) => ({
      ...current,
      savingsGoals: current.savingsGoals.map((goal) =>
        goal.id === id ? { ...goal, ...changes } : goal
      ),
    }))

  const deleteSavingsGoal = (id) =>
    updateData((current) => ({
      ...current,
      savingsGoals: current.savingsGoals.filter((goal) => goal.id !== id),
    }))

  const addBill = (bill) => {
    const newBill = {
      ...bill,
      id: bill.id || generateId(),
      paid: Boolean(bill.paid),
    }
    updateData((current) => ({
      ...current,
      bills: [...current.bills, newBill],
    }))
    return newBill
  }

  const toggleBillPaid = (id) => {
    updateData((current) => {
      const bill = current.bills.find((item) => item.id === id)
      if (!bill) return current

      const nextPaid = !bill.paid
      let updatedLoans = current.loans
      let updatedTransactions = current.transactions

      if (bill.loanEmiId || bill.loanId) {
        const loanId = bill.loanId || bill.loanEmiId

        updatedLoans = current.loans.map((loan) => {
          if (loan.id !== loanId) return loan
          const monthKey =
            bill.monthKey || getMonthKey(bill.dueDate || getLocalDate())
          const amount = Number(bill.amount || loan.emiAmount || 0)
          const alreadyPaid = loan.paidMonths.includes(monthKey)

          if (nextPaid && !alreadyPaid) {
            return {
              ...loan,
              remainingBalance: Math.max(
                0,
                Number(loan.remainingBalance || 0) - amount
              ),
              paidMonths: [...loan.paidMonths, monthKey],
              payments: [
                ...loan.payments,
                {
                  id: generateId(),
                  date: bill.dueDate || getLocalDate(),
                  type: 'EMI',
                  amount,
                  monthKey,
                },
              ],
            }
          }

          if (!nextPaid && alreadyPaid) {
            return {
              ...loan,
              remainingBalance: Number(loan.remainingBalance || 0) + amount,
              paidMonths: loan.paidMonths.filter((m) => m !== monthKey),
              payments: loan.payments.filter(
                (p) => !(p.type === 'EMI' && p.monthKey === monthKey)
              ),
            }
          }

          return loan
        })

        if (nextPaid) {
          const exists = current.transactions.some((t) => t.billId === bill.id)
          if (!exists) {
            updatedTransactions = [
              {
                id: generateId(),
                type: 'expense',
                title: bill.title || 'Loan EMI',
                category: 'Bills & EMI',
                amount: Number(bill.amount || 0),
                date: bill.dueDate || getLocalDate(),
                loanId,
                billId: bill.id,
              },
              ...current.transactions,
            ]
          }
        } else {
          updatedTransactions = current.transactions.filter(
            (t) => t.billId !== bill.id
          )
        }
      }

      const updatedBills = current.bills.map((item) =>
        item.id === id ? { ...item, paid: nextPaid } : item
      )

      return {
        ...current,
        bills: updatedBills,
        loans: updatedLoans,
        transactions: updatedTransactions,
      }
    })
  }

  const deleteBill = (id) =>
    updateData((current) => ({
      ...current,
      bills: current.bills.filter((bill) => bill.id !== id),
    }))

  const addLoanEmi = (loan) => {
    const newLoan = createLoanRecord(loan)
    updateData((current) => ({
      ...current,
      loans: [...current.loans, newLoan],
    }))
    return newLoan
  }

  const updateLoan = (id, changes) =>
    updateData((current) => ({
      ...current,
      loans: current.loans.map((loan) =>
        loan.id === id ? createLoanRecord({ ...loan, ...changes }) : loan
      ),
    }))

  const deleteLoanEmi = (id) =>
    updateData((current) => ({
      ...current,
      loans: current.loans.filter((loan) => loan.id !== id),
      bills: current.bills.filter(
        (bill) => bill.loanId !== id && bill.loanEmiId !== id
      ),
      transactions: current.transactions.filter((t) => t.loanId !== id),
    }))

  const addExtraLoanPayment = (loanId, amount, date = getLocalDate()) => {
    const paymentAmount = Number(amount || 0)
    if (paymentAmount <= 0) return false
    const loan = dataRef.current.loans.find((item) => item.id === loanId)
    if (!loan) return false

    updateData((current) => ({
      ...current,
      loans: current.loans.map((item) =>
        item.id === loanId
          ? {
              ...item,
              remainingBalance: Math.max(
                0,
                Number(item.remainingBalance || 0) - paymentAmount
              ),
              payments: [
                ...item.payments,
                {
                  id: generateId(),
                  date,
                  type: 'Extra',
                  amount: paymentAmount,
                },
              ],
            }
          : item
      ),
      transactions: [
        {
          id: generateId(),
          type: 'expense',
          title: `Extra Payment - ${loan.name}`,
          category: 'Bills & EMI',
          amount: paymentAmount,
          date,
          loanId,
        },
        ...current.transactions,
      ],
    }))
    return true
  }

  const ensureLoanEmiBills = (monthKey = getMonthKey()) => {
    const [year, month] = monthKey.split('-').map(Number)
    if (!year || !month) return

    updateData((current) => {
      const newBills = []
      current.loans.forEach((loan) => {
        if (loan.active === false || Number(loan.remainingBalance || 0) <= 0) {
          return
        }
        if (loan.paidMonths.includes(monthKey)) return

        const existingBill = current.bills.some(
          (bill) => bill.loanId === loan.id && bill.monthKey === monthKey
        )
        if (existingBill) return

        const dueDate = getLoanDueDate(year, month, loan.dueDay)
        newBills.push({
          id: `${loan.id}-${monthKey}`,
          title: `${loan.name} EMI`,
          category: 'Bills & EMI',
          amount: Number(loan.emiAmount || loan.monthlyEmi || 0),
          dueDate,
          paid: false,
          loanId: loan.id,
          loanEmiId: loan.id,
          monthKey,
        })
      })

      if (newBills.length === 0) return current
      return { ...current, bills: [...current.bills, ...newBills] }
    })
  }

  const setCategoryBudget = (category, amount) =>
    updateData((current) => ({
      ...current,
      categoryBudgets: {
        ...current.categoryBudgets,
        [category]: Number(amount || 0),
      },
    }))

  const setFinancialItems = (typeOrAssets, itemsOrLiabilities) => {
    if (typeOrAssets === 'assets' || typeOrAssets === 'liabilities') {
      updateData((current) => ({
        ...current,
        [typeOrAssets]: Array.isArray(itemsOrLiabilities)
          ? itemsOrLiabilities
          : current[typeOrAssets],
      }))
      return
    }
    updateData((current) => ({
      ...current,
      assets: Array.isArray(typeOrAssets) ? typeOrAssets : current.assets,
      liabilities: Array.isArray(itemsOrLiabilities)
        ? itemsOrLiabilities
        : current.liabilities,
    }))
  }

  const updateSettings = (changes) =>
    updateData((current) => ({
      ...current,
      settings: { ...current.settings, ...changes },
    }))

  const value = {
    data,
    currency: data.currency,
    transactions: data.transactions,
    dailyBudgets: data.dailyBudgets,
    tasks: data.tasks,
    dailyCheckIns: data.dailyCheckIns,
    monthlyIncome: data.monthlyIncome,
    bills: data.bills,
    savingsGoals: data.savingsGoals,
    assets: data.assets,
    liabilities: data.liabilities,
    loans: data.loans,
    categoryBudgets: data.categoryBudgets,
    settings: data.settings,
    dailyBudget,
    spentToday,
    remainingBudget,
    setCurrency,
    addTransaction,
    deleteTransaction,
    setDailyBudget,
    getDailyBudget,
    getSpentToday,
    addTask,
    toggleTask,
    deleteTask,
    updateDailyCheckIn,
    applyPayday,
    setMonthlyIncome,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    addBill,
    toggleBillPaid,
    deleteBill,
    addLoanEmi,
    updateLoan,
    deleteLoanEmi,
    addExtraLoanPayment,
    ensureLoanEmiBills,
    setCategoryBudget,
    setFinancialItems,
    updateSettings,
    createBackup,
    restoreData,
  }

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  )
}

export function useFinance() {
  const context = useContext(FinanceContext)
  if (!context) {
    throw new Error('useFinance must be used inside FinanceProvider')
  }
  return context
}
