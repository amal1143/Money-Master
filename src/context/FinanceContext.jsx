import { useCallback, useRef, useState } from 'react'
import { getLocalDate } from '../utils/dateUtils'
import {
  DEFAULT_DAILY_BUDGET,
  extractDueDay,
  getMonthlyDueDate,
  isSafeImageDataUrl,
  roundCurrency,
  stripDangerousKeys,
  toNonNegativeNumber,
  toSafeNumber,
} from '../utils/financeHelpers'
import { FinanceContext } from './useFinance'

const STORAGE_KEY = 'finance-planner-data-v1'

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
    dismissedAlerts: {},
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

const resolveLoanDueDate = (monthKey, loan) => {
  if (
    typeof loan?.dueDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(loan.dueDate) &&
    loan.dueDate.slice(0, 7) === monthKey
  ) {
    return loan.dueDate
  }
  const [year, month] = String(monthKey || getMonthKey())
    .split('-')
    .map(Number)
  if (!year || !month) return ''
  return getMonthlyDueDate(year, month, loan?.dueDay ?? 5)
}

const createLoanRecord = (loan = {}) => {
  const principalAmount = toNonNegativeNumber(
    roundCurrency(loan.principalAmount ?? loan.totalAmount ?? 0)
  )
  const emiAmount = toNonNegativeNumber(
    roundCurrency(loan.emiAmount ?? loan.monthlyEmi ?? 0)
  )
  const rawDueDate =
    typeof loan.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(loan.dueDate)
      ? loan.dueDate
      : ''
  const dueDay =
    loan.dueDay !== undefined && loan.dueDay !== null && loan.dueDay !== ''
      ? Math.min(Math.max(Math.trunc(toSafeNumber(loan.dueDay, 5)) || 1, 1), 31)
      : extractDueDay(rawDueDate, 5)

  return {
    id: String(loan.id || generateId()),
    name: String(loan.name || 'New Loan').slice(0, 120),
    principalAmount,
    totalAmount: toNonNegativeNumber(
      roundCurrency(loan.totalAmount ?? principalAmount)
    ),
    emiAmount,
    monthlyEmi: toNonNegativeNumber(roundCurrency(loan.monthlyEmi ?? emiAmount)),
    dueDay,
    dueDate: rawDueDate,
    remainingBalance: roundCurrency(
      toSafeNumber(loan.remainingBalance ?? principalAmount)
    ),
    active: loan.active !== false,
    paidMonths: Array.isArray(loan.paidMonths)
      ? loan.paidMonths.map(String)
      : [],
    payments: Array.isArray(loan.payments)
      ? loan.payments.filter(isObject).map((p) => ({
          ...p,
          id: String(p.id || generateId()),
          amount: toNonNegativeNumber(roundCurrency(p.amount, 0)),
          date: String(p.date || getLocalDate()),
          type: String(p.type || 'EMI'),
        }))
      : [],
  }
}

const sanitizeDailyBudgets = (rawBudgets) => {
  if (!isObject(rawBudgets)) return {}
  const result = {}
  for (const [dateKey, amount] of Object.entries(rawBudgets)) {
    if (typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      result[dateKey] = toNonNegativeNumber(roundCurrency(amount, 0))
    }
  }
  return result
}

const sanitizeCategoryBudgets = (rawCategories) => {
  if (!isObject(rawCategories)) return initialData.categoryBudgets
  const result = {}
  for (const [cat, amount] of Object.entries(rawCategories)) {
    if (typeof cat === 'string' && cat.trim()) {
      result[cat] = toNonNegativeNumber(roundCurrency(amount, 0))
    }
  }
  return Object.keys(result).length > 0 ? result : initialData.categoryBudgets
}

const sanitizeDismissedAlerts = (rawAlerts) => {
  if (!isObject(rawAlerts)) return {}
  const result = {}
  for (const [key, value] of Object.entries(rawAlerts)) {
    if (typeof key === 'string' && key.trim() && value) {
      result[key] = String(value)
    }
  }
  return result
}

const normalizeData = (savedData = {}) => {
  const cleanSource = isObject(savedData) ? stripDangerousKeys(savedData) : {}
  const rawSettings = isObject(cleanSource.settings)
    ? cleanSource.settings
    : {}
  const safeAvatar = isSafeImageDataUrl(rawSettings.profileAvatar)
    ? String(rawSettings.profileAvatar || '').trim()
    : ''

  const normalized = {
    ...initialData,
    ...cleanSource,
    transactions: Array.isArray(cleanSource.transactions)
      ? cleanSource.transactions.filter(isObject).map((t) => ({
          ...t,
          id: String(t.id || generateId()),
          type: t.type === 'income' ? 'income' : 'expense',
          amount: toNonNegativeNumber(roundCurrency(t.amount, 0)),
          date: String(t.date || getLocalDate()),
          category: String(t.category || 'Other'),
          title: String(t.title || t.category || ''),
        }))
      : [],
    dailyBudgets: sanitizeDailyBudgets(cleanSource.dailyBudgets),
    tasks: Array.isArray(cleanSource.tasks)
      ? cleanSource.tasks.filter(isObject).map((task) => ({
          ...task,
          id: String(task.id || generateId()),
          title: String(task.title || ''),
          completed: Boolean(task.completed),
        }))
      : [],
    dailyCheckIns: isObject(cleanSource.dailyCheckIns)
      ? cleanSource.dailyCheckIns
      : {},
    bills: Array.isArray(cleanSource.bills)
      ? cleanSource.bills.filter(isObject).map((bill) => ({
          ...bill,
          id: String(bill.id || generateId()),
          title: String(bill.title || 'Bill'),
          amount: toNonNegativeNumber(roundCurrency(bill.amount, 0)),
          emiAmount: toNonNegativeNumber(roundCurrency(bill.emiAmount, 0)),
          dueDate: String(bill.dueDate || ''),
          paid: Boolean(bill.paid),
        }))
      : [],
    savingsGoals: Array.isArray(cleanSource.savingsGoals)
      ? cleanSource.savingsGoals.filter(isObject).map((goal) => ({
          ...goal,
          id: String(goal.id || generateId()),
          name: String(goal.name || 'Goal'),
          target: toNonNegativeNumber(roundCurrency(goal.target, 0)),
          saved: toNonNegativeNumber(roundCurrency(goal.saved, 0)),
          monthly: toNonNegativeNumber(roundCurrency(goal.monthly, 0)),
        }))
      : [],
    assets: Array.isArray(cleanSource.assets)
      ? cleanSource.assets.filter(isObject).map((item) => ({
          ...item,
          id: String(item.id || generateId()),
          name: String(item.name || 'Asset').slice(0, 120),
          amount: toNonNegativeNumber(roundCurrency(item.amount, 0)),
        }))
      : [],
    liabilities: Array.isArray(cleanSource.liabilities)
      ? cleanSource.liabilities.filter(isObject).map((item) => {
          const amount = roundCurrency(toSafeNumber(item.amount, 0))
          const totalAmount = toNonNegativeNumber(
            roundCurrency(item.totalAmount ?? Math.max(0, amount), 0)
          )
          return {
            ...item,
            id: String(item.id || generateId()),
            name: String(item.name || 'Liability').slice(0, 120),
            amount,
            totalAmount,
            emiAmount: toNonNegativeNumber(roundCurrency(item.emiAmount, 0)),
            dueDate:
              typeof item.dueDate === 'string' &&
              /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)
                ? item.dueDate
                : '',
            payments: Array.isArray(item.payments)
              ? item.payments.filter(isObject).map((p) => ({
                  ...p,
                  id: String(p.id || generateId()),
                  amount: toNonNegativeNumber(roundCurrency(p.amount, 0)),
                  date: String(p.date || getLocalDate()),
                  type: String(p.type || 'Payment'),
                }))
              : [],
          }
        })
      : [],
    debts: Array.isArray(cleanSource.debts) ? cleanSource.debts : [],
    loans: Array.isArray(cleanSource.loans)
      ? cleanSource.loans.filter(isObject).map(createLoanRecord)
      : initialLoans.map(createLoanRecord),
    loanEmis: Array.isArray(cleanSource.loanEmis) ? cleanSource.loanEmis : [],
    categoryBudgets: sanitizeCategoryBudgets(cleanSource.categoryBudgets),
    settings: {
      ...initialData.settings,
      ...rawSettings,
      notes: String(rawSettings.notes || ''),
      profileName: String(rawSettings.profileName || 'Amal C').slice(0, 80),
      profileAvatar: safeAvatar,
      dismissedAlerts: sanitizeDismissedAlerts(rawSettings.dismissedAlerts),
    },
    currency:
      typeof cleanSource.currency === 'string' && cleanSource.currency.trim()
        ? cleanSource.currency.trim()
        : 'INR',
    monthlyIncome: toNonNegativeNumber(
      roundCurrency(cleanSource.monthlyIncome, 0)
    ),
  }

  normalized.debts = normalized.loans
    .filter((loan) => loan.active !== false)
    .map((loan) => ({
      id: loan.id,
      name: loan.name,
      amount: roundCurrency(toSafeNumber(loan.remainingBalance, 0)),
      totalAmount: toNonNegativeNumber(
        roundCurrency(loan.totalAmount || loan.principalAmount, 0)
      ),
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

  const saveData = useCallback((newData) => {
    const normalized = normalizeData(newData)
    dataRef.current = normalized
    setData(normalized)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
    } catch (error) {
      console.error('Unable to save finance data:', error)
    }
    return normalized
  }, [])

  const updateData = useCallback(
    (updater) => {
      const currentData = dataRef.current
      const updatedData =
        typeof updater === 'function'
          ? updater(currentData)
          : { ...currentData, ...updater }
      return saveData(updatedData)
    },
    [saveData]
  )

  const createBackup = useCallback(
    () =>
      JSON.stringify(
        {
          app: 'MoneyMaster',
          version: 2,
          exportedAt: new Date().toISOString(),
          data: dataRef.current,
        },
        null,
        2
      ),
    []
  )

  const restoreData = useCallback(
    (backup) => {
      try {
        const parsed = typeof backup === 'string' ? JSON.parse(backup) : backup
        if (!validateBackup(parsed)) return false
        const backupData = isObject(parsed.data) ? parsed.data : parsed
        saveData(backupData)
        return true
      } catch {
        return false
      }
    },
    [saveData]
  )

  const setCurrency = useCallback(
    (newCurrency) =>
      updateData((current) => ({ ...current, currency: newCurrency })),
    [updateData]
  )

  const addTransaction = useCallback(
    (transaction) => {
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
    },
    [updateData]
  )

  const deleteTransaction = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        transactions: current.transactions.filter((item) => item.id !== id),
      })),
    [updateData]
  )

  const setDailyBudget = useCallback(
    (date, amount) =>
      updateData((current) => ({
        ...current,
        dailyBudgets: {
          ...current.dailyBudgets,
          [date]: toNonNegativeNumber(amount, 0),
        },
      })),
    [updateData]
  )

  const getDailyBudget = useCallback((date = getLocalDate()) => {
    const saved = dataRef.current.dailyBudgets?.[date]
    return saved !== undefined ? Number(saved) : DEFAULT_DAILY_BUDGET
  }, [])

  const getSpentToday = useCallback(
    (date = getLocalDate()) =>
      dataRef.current.transactions
        .filter((t) => t.date === date && t.type === 'expense')
        .reduce((total, t) => total + Number(t.amount || 0), 0),
    []
  )

  const todayKey = getLocalDate()
  const savedTodayBudget = data.dailyBudgets?.[todayKey]
  const dailyBudget =
    savedTodayBudget !== undefined
      ? Number(savedTodayBudget)
      : DEFAULT_DAILY_BUDGET
  const spentToday = (data.transactions || [])
    .filter((t) => t.date === todayKey && t.type === 'expense')
    .reduce((total, t) => total + Number(t.amount || 0), 0)
  const remainingBudget = dailyBudget - spentToday

  const addTask = useCallback(
    (task) => {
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
    },
    [updateData]
  )

  const toggleTask = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === id ? { ...task, completed: !task.completed } : task
        ),
      })),
    [updateData]
  )

  const deleteTask = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        tasks: current.tasks.filter((task) => task.id !== id),
      })),
    [updateData]
  )

  const updateDailyCheckIn = useCallback(
    (date, checkIn) =>
      updateData((current) => ({
        ...current,
        dailyCheckIns: {
          ...current.dailyCheckIns,
          [date]: { ...(current.dailyCheckIns[date] || {}), ...checkIn },
        },
      })),
    [updateData]
  )

  const setMonthlyIncome = useCallback(
    (amount) =>
      updateData((current) => ({
        ...current,
        monthlyIncome: toNonNegativeNumber(amount, 0),
      })),
    [updateData]
  )

  const applyPayday = useCallback(
    (amount, date = getLocalDate()) => {
      const incomeAmount = toNonNegativeNumber(amount, 0)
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
    },
    [updateData]
  )

  const addSavingsGoal = useCallback(
    (goal) => {
      const newGoal = { ...goal, id: goal.id || generateId() }
      updateData((current) => ({
        ...current,
        savingsGoals: [...current.savingsGoals, newGoal],
      }))
      return newGoal
    },
    [updateData]
  )

  const updateSavingsGoal = useCallback(
    (id, changes) =>
      updateData((current) => ({
        ...current,
        savingsGoals: current.savingsGoals.map((goal) =>
          goal.id === id ? { ...goal, ...changes } : goal
        ),
      })),
    [updateData]
  )

  const deleteSavingsGoal = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        savingsGoals: current.savingsGoals.filter((goal) => goal.id !== id),
      })),
    [updateData]
  )

  const addBill = useCallback(
    (bill) => {
      const amount = toNonNegativeNumber(roundCurrency(bill.amount, 0))
      const emiAmount = toNonNegativeNumber(
        roundCurrency(bill.emiAmount ?? 0, 0)
      )
      const newBill = {
        ...bill,
        id: bill.id || generateId(),
        title: String(bill.title || 'Bill').slice(0, 120),
        amount,
        emiAmount,
        dueDate: String(bill.dueDate || ''),
        paid: Boolean(bill.paid),
      }
      updateData((current) => ({
        ...current,
        bills: [...current.bills, newBill],
      }))
      return newBill
    },
    [updateData]
  )

  const updateBill = useCallback(
    (id, changes) =>
      updateData((current) => {
        let updatedBillRef = null
        const nextBills = current.bills.map((bill) => {
          if (bill.id !== id) return bill
          const nextTitle =
            changes.title !== undefined
              ? String(changes.title || bill.title).slice(0, 120)
              : bill.title
          const nextAmount =
            changes.amount !== undefined
              ? toNonNegativeNumber(roundCurrency(changes.amount, 0))
              : bill.amount
          const nextEmiAmount =
            changes.emiAmount !== undefined
              ? toNonNegativeNumber(roundCurrency(changes.emiAmount, 0))
              : toNonNegativeNumber(roundCurrency(bill.emiAmount, 0))
          const nextDueDate =
            changes.dueDate !== undefined
              ? String(changes.dueDate || '')
              : bill.dueDate
          updatedBillRef = {
            ...bill,
            ...changes,
            title: nextTitle,
            amount: nextAmount,
            emiAmount: nextEmiAmount,
            dueDate: nextDueDate,
          }
          return updatedBillRef
        })

        let nextLoans = current.loans
        if (updatedBillRef && (updatedBillRef.loanId || updatedBillRef.loanEmiId)) {
          const targetLoanId = updatedBillRef.loanId || updatedBillRef.loanEmiId
          nextLoans = current.loans.map((loan) => {
            if (loan.id !== targetLoanId) return loan
            const syncedEmi =
              updatedBillRef.emiAmount > 0
                ? updatedBillRef.emiAmount
                : updatedBillRef.amount
            const syncedDueDate =
              typeof updatedBillRef.dueDate === 'string' &&
              /^\d{4}-\d{2}-\d{2}$/.test(updatedBillRef.dueDate)
                ? updatedBillRef.dueDate
                : loan.dueDate
            return createLoanRecord({
              ...loan,
              emiAmount: syncedEmi > 0 ? syncedEmi : loan.emiAmount,
              monthlyEmi: syncedEmi > 0 ? syncedEmi : loan.monthlyEmi,
              dueDate: syncedDueDate,
              dueDay: syncedDueDate
                ? extractDueDay(syncedDueDate, loan.dueDay)
                : loan.dueDay,
            })
          })
        }

        return {
          ...current,
          bills: nextBills,
          loans: nextLoans,
        }
      }),
    [updateData]
  )

  const toggleBillPaid = useCallback(
    (id) => {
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
            const rawBillPay =
              Number(bill.emiAmount || 0) > 0 ? bill.emiAmount : bill.amount
            const amount = roundCurrency(rawBillPay || loan.emiAmount || 0)
            const alreadyPaid = loan.paidMonths.includes(monthKey)

            if (nextPaid && !alreadyPaid) {
              return {
                ...loan,
                remainingBalance: roundCurrency(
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
                remainingBalance: roundCurrency(
                  Number(loan.remainingBalance || 0) + amount
                ),
                paidMonths: loan.paidMonths.filter((m) => m !== monthKey),
                payments: loan.payments.filter(
                  (p) => !(p.type === 'EMI' && p.monthKey === monthKey)
                ),
              }
            }

            return loan
          })

          if (nextPaid) {
            const exists = current.transactions.some(
              (t) => t.billId === bill.id
            )
            if (!exists) {
              const txAmount = roundCurrency(
                Number(bill.emiAmount || 0) > 0
                  ? bill.emiAmount
                  : bill.amount || 0
              )
              updatedTransactions = [
                {
                  id: generateId(),
                  type: 'expense',
                  title: bill.title || 'Loan EMI',
                  category: 'Bills & EMI',
                  amount: txAmount,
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
    },
    [updateData]
  )

  const deleteBill = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        bills: current.bills.filter((bill) => bill.id !== id),
      })),
    [updateData]
  )

  const addLoanEmi = useCallback(
    (loan) => {
      const newLoan = createLoanRecord(loan)
      updateData((current) => {
        const monthKey = newLoan.dueDate
          ? getMonthKey(newLoan.dueDate)
          : getMonthKey()
        const shouldCreateBill =
          newLoan.active !== false &&
          newLoan.remainingBalance > 0 &&
          newLoan.emiAmount > 0 &&
          !current.bills.some(
            (bill) => bill.loanId === newLoan.id && bill.monthKey === monthKey
          )
        const generatedBill = shouldCreateBill
          ? {
              id: `${newLoan.id}-${monthKey}`,
              title: `${newLoan.name} EMI`,
              category: 'Bills & EMI',
              amount: newLoan.emiAmount,
              emiAmount: newLoan.emiAmount,
              dueDate: resolveLoanDueDate(monthKey, newLoan),
              paid: false,
              loanId: newLoan.id,
              loanEmiId: newLoan.id,
              monthKey,
            }
          : null

        return {
          ...current,
          loans: [...current.loans, newLoan],
          bills: generatedBill
            ? [...current.bills, generatedBill]
            : current.bills,
        }
      })
      return newLoan
    },
    [updateData]
  )

  const updateLoan = useCallback(
    (id, changes) =>
      updateData((current) => {
        let updatedLoanRecord = null
        const nextLoans = current.loans.map((loan) => {
          if (loan.id !== id) return loan
          updatedLoanRecord = createLoanRecord({ ...loan, ...changes })
          return updatedLoanRecord
        })

        const nextBills = updatedLoanRecord
          ? current.bills.map((bill) => {
              if ((bill.loanId !== id && bill.loanEmiId !== id) || bill.paid) {
                return bill
              }
              const targetMonth =
                bill.monthKey || getMonthKey(bill.dueDate || getLocalDate())
              return {
                ...bill,
                title: `${updatedLoanRecord.name} EMI`,
                amount: updatedLoanRecord.emiAmount,
                emiAmount: updatedLoanRecord.emiAmount,
                dueDate: resolveLoanDueDate(targetMonth, updatedLoanRecord),
              }
            })
          : current.bills

        return {
          ...current,
          loans: nextLoans,
          bills: nextBills,
        }
      }),
    [updateData]
  )

  const deleteLoanEmi = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        loans: current.loans.filter((loan) => loan.id !== id),
        bills: current.bills.filter(
          (bill) => bill.loanId !== id && bill.loanEmiId !== id
        ),
        transactions: current.transactions.filter((t) => t.loanId !== id),
      })),
    [updateData]
  )

  const applyLoanPayment = useCallback(
    ({ loanId, amount, paymentType = 'Extra', date = getLocalDate() }) => {
      const paymentAmount = toNonNegativeNumber(roundCurrency(amount, 0))
      if (paymentAmount <= 0) return null
      const targetLoan = dataRef.current.loans.find(
        (item) => item.id === loanId
      )
      if (!targetLoan) return null

      const monthKey = getMonthKey(date)
      const nextRemaining = roundCurrency(
        Number(targetLoan.remainingBalance || 0) - paymentAmount
      )
      const markMonthPaid = paymentType === 'EMI' || nextRemaining <= 0

      updateData((current) => ({
        ...current,
        loans: current.loans.map((item) => {
          if (item.id !== loanId) return item
          const updatedRemaining = roundCurrency(
            Number(item.remainingBalance || 0) - paymentAmount
          )
          const paidMonths =
            (paymentType === 'EMI' || updatedRemaining <= 0) &&
            !item.paidMonths.includes(monthKey)
              ? [...item.paidMonths, monthKey]
              : item.paidMonths
          return {
            ...item,
            remainingBalance: updatedRemaining,
            paidMonths,
            payments: [
              ...item.payments,
              {
                id: generateId(),
                date,
                type: paymentType,
                amount: paymentAmount,
                ...(paymentType === 'EMI' ? { monthKey } : {}),
              },
            ],
          }
        }),
        bills: markMonthPaid
          ? current.bills.map((bill) =>
              (bill.loanId === loanId || bill.loanEmiId === loanId) &&
              !bill.paid &&
              (!bill.monthKey || bill.monthKey === monthKey)
                ? { ...bill, paid: true }
                : bill
            )
          : current.bills,
        transactions: [
          {
            id: generateId(),
            type: 'expense',
            title: `${
              paymentType === 'EMI'
                ? 'EMI'
                : paymentType === 'Payoff'
                ? 'Loan Payoff'
                : 'Extra Payment'
            } - ${targetLoan.name}`,
            category: 'Bills & EMI',
            amount: paymentAmount,
            date,
            loanId,
          },
          ...current.transactions,
        ],
      }))

      return nextRemaining
    },
    [updateData]
  )

  const addExtraLoanPayment = useCallback(
    (loanId, amount, date = getLocalDate()) =>
      applyLoanPayment({ loanId, amount, paymentType: 'Extra', date }) !== null,
    [applyLoanPayment]
  )

  const payLoanEmi = useCallback(
    (loanId, date = getLocalDate()) => {
      const loan = dataRef.current.loans.find((item) => item.id === loanId)
      if (!loan) return null
      const emi = roundCurrency(loan.emiAmount || loan.monthlyEmi || 0)
      if (emi <= 0) return null
      return applyLoanPayment({
        loanId,
        amount: emi,
        paymentType: 'EMI',
        date,
      })
    },
    [applyLoanPayment]
  )

  const payOffLoan = useCallback(
    (loanId, date = getLocalDate()) => {
      const loan = dataRef.current.loans.find((item) => item.id === loanId)
      if (!loan) return null
      const remaining = roundCurrency(Number(loan.remainingBalance || 0))
      if (remaining <= 0) return null
      return applyLoanPayment({
        loanId,
        amount: remaining,
        paymentType: 'Payoff',
        date,
      })
    },
    [applyLoanPayment]
  )

  const payLiability = useCallback(
    (liabilityId, amount, paymentType = 'Payment', date = getLocalDate()) => {
      const paymentAmount = toNonNegativeNumber(roundCurrency(amount, 0))
      if (paymentAmount <= 0) return null
      const liability = dataRef.current.liabilities.find(
        (item) => item.id === liabilityId
      )
      if (!liability) return null

      const nextAmount = roundCurrency(
        Number(liability.amount || 0) - paymentAmount
      )

      updateData((current) => ({
        ...current,
        liabilities: current.liabilities.map((item) => {
          if (item.id !== liabilityId) return item
          return {
            ...item,
            amount: roundCurrency(Number(item.amount || 0) - paymentAmount),
            payments: [
              ...(item.payments || []),
              {
                id: generateId(),
                date,
                type: paymentType,
                amount: paymentAmount,
              },
            ],
          }
        }),
        transactions: [
          {
            id: generateId(),
            type: 'expense',
            title: `${paymentType} - ${liability.name}`,
            category: 'Bills & EMI',
            amount: paymentAmount,
            date,
            liabilityId,
          },
          ...current.transactions,
        ],
      }))

      return nextAmount
    },
    [updateData]
  )

  const ensureLoanEmiBills = useCallback(
    (monthKey = getMonthKey()) => {
      const [year, month] = monthKey.split('-').map(Number)
      if (!year || !month) return

      updateData((current) => {
        const newBills = []
        current.loans.forEach((loan) => {
          if (
            loan.active === false ||
            Number(loan.remainingBalance || 0) <= 0
          ) {
            return
          }
          if (loan.paidMonths.includes(monthKey)) return

          const existingBill = current.bills.some(
            (bill) => bill.loanId === loan.id && bill.monthKey === monthKey
          )
          if (existingBill) return

          const emiVal = roundCurrency(loan.emiAmount || loan.monthlyEmi || 0)
          const dueDate = resolveLoanDueDate(monthKey, loan)
          newBills.push({
            id: `${loan.id}-${monthKey}`,
            title: `${loan.name} EMI`,
            category: 'Bills & EMI',
            amount: emiVal,
            emiAmount: emiVal,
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
    },
    [updateData]
  )

  const setCategoryBudget = useCallback(
    (category, amount) =>
      updateData((current) => ({
        ...current,
        categoryBudgets: {
          ...current.categoryBudgets,
          [category]: toNonNegativeNumber(roundCurrency(amount, 0)),
        },
      })),
    [updateData]
  )

  const setFinancialItems = useCallback(
    (typeOrAssets, itemsOrLiabilities) => {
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
    },
    [updateData]
  )

  const updateSettings = useCallback(
    (changes) =>
      updateData((current) => ({
        ...current,
        settings: { ...current.settings, ...changes },
      })),
    [updateData]
  )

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
    updateBill,
    toggleBillPaid,
    deleteBill,
    addLoanEmi,
    updateLoan,
    deleteLoanEmi,
    addExtraLoanPayment,
    payLoanEmi,
    payOffLoan,
    payLiability,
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
