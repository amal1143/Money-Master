import { useCallback, useRef, useState } from 'react'
import { getLocalDate } from '../utils/dateUtils'
import {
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

const defaultPocketPool = {
  enabled: false,
  balance: 0,
  initialBalance: 0,
  endDate: '',
  daysPlanned: 30,
  topUps: [],
}

const VALID_PAY_FREQUENCIES = ['Daily', 'Weekly', 'Monthly']
const VALID_SPLIT_SECTIONS = ['needs', 'wants', 'savings']

const defaultPaydayRatios = {
  needs: 50,
  wants: 30,
  savings: 20,
}

const computeSectionsFromAmount = (baseAmount, ratios) => ({
  needs: roundCurrency((baseAmount * ratios.needs) / 100),
  wants: roundCurrency((baseAmount * ratios.wants) / 100),
  savings: roundCurrency((baseAmount * ratios.savings) / 100),
})

const defaultPaydaySections = {
  Daily: computeSectionsFromAmount(1000, defaultPaydayRatios),
  Weekly: computeSectionsFromAmount(6000, defaultPaydayRatios),
  Monthly: computeSectionsFromAmount(45000, defaultPaydayRatios),
}

const initialData = {
  currency: 'INR',
  transactions: [],
  dailyBudgets: {},
  tasks: [],
  monthlyIncome: 0,
  pocketPool: defaultPocketPool,
  bills: [],
  savingsGoals: [],
  assets: [],
  liabilities: [],
  loans: initialLoans,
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
    paydayFrequency: 'Daily',
    paydayRatios: defaultPaydayRatios,
    paydayDailyAmount: 1000,
    paydayWeeklyAmount: 6000,
    paydayMonthlyAmount: 45000,
    paydaySections: defaultPaydaySections,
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

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const toValidDate = (value, fallback = '') =>
  typeof value === 'string' && ISO_DATE_RE.test(value) ? value : fallback

const getMonthKey = (date = getLocalDate()) => String(date || '').slice(0, 7)

const resolveLoanDueDate = (monthKey, loan) => {
  if (toValidDate(loan?.dueDate) && loan.dueDate.slice(0, 7) === monthKey) {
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
  const rawDueDate = toValidDate(loan.dueDate)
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
          date: toValidDate(p.date, getLocalDate()),
          type: String(p.type || 'EMI').slice(0, 40),
        }))
      : [],
  }
}

const sanitizeDailyBudgets = (rawBudgets) => {
  if (!isObject(rawBudgets)) return {}
  const result = {}
  for (const [dateKey, amount] of Object.entries(rawBudgets)) {
    if (typeof dateKey === 'string' && ISO_DATE_RE.test(dateKey)) {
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

const sanitizePaydayRatios = (rawRatios) => {
  if (!isObject(rawRatios)) return defaultPaydayRatios
  const clampPct = (val, fallback) => {
    const n = roundCurrency(toSafeNumber(val, fallback), fallback)
    return Math.min(Math.max(n, 0), 100)
  }
  return {
    needs: clampPct(rawRatios.needs, defaultPaydayRatios.needs),
    wants: clampPct(rawRatios.wants, defaultPaydayRatios.wants),
    savings: clampPct(rawRatios.savings, defaultPaydayRatios.savings),
  }
}

const sanitizeSectionAmounts = (rawSection, fallbackSection) => {
  if (!isObject(rawSection)) return { ...fallbackSection }
  return {
    needs: toNonNegativeNumber(
      roundCurrency(rawSection.needs, fallbackSection.needs)
    ),
    wants: toNonNegativeNumber(
      roundCurrency(rawSection.wants, fallbackSection.wants)
    ),
    savings: toNonNegativeNumber(
      roundCurrency(rawSection.savings, fallbackSection.savings)
    ),
  }
}

const sanitizePaydaySections = (rawSections, bases, ratios) => {
  const src = isObject(rawSections) ? rawSections : {}
  return {
    Daily: sanitizeSectionAmounts(
      src.Daily,
      computeSectionsFromAmount(bases.Daily, ratios)
    ),
    Weekly: sanitizeSectionAmounts(
      src.Weekly,
      computeSectionsFromAmount(bases.Weekly, ratios)
    ),
    Monthly: sanitizeSectionAmounts(
      src.Monthly,
      computeSectionsFromAmount(bases.Monthly, ratios)
    ),
  }
}

const normalizePocketPool = (rawPool) => {
  const src = isObject(rawPool) ? rawPool : {}
  const balance = roundCurrency(toSafeNumber(src.balance, 0))
  const initialBalance = toNonNegativeNumber(
    roundCurrency(src.initialBalance ?? Math.max(0, balance), 0)
  )
  const rawEndDate = toValidDate(src.endDate)
  const rawDays = Math.trunc(toSafeNumber(src.daysPlanned, 30))
  const daysPlanned = Math.min(Math.max(rawDays > 0 ? rawDays : 30, 1), 3650)

  return {
    enabled: Boolean(src.enabled),
    balance,
    initialBalance,
    endDate: rawEndDate,
    daysPlanned,
    topUps: Array.isArray(src.topUps)
      ? src.topUps.filter(isObject).map((t) => ({
          id: String(t.id || generateId()),
          date: toValidDate(t.date, getLocalDate()),
          amount: toNonNegativeNumber(roundCurrency(t.amount, 0)),
          note: String(t.note || 'Top-up').slice(0, 100),
        }))
      : [],
  }
}

const adjustPoolOnDelta = (currentPool, delta, includeInitial = false) => {
  const pool = normalizePocketPool(currentPool)
  if (!pool.enabled || !Number.isFinite(delta) || delta === 0) return pool
  return {
    ...pool,
    balance: roundCurrency(pool.balance + delta),
    initialBalance:
      includeInitial && delta > 0
        ? roundCurrency(pool.initialBalance + delta)
        : pool.initialBalance,
  }
}

const normalizeData = (savedData = {}) => {
  const cleanSource = isObject(savedData) ? stripDangerousKeys(savedData) : {}
  const rawSettings = isObject(cleanSource.settings)
    ? cleanSource.settings
    : {}
  const safeAvatar = isSafeImageDataUrl(rawSettings.profileAvatar)
    ? String(rawSettings.profileAvatar || '').trim()
    : ''

  const cleanMonthlyIncome = toNonNegativeNumber(
    roundCurrency(cleanSource.monthlyIncome, 0)
  )
  const safeRatios = sanitizePaydayRatios(rawSettings.paydayRatios)
  const safeDailyBase = toNonNegativeNumber(
    roundCurrency(rawSettings.paydayDailyAmount ?? 1000, 1000)
  )
  const safeWeeklyBase = toNonNegativeNumber(
    roundCurrency(rawSettings.paydayWeeklyAmount ?? 6000, 6000)
  )
  const safeMonthlyBase = toNonNegativeNumber(
    roundCurrency(
      rawSettings.paydayMonthlyAmount ?? (cleanMonthlyIncome || 45000),
      cleanMonthlyIncome || 45000
    )
  )

  return {
    currency:
      typeof cleanSource.currency === 'string' && cleanSource.currency.trim()
        ? cleanSource.currency.trim().slice(0, 10)
        : 'INR',
    transactions: Array.isArray(cleanSource.transactions)
      ? cleanSource.transactions.filter(isObject).map((t) => {
          const { splitSection: rawSplit, ...restTx } = t
          return {
            ...restTx,
            id: String(t.id || generateId()),
            type: t.type === 'income' ? 'income' : 'expense',
            amount: toNonNegativeNumber(roundCurrency(t.amount, 0)),
            date: toValidDate(t.date, getLocalDate()),
            category: String(t.category || 'Other').slice(0, 60),
            title: String(t.title || t.category || '').slice(0, 160),
            ...(VALID_SPLIT_SECTIONS.includes(rawSplit)
              ? { splitSection: rawSplit }
              : {}),
          }
        })
      : [],
    dailyBudgets: sanitizeDailyBudgets(cleanSource.dailyBudgets),
    tasks: Array.isArray(cleanSource.tasks)
      ? cleanSource.tasks.filter(isObject).map((task) => ({
          ...task,
          id: String(task.id || generateId()),
          title: String(task.title || '').slice(0, 200),
          completed: Boolean(task.completed),
        }))
      : [],
    monthlyIncome: cleanMonthlyIncome,
    pocketPool: normalizePocketPool(cleanSource.pocketPool),
    bills: Array.isArray(cleanSource.bills)
      ? cleanSource.bills.filter(isObject).map((bill) => ({
          ...bill,
          id: String(bill.id || generateId()),
          title: String(bill.title || 'Bill').slice(0, 120),
          amount: toNonNegativeNumber(roundCurrency(bill.amount, 0)),
          emiAmount: toNonNegativeNumber(roundCurrency(bill.emiAmount, 0)),
          dueDate: toValidDate(bill.dueDate),
          paid: Boolean(bill.paid),
        }))
      : [],
    savingsGoals: Array.isArray(cleanSource.savingsGoals)
      ? cleanSource.savingsGoals.filter(isObject).map((goal) => ({
          ...goal,
          id: String(goal.id || generateId()),
          name: String(goal.name || 'Goal').slice(0, 120),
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
            dueDate: toValidDate(item.dueDate),
            payments: Array.isArray(item.payments)
              ? item.payments.filter(isObject).map((p) => ({
                  ...p,
                  id: String(p.id || generateId()),
                  amount: toNonNegativeNumber(roundCurrency(p.amount, 0)),
                  date: toValidDate(p.date, getLocalDate()),
                  type: String(p.type || 'Payment').slice(0, 40),
                }))
              : [],
          }
        })
      : [],
    loans: Array.isArray(cleanSource.loans)
      ? cleanSource.loans.filter(isObject).map(createLoanRecord)
      : initialLoans.map(createLoanRecord),
    categoryBudgets: sanitizeCategoryBudgets(cleanSource.categoryBudgets),
    settings: {
      ...initialData.settings,
      ...rawSettings,
      notes: String(rawSettings.notes || '').slice(0, 10000),
      profileName: String(rawSettings.profileName || 'Amal C').slice(0, 80),
      profileAvatar: safeAvatar,
      dismissedAlerts: sanitizeDismissedAlerts(rawSettings.dismissedAlerts),
      paydayFrequency: VALID_PAY_FREQUENCIES.includes(rawSettings.paydayFrequency)
        ? rawSettings.paydayFrequency
        : 'Daily',
      paydayRatios: safeRatios,
      paydayDailyAmount: safeDailyBase,
      paydayWeeklyAmount: safeWeeklyBase,
      paydayMonthlyAmount: safeMonthlyBase,
      paydaySections: sanitizePaydaySections(
        rawSettings.paydaySections,
        {
          Daily: safeDailyBase,
          Weekly: safeWeeklyBase,
          Monthly: safeMonthlyBase,
        },
        safeRatios
      ),
    },
  }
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
    const schemaValidators = {
      currency: (v) => typeof v === 'string' && v.trim().length > 0,
      transactions: Array.isArray,
      dailyBudgets: isObject,
      tasks: Array.isArray,
      monthlyIncome: (v) => Number.isFinite(Number(v)),
      pocketPool: isObject,
      bills: Array.isArray,
      savingsGoals: Array.isArray,
      loans: Array.isArray,
      assets: Array.isArray,
      liabilities: Array.isArray,
      categoryBudgets: isObject,
      settings: isObject,
    }
    const presentKeys = Object.keys(schemaValidators).filter((key) =>
      Object.prototype.hasOwnProperty.call(backupData, key)
    )
    if (presentKeys.length === 0) return false
    return presentKeys.every((key) => schemaValidators[key](backupData[key]))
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
      const txAmount = toNonNegativeNumber(roundCurrency(transaction.amount, 0))
      const isIncome = transaction.type === 'income'
      let createdTx = null

      updateData((current) => {
        const poolEnabled = Boolean(current.pocketPool?.enabled)
        const shouldDeduct = poolEnabled && !isIncome && txAmount > 0
        const shouldCredit =
          poolEnabled && isIncome && !transaction.skipPoolSync && txAmount > 0

        createdTx = {
          ...transaction,
          amount: txAmount,
          id: transaction.id || generateId(),
          createdAt: transaction.createdAt || new Date().toISOString(),
          poolDeducted: shouldDeduct,
          poolCredited: shouldCredit,
        }

        const nextPool = shouldDeduct
          ? adjustPoolOnDelta(current.pocketPool, -txAmount)
          : shouldCredit
          ? adjustPoolOnDelta(current.pocketPool, txAmount, true)
          : current.pocketPool

        return {
          ...current,
          pocketPool: nextPool,
          transactions: [createdTx, ...current.transactions],
        }
      })

      return createdTx
    },
    [updateData]
  )

  const deleteTransaction = useCallback(
    (id) =>
      updateData((current) => {
        const target = current.transactions.find((item) => item.id === id)
        let nextPool = current.pocketPool
        if (target && current.pocketPool?.enabled) {
          const amt = toNonNegativeNumber(roundCurrency(target.amount, 0))
          if (target.poolDeducted && amt > 0) {
            nextPool = adjustPoolOnDelta(current.pocketPool, amt)
          } else if (target.poolCredited && amt > 0) {
            nextPool = adjustPoolOnDelta(current.pocketPool, -amt)
          }
        }
        return {
          ...current,
          pocketPool: nextPool,
          transactions: current.transactions.filter((item) => item.id !== id),
        }
      }),
    [updateData]
  )

  const configurePocketPool = useCallback(
    ({
      enabled,
      balance,
      initialBalance,
      daysPlanned,
      endDate,
      dailyBudgetDate,
      dailyBudgetAmount,
    } = {}) =>
      updateData((current) => {
        const prevPool = normalizePocketPool(current.pocketPool)
        const nextBalance =
          balance !== undefined
            ? roundCurrency(toSafeNumber(balance, 0))
            : prevPool.balance
        const nextInitial =
          initialBalance !== undefined
            ? toNonNegativeNumber(roundCurrency(initialBalance, 0))
            : balance !== undefined
            ? Math.max(0, nextBalance)
            : prevPool.initialBalance
        const nextPool = normalizePocketPool({
          ...prevPool,
          enabled: enabled !== undefined ? Boolean(enabled) : prevPool.enabled,
          balance: nextBalance,
          initialBalance: nextInitial,
          daysPlanned:
            daysPlanned !== undefined ? daysPlanned : prevPool.daysPlanned,
          endDate: endDate !== undefined ? endDate : prevPool.endDate,
        })

        const nextDailyBudgets =
          dailyBudgetDate && dailyBudgetAmount !== undefined
            ? {
                ...current.dailyBudgets,
                [dailyBudgetDate]: toNonNegativeNumber(
                  roundCurrency(dailyBudgetAmount, 0)
                ),
              }
            : current.dailyBudgets

        return {
          ...current,
          pocketPool: nextPool,
          dailyBudgets: nextDailyBudgets,
        }
      }),
    [updateData]
  )

  const togglePocketPoolMode = useCallback(
    (enabled) =>
      updateData((current) => {
        const prevPool = normalizePocketPool(current.pocketPool)
        return {
          ...current,
          pocketPool: {
            ...prevPool,
            enabled: typeof enabled === 'boolean' ? enabled : !prevPool.enabled,
          },
        }
      }),
    [updateData]
  )

  const topUpPocketPool = useCallback(
    (amount, note = 'Pocket Pool Top-up', date = getLocalDate()) => {
      const topUpVal = toNonNegativeNumber(roundCurrency(amount, 0))
      if (topUpVal <= 0) return null

      let updatedBalance = null
      updateData((current) => {
        const prevPool = normalizePocketPool(current.pocketPool)
        const nextBalance = roundCurrency(prevPool.balance + topUpVal)
        updatedBalance = nextBalance
        const cleanNote = String(note || 'Pocket Pool Top-up').trim() || 'Pocket Pool Top-up'
        const topUpEntry = {
          id: generateId(),
          date,
          amount: topUpVal,
          note: cleanNote.slice(0, 100),
        }

        return {
          ...current,
          pocketPool: {
            ...prevPool,
            enabled: true,
            balance: nextBalance,
            initialBalance: roundCurrency(prevPool.initialBalance + topUpVal),
            topUps: [topUpEntry, ...prevPool.topUps],
          },
          transactions: [
            {
              id: generateId(),
              type: 'income',
              title: topUpEntry.note,
              category: 'Pocket Pool',
              amount: topUpVal,
              date,
              poolTopUp: true,
              poolCredited: true,
              createdAt: new Date().toISOString(),
            },
            ...current.transactions,
          ],
        }
      })
      return updatedBalance
    },
    [updateData]
  )

  const setDailyBudget = useCallback(
    (date, amount) =>
      updateData((current) => ({
        ...current,
        dailyBudgets: {
          ...current.dailyBudgets,
          [date]: toNonNegativeNumber(roundCurrency(amount, 0)),
        },
      })),
    [updateData]
  )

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

  const setMonthlyIncome = useCallback(
    (amount) =>
      updateData((current) => ({
        ...current,
        monthlyIncome: toNonNegativeNumber(roundCurrency(amount, 0)),
      })),
    [updateData]
  )

  const applyPayday = useCallback(
    (amount, date = getLocalDate()) => {
      const incomeAmount = toNonNegativeNumber(roundCurrency(amount, 0))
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

          let nextPocketPool = current.pocketPool
          if (nextPaid) {
            const exists = current.transactions.some(
              (t) => t.billId === bill.id
            )
            if (!exists) {
              const matchedLoan = current.loans.find((l) => l.id === loanId)
              const rawBillPay =
                Number(bill.emiAmount || 0) > 0 ? bill.emiAmount : bill.amount
              const txAmount = roundCurrency(
                rawBillPay || matchedLoan?.emiAmount || 0
              )
              const poolEnabled =
                Boolean(current.pocketPool?.enabled) && txAmount > 0
              if (poolEnabled) {
                nextPocketPool = adjustPoolOnDelta(
                  current.pocketPool,
                  -txAmount
                )
              }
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
                  poolDeducted: poolEnabled,
                },
                ...current.transactions,
              ]
            }
          } else {
            const removedBillTx = current.transactions.find(
              (t) => t.billId === bill.id
            )
            if (removedBillTx?.poolDeducted) {
              nextPocketPool = adjustPoolOnDelta(
                current.pocketPool,
                Number(removedBillTx.amount || 0)
              )
            }
            updatedTransactions = current.transactions.filter(
              (t) => t.billId !== bill.id
            )
          }

          const updatedBills = current.bills.map((item) =>
            item.id === id ? { ...item, paid: nextPaid } : item
          )

          return {
            ...current,
            pocketPool: nextPocketPool,
            bills: updatedBills,
            loans: updatedLoans,
            transactions: updatedTransactions,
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

      updateData((current) => {
        const poolEnabled = Boolean(current.pocketPool?.enabled)
        let matchedBillId
        const nextBills = markMonthPaid
          ? current.bills.map((bill) => {
              if (
                (bill.loanId === loanId || bill.loanEmiId === loanId) &&
                !bill.paid &&
                (!bill.monthKey || bill.monthKey === monthKey)
              ) {
                if (!matchedBillId && paymentType === 'EMI') {
                  matchedBillId = bill.id
                }
                return { ...bill, paid: true }
              }
              return bill
            })
          : current.bills

        return {
          ...current,
          pocketPool: poolEnabled
            ? adjustPoolOnDelta(current.pocketPool, -paymentAmount)
            : current.pocketPool,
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
          bills: nextBills,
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
              ...(matchedBillId ? { billId: matchedBillId } : {}),
              poolDeducted: poolEnabled,
            },
            ...current.transactions,
          ],
        }
      })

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

      updateData((current) => {
        const poolEnabled = Boolean(current.pocketPool?.enabled)
        return {
          ...current,
          pocketPool: poolEnabled
            ? adjustPoolOnDelta(current.pocketPool, -paymentAmount)
            : current.pocketPool,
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
              poolDeducted: poolEnabled,
            },
            ...current.transactions,
          ],
        }
      })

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
          if (emiVal <= 0) return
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
    monthlyIncome: data.monthlyIncome,
    bills: data.bills,
    savingsGoals: data.savingsGoals,
    assets: data.assets,
    liabilities: data.liabilities,
    loans: data.loans,
    categoryBudgets: data.categoryBudgets,
    settings: data.settings,
    pocketPool: data.pocketPool,
    setCurrency,
    addTransaction,
    deleteTransaction,
    configurePocketPool,
    togglePocketPoolMode,
    topUpPocketPool,
    setDailyBudget,
    addTask,
    toggleTask,
    deleteTask,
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
