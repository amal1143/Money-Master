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

const defaultPocketPool = {
  enabled: false,
  balance: 0,
  initialBalance: 0,
  endDate: '',
  daysPlanned: 30,
  carryoverUnused: false,
  configuredAt: '',
  topUps: [],
}

const VALID_PAY_FREQUENCIES = ['Daily', 'Weekly', 'Monthly']
const VALID_SPLIT_SECTIONS = ['needs', 'wants', 'savings', 'mom']
const VALID_INCENTIVE_CATEGORIES = [
  'Incentive',
  'Bonus',
  'Overtime',
  'Commission',
  'Gift / cash',
  'Other',
]

const defaultPaydayRatios = {
  needs: 50,
  wants: 30,
  savings: 20,
  mom: 0,
}

const computeSectionsFromAmount = (baseAmount, ratios) => ({
  needs: roundCurrency((baseAmount * (ratios.needs || 0)) / 100),
  wants: roundCurrency((baseAmount * (ratios.wants || 0)) / 100),
  savings: roundCurrency((baseAmount * (ratios.savings || 0)) / 100),
  mom: roundCurrency((baseAmount * (ratios.mom || 0)) / 100),
})

const defaultPaydaySections = {
  Daily: computeSectionsFromAmount(0, defaultPaydayRatios),
  Weekly: computeSectionsFromAmount(0, defaultPaydayRatios),
  Monthly: computeSectionsFromAmount(0, defaultPaydayRatios),
}

const initialData = {
  currency: 'INR',
  transactions: [],
  dailyBudgets: {},
  tasks: [],
  monthlyIncome: 0,
  pocketPool: defaultPocketPool,
  bills: [],
  workLogs: [],
  incentiveBonuses: [],
  friendDebts: [],
  friendLoans: [],
  interestLendings: [],
  interestReceipts: [],
  creditCards: [],
  savingsGoals: [],
  assets: [],
  liabilities: [],
  loans: [],
  categoryBudgets: {},
  settings: {
    notes: '',
    profileName: 'User',
    profileAvatar: '',
    dismissedAlerts: {},
    paydayFrequency: 'Daily',
    paydayRatios: defaultPaydayRatios,
    paydayDailyAmount: 0,
    paydayWeeklyAmount: 0,
    paydayMonthlyAmount: 0,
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
  const entryKind = loan.entryKind === 'emi' ? 'emi' : 'loan'
  const emiAmount = toNonNegativeNumber(
    roundCurrency(loan.emiAmount ?? loan.monthlyEmi ?? 0)
  )
  const rawTotal =
    loan.principalAmount ?? loan.totalAmount ?? undefined
  const parsedCount =
    loan.emiCount !== undefined && loan.emiCount !== null && loan.emiCount !== ''
      ? Math.max(0, Math.trunc(toSafeNumber(loan.emiCount, 0)))
      : null
  const principalAmount = toNonNegativeNumber(
    roundCurrency(
      rawTotal !== undefined && Number(rawTotal) > 0
        ? rawTotal
        : parsedCount && emiAmount > 0
          ? roundCurrency(parsedCount * emiAmount)
          : 0
    )
  )
  const emiCount =
    parsedCount !== null
      ? parsedCount
      : emiAmount > 0 && principalAmount > 0
        ? Math.ceil(principalAmount / emiAmount)
        : 0
  const remainingBalance = roundCurrency(
    toSafeNumber(loan.remainingBalance ?? principalAmount)
  )
  const remainingEmis =
    loan.remainingEmis !== undefined &&
    loan.remainingEmis !== null &&
    loan.remainingEmis !== ''
      ? Math.max(0, Math.trunc(toSafeNumber(loan.remainingEmis, 0)))
      : remainingBalance <= 0
        ? 0
        : emiAmount > 0
          ? Math.ceil(remainingBalance / emiAmount)
          : emiCount
  const rawDueDate = toValidDate(loan.dueDate)
  const dueDay =
    loan.dueDay !== undefined && loan.dueDay !== null && loan.dueDay !== ''
      ? Math.min(Math.max(Math.trunc(toSafeNumber(loan.dueDay, 5)) || 1, 1), 31)
      : extractDueDay(rawDueDate, 5)

  return {
    id: String(loan.id || generateId()),
    entryKind,
    name: String(loan.name || (entryKind === 'emi' ? 'New EMI' : 'New Loan')).slice(0, 120),
    principalAmount,
    totalAmount: toNonNegativeNumber(
      roundCurrency(loan.totalAmount ?? principalAmount)
    ),
    emiAmount,
    monthlyEmi: toNonNegativeNumber(roundCurrency(loan.monthlyEmi ?? emiAmount)),
    emiCount,
    remainingEmis,
    dueDay,
    dueDate: rawDueDate,
    remainingBalance,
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
      const cleanAmt = toNonNegativeNumber(roundCurrency(amount, 0))
      if (cleanAmt > 0) {
        result[cat.trim()] = cleanAmt
      }
    }
  }
  return result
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
    mom: clampPct(rawRatios.mom, defaultPaydayRatios.mom),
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
    mom: toNonNegativeNumber(
      roundCurrency(rawSection.mom, fallbackSection.mom || 0)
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

const sanitizeFriendLedger = (
  rawList,
  { defaultName, doneKey, logKey, defaultNote }
) =>
  Array.isArray(rawList)
    ? rawList.filter(isObject).map((item) => {
        const totalAmount = toNonNegativeNumber(
          roundCurrency(item.totalAmount, 0)
        )
        const remainingBalance = toNonNegativeNumber(
          roundCurrency(item.remainingBalance ?? totalAmount, 0)
        )
        const doneAmount = toNonNegativeNumber(
          roundCurrency(
            item[doneKey] ?? Math.max(0, totalAmount - remainingBalance),
            0
          )
        )
        return {
          id: String(item.id || generateId()),
          name: String(item.name || defaultName).slice(0, 100),
          totalAmount,
          [doneKey]: doneAmount,
          remainingBalance,
          dueDate: toValidDate(item.dueDate),
          note: String(item.note || '').slice(0, 200),
          settled: Boolean(item.settled) || remainingBalance <= 0,
          [logKey]: Array.isArray(item[logKey])
            ? item[logKey].filter(isObject).map((entry) => ({
                id: String(entry.id || generateId()),
                amount: toNonNegativeNumber(roundCurrency(entry.amount, 0)),
                date: toValidDate(entry.date, getLocalDate()),
                note: String(entry.note || defaultNote).slice(0, 100),
              }))
            : [],
        }
      })
    : []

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
    carryoverUnused: Boolean(src.carryoverUnused),
    configuredAt: typeof src.configuredAt === 'string' ? src.configuredAt : '',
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
    roundCurrency(rawSettings.paydayDailyAmount ?? 0, 0)
  )
  const safeWeeklyBase = toNonNegativeNumber(
    roundCurrency(rawSettings.paydayWeeklyAmount ?? 0, 0)
  )
  const safeMonthlyBase = toNonNegativeNumber(
    roundCurrency(rawSettings.paydayMonthlyAmount ?? 0, 0)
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
      ? cleanSource.bills.filter(isObject).map((bill) => {
          const isLoanLinked = Boolean(bill.loanId || bill.loanEmiId)
          const defaultLabel =
            bill.billType === 'recharge'
              ? 'Mobile / Wi-Fi Recharge'
              : 'Utility Bill'
          return {
            ...bill,
            id: String(bill.id || generateId()),
            title: String(bill.title || defaultLabel).slice(0, 120),
            billType: bill.billType === 'recharge' ? 'recharge' : 'bill',
            serviceTag: String(bill.serviceTag || '').slice(0, 40),
            amount: toNonNegativeNumber(roundCurrency(bill.amount, 0)),
            emiAmount: isLoanLinked
              ? toNonNegativeNumber(roundCurrency(bill.emiAmount, 0))
              : 0,
            dueDate: toValidDate(bill.dueDate),
            paid: Boolean(bill.paid),
          }
        })
      : [],
    friendDebts: sanitizeFriendLedger(cleanSource.friendDebts, {
      defaultName: 'Friend',
      doneKey: 'paidAmount',
      logKey: 'payments',
      defaultNote: 'Repayment',
    }),
    friendLoans: sanitizeFriendLedger(cleanSource.friendLoans, {
      defaultName: 'Borrower',
      doneKey: 'receivedAmount',
      logKey: 'receipts',
      defaultNote: 'Received',
    }),
    interestLendings: Array.isArray(cleanSource.interestLendings)
      ? cleanSource.interestLendings.filter(isObject).map((item) => {
          const principalAmount = toNonNegativeNumber(
            roundCurrency(item.principalAmount, 0)
          )
          const remainingPrincipal = toNonNegativeNumber(
            roundCurrency(item.remainingPrincipal ?? principalAmount, 0)
          )
          return {
            id: String(item.id || generateId()),
            borrowerName: String(item.borrowerName || 'Borrower').slice(0, 100),
            principalAmount,
            remainingPrincipal,
            interestPerThousand: toNonNegativeNumber(
              roundCurrency(
                item.interestPerThousand !== undefined
                  ? item.interestPerThousand
                  : 100,
                100
              )
            ),
            date: toValidDate(
              item.date || item.startDate || item.dueDate,
              getLocalDate()
            ),
            note: String(item.note || '').slice(0, 200),
            settled: Boolean(item.settled) || remainingPrincipal <= 0,
            principalPayments: Array.isArray(item.principalPayments)
              ? item.principalPayments.filter(isObject).map((p) => ({
                  id: String(p.id || generateId()),
                  amount: toNonNegativeNumber(roundCurrency(p.amount, 0)),
                  date: toValidDate(p.date, getLocalDate()),
                  note: String(p.note || 'Principal').slice(0, 100),
                }))
              : [],
          }
        })
      : [],
    interestReceipts: Array.isArray(cleanSource.interestReceipts)
      ? cleanSource.interestReceipts.filter(isObject).map((r) => ({
          id: String(r.id || generateId()),
          lendingId: r.lendingId ? String(r.lendingId) : '',
          borrowerName: String(r.borrowerName || 'Borrower').slice(0, 100),
          amount: toNonNegativeNumber(roundCurrency(r.amount, 0)),
          date: toValidDate(r.date, getLocalDate()),
          note: String(r.note || 'Interest received').slice(0, 160),
        }))
      : [],
    creditCards: Array.isArray(cleanSource.creditCards)
      ? cleanSource.creditCards.filter(isObject).map((card) => {
          const billAmount = toNonNegativeNumber(
            roundCurrency(card.billAmount, 0)
          )
          const remainingBill = toNonNegativeNumber(
            roundCurrency(card.remainingBill ?? billAmount, 0)
          )
          const safeCardImage = isSafeImageDataUrl(card.cardImage)
            ? String(card.cardImage || '').trim()
            : ''
          return {
            id: String(card.id || generateId()),
            name: String(card.name || 'Credit Card').slice(0, 100),
            last4: String(card.last4 || '').replace(/\D/g, '').slice(0, 4),
            billAmount,
            remainingBill,
            minDue: toNonNegativeNumber(roundCurrency(card.minDue, 0)),
            apr: toNonNegativeNumber(roundCurrency(card.apr, 0)),
            dueDate: toValidDate(card.dueDate),
            cardStyle: ['emerald', 'obsidian', 'cobalt', 'gold'].includes(
              card.cardStyle
            )
              ? card.cardStyle
              : 'emerald',
            cardImage: safeCardImage,
            paid: Boolean(card.paid) || (billAmount > 0 && remainingBill <= 0),
            payments: Array.isArray(card.payments)
              ? card.payments.filter(isObject).map((p) => ({
                  id: String(p.id || generateId()),
                  amount: toNonNegativeNumber(roundCurrency(p.amount, 0)),
                  date: toValidDate(p.date, getLocalDate()),
                  type: String(p.type || 'Bill Pay').slice(0, 40),
                }))
              : [],
          }
        })
      : [],
    workLogs: Array.isArray(cleanSource.workLogs)
      ? cleanSource.workLogs.filter(isObject).map((log) => ({
          id: String(log.id || generateId()),
          date: toValidDate(log.date, getLocalDate()),
          place: ['Home', 'Work Site', 'Shop'].includes(log.place)
            ? log.place
            : 'Work Site',
          category: String(log.category || 'Work / Labor').slice(0, 60),
          note: String(log.note || '').slice(0, 1000),
          amount: toNonNegativeNumber(roundCurrency(log.amount, 0)),
          createdAt: String(log.createdAt || new Date().toISOString()),
        }))
      : [],
    incentiveBonuses: Array.isArray(cleanSource.incentiveBonuses)
      ? cleanSource.incentiveBonuses.filter(isObject).map((item) => {
          const validDate = toValidDate(item.date, getLocalDate())
          const splitLikePay = Boolean(item.splitLikePay)
          const splitFreq = VALID_PAY_FREQUENCIES.includes(item.splitFreq)
            ? item.splitFreq
            : 'Daily'
          const rawSplit = isObject(item.splitAmounts) ? item.splitAmounts : null
          return {
            id: String(item.id || generateId()),
            category: VALID_INCENTIVE_CATEGORIES.includes(item.category)
              ? item.category
              : 'Bonus',
            amount: toNonNegativeNumber(roundCurrency(item.amount, 0)),
            note: String(item.note || '').slice(0, 200),
            date: validDate,
            monthKey: getMonthKey(validDate),
            splitLikePay,
            splitFreq,
            splitAmounts:
              splitLikePay && rawSplit
                ? {
                    needs: toNonNegativeNumber(roundCurrency(rawSplit.needs, 0)),
                    wants: toNonNegativeNumber(roundCurrency(rawSplit.wants, 0)),
                    savings: toNonNegativeNumber(
                      roundCurrency(rawSplit.savings, 0)
                    ),
                    mom: toNonNegativeNumber(roundCurrency(rawSplit.mom, 0)),
                  }
                : null,
            createdAt: String(item.createdAt || new Date().toISOString()),
          }
        })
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
      : [],
    categoryBudgets: sanitizeCategoryBudgets(cleanSource.categoryBudgets),
    settings: {
      ...initialData.settings,
      ...rawSettings,
      notes: String(rawSettings.notes || '').slice(0, 10000),
      profileName: String(rawSettings.profileName || 'User').slice(0, 80),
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
      workLogs: Array.isArray,
      incentiveBonuses: Array.isArray,
      friendDebts: Array.isArray,
      friendLoans: Array.isArray,
      interestLendings: Array.isArray,
      interestReceipts: Array.isArray,
      creditCards: Array.isArray,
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
      if (updatedData === currentData) return currentData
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
        const wantsPoolDeduct = Boolean(transaction.deductPool)
        const shouldDeduct =
          poolEnabled && !isIncome && wantsPoolDeduct && txAmount > 0
        const shouldCredit =
          poolEnabled && isIncome && Boolean(transaction.creditPool) && txAmount > 0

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
          const configuredAt = current.pocketPool?.configuredAt || ''
          const isPostConfigure =
            !configuredAt || !target.createdAt || target.createdAt >= configuredAt
          if (target.poolDeducted && amt > 0 && isPostConfigure) {
            nextPool = adjustPoolOnDelta(current.pocketPool, amt)
          } else if (target.poolCredited && amt > 0 && isPostConfigure) {
            nextPool = adjustPoolOnDelta(current.pocketPool, -amt)
          }
        }
        let nextSettings = current.settings
        let nextIncentives = current.incentiveBonuses || []
        if (target?.incentiveId) {
          const matchedBonus = nextIncentives.find(
            (b) => b.id === target.incentiveId
          )
          nextIncentives = nextIncentives.filter(
            (b) => b.id !== target.incentiveId
          )
          if (matchedBonus?.splitLikePay && matchedBonus.splitAmounts) {
            const freq = VALID_PAY_FREQUENCIES.includes(matchedBonus.splitFreq)
              ? matchedBonus.splitFreq
              : 'Daily'
            const prevSec = current.settings?.paydaySections?.[freq] || {
              needs: 0,
              wants: 0,
              savings: 0,
              mom: 0,
            }
            const baseKey =
              freq === 'Daily'
                ? 'paydayDailyAmount'
                : freq === 'Weekly'
                ? 'paydayWeeklyAmount'
                : 'paydayMonthlyAmount'
            const prevBase = toNonNegativeNumber(
              roundCurrency(current.settings?.[baseKey] ?? 0, 0)
            )
            nextSettings = {
              ...current.settings,
              [baseKey]: Math.max(
                0,
                roundCurrency(prevBase - Number(matchedBonus.amount || 0))
              ),
              paydaySections: {
                ...(current.settings?.paydaySections || {}),
                [freq]: {
                  needs: Math.max(
                    0,
                    roundCurrency(
                      Number(prevSec.needs || 0) -
                        Number(matchedBonus.splitAmounts.needs || 0)
                    )
                  ),
                  wants: Math.max(
                    0,
                    roundCurrency(
                      Number(prevSec.wants || 0) -
                        Number(matchedBonus.splitAmounts.wants || 0)
                    )
                  ),
                  savings: Math.max(
                    0,
                    roundCurrency(
                      Number(prevSec.savings || 0) -
                        Number(matchedBonus.splitAmounts.savings || 0)
                    )
                  ),
                  mom: Math.max(
                    0,
                    roundCurrency(
                      Number(prevSec.mom || 0) -
                        Number(matchedBonus.splitAmounts.mom || 0)
                    )
                  ),
                },
              },
            }
          }
        }
        return {
          ...current,
          settings: nextSettings,
          pocketPool: nextPool,
          incentiveBonuses: nextIncentives,
          ...(target?.interestReceiptId
            ? {
                interestReceipts: (current.interestReceipts || []).filter(
                  (r) => r.id !== target.interestReceiptId
                ),
              }
            : {}),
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
      carryoverUnused,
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
          carryoverUnused:
            carryoverUnused !== undefined
              ? Boolean(carryoverUnused)
              : prevPool.carryoverUnused,
          configuredAt:
            balance !== undefined ? new Date().toISOString() : prevPool.configuredAt,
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
      const isLoanLinked = Boolean(bill.loanId || bill.loanEmiId)
      const emiAmount = isLoanLinked
        ? toNonNegativeNumber(roundCurrency(bill.emiAmount ?? 0, 0))
        : 0
      const resolvedBillType = bill.billType === 'recharge' ? 'recharge' : 'bill'
      const defaultLabel =
        resolvedBillType === 'recharge'
          ? 'Mobile / Wi-Fi Recharge'
          : 'Utility Bill'
      const newBill = {
        ...bill,
        id: bill.id || generateId(),
        title: String(bill.title || defaultLabel).slice(0, 120),
        billType: resolvedBillType,
        serviceTag: String(bill.serviceTag || '').slice(0, 40),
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
          const isLoanLinked = Boolean(bill.loanId || bill.loanEmiId)
          const nextEmiAmount = isLoanLinked
            ? changes.emiAmount !== undefined
              ? toNonNegativeNumber(roundCurrency(changes.emiAmount, 0))
              : toNonNegativeNumber(roundCurrency(bill.emiAmount, 0))
            : 0
          const nextDueDate =
            changes.dueDate !== undefined
              ? String(changes.dueDate || '')
              : bill.dueDate
          const nextBillType =
            changes.billType !== undefined
              ? changes.billType === 'recharge'
                ? 'recharge'
                : 'bill'
              : bill.billType === 'recharge'
              ? 'recharge'
              : 'bill'
          const nextServiceTag =
            changes.serviceTag !== undefined
              ? String(changes.serviceTag || '').slice(0, 40)
              : String(bill.serviceTag || '')
          updatedBillRef = {
            ...bill,
            ...changes,
            title: nextTitle,
            billType: nextBillType,
            serviceTag: nextServiceTag,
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
        let nextPocketPool = current.pocketPool
        const loanId = bill.loanId || bill.loanEmiId

        if (loanId) {
          updatedLoans = current.loans.map((loan) => {
            if (loan.id !== loanId) return loan
            const monthKey =
              bill.monthKey || getMonthKey(bill.dueDate || getLocalDate())
            const rawBillPay =
              Number(bill.emiAmount || 0) > 0 ? bill.emiAmount : bill.amount
            const amount = roundCurrency(rawBillPay || loan.emiAmount || 0)
            const alreadyPaid = loan.paidMonths.includes(monthKey)

            if (nextPaid && !alreadyPaid) {
              const updatedRemaining = roundCurrency(
                Number(loan.remainingBalance || 0) - amount
              )
              const prevEmis =
                loan.remainingEmis !== undefined
                  ? Math.max(0, Math.trunc(toSafeNumber(loan.remainingEmis, 0)))
                  : amount > 0 && Number(loan.remainingBalance || 0) > 0
                    ? Math.ceil(Number(loan.remainingBalance || 0) / amount)
                    : 0
              const nextRemainingEmis =
                updatedRemaining <= 0 ? 0 : Math.max(0, prevEmis - 1)
              return {
                ...loan,
                remainingBalance: updatedRemaining,
                remainingEmis: nextRemainingEmis,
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
              const updatedRemaining = roundCurrency(
                Number(loan.remainingBalance || 0) + amount
              )
              const prevEmis = Math.max(
                0,
                Math.trunc(toSafeNumber(loan.remainingEmis, 0))
              )
              const maxEmis =
                loan.emiCount > 0 ? loan.emiCount : prevEmis + 1
              const nextRemainingEmis =
                updatedRemaining <= 0
                  ? 0
                  : Math.min(maxEmis, prevEmis + 1)
              return {
                ...loan,
                remainingBalance: updatedRemaining,
                remainingEmis: nextRemainingEmis,
                paidMonths: loan.paidMonths.filter((m) => m !== monthKey),
                payments: loan.payments.filter(
                  (p) => !(p.type === 'EMI' && p.monthKey === monthKey)
                ),
              }
            }

            return loan
          })
        }

        if (nextPaid) {
          const exists = current.transactions.some((t) => t.billId === bill.id)
          if (!exists) {
            const matchedLoan = loanId
              ? current.loans.find((l) => l.id === loanId)
              : null
            const rawBillPay =
              Number(bill.emiAmount || 0) > 0 ? bill.emiAmount : bill.amount
            const txAmount = roundCurrency(
              rawBillPay || matchedLoan?.emiAmount || 0
            )
            const poolEnabled =
              Boolean(current.pocketPool?.enabled) && txAmount > 0
            if (poolEnabled) {
              nextPocketPool = adjustPoolOnDelta(current.pocketPool, -txAmount)
            }
            if (txAmount > 0) {
              updatedTransactions = [
                {
                  id: generateId(),
                  type: 'expense',
                  title:
                    bill.billType === 'recharge'
                      ? `${bill.title} (${bill.serviceTag || 'Recharge'})`
                      : bill.title || 'Bill / EMI',
                  category: 'Bills & EMI',
                  amount: txAmount,
                  date: bill.dueDate || getLocalDate(),
                  ...(loanId ? { loanId } : {}),
                  billId: bill.id,
                  poolDeducted: poolEnabled,
                  createdAt: new Date().toISOString(),
                },
                ...current.transactions,
              ]
            }
          }
        } else {
          const removedBillTx = current.transactions.find(
            (t) => t.billId === bill.id
          )
          const configuredAt = current.pocketPool?.configuredAt || ''
          const isPostConfigure =
            !configuredAt ||
            !removedBillTx?.createdAt ||
            removedBillTx.createdAt >= configuredAt
          if (removedBillTx?.poolDeducted && isPostConfigure) {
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

  const addFriendDebt = useCallback(
    ({ name, totalAmount, dueDate = '', note = '' }) => {
      const total = toNonNegativeNumber(roundCurrency(totalAmount, 0))
      if (!String(name || '').trim() || total <= 0) return null
      const entry = {
        id: generateId(),
        name: String(name).trim().slice(0, 100),
        totalAmount: total,
        paidAmount: 0,
        remainingBalance: total,
        dueDate: toValidDate(dueDate),
        note: String(note || '').slice(0, 200),
        settled: false,
        payments: [],
      }
      updateData((current) => ({
        ...current,
        friendDebts: [...(current.friendDebts || []), entry],
      }))
      return entry
    },
    [updateData]
  )

  const updateFriendDebt = useCallback(
    (id, changes) =>
      updateData((current) => ({
        ...current,
        friendDebts: (current.friendDebts || []).map((item) =>
          item.id === id ? { ...item, ...changes } : item
        ),
      })),
    [updateData]
  )

  const applyFriendLedgerPayment = useCallback(
    ({
      collectionKey,
      doneKey,
      logKey,
      isIncome,
      id,
      amount,
      note,
      date = getLocalDate(),
    }) => {
      const cleanVal = toNonNegativeNumber(roundCurrency(amount, 0))
      if (cleanVal <= 0) return null
      const target = (dataRef.current[collectionKey] || []).find(
        (d) => d.id === id
      )
      if (!target) return null
      const nextRemaining = Math.max(
        0,
        roundCurrency(Number(target.remainingBalance || 0) - cleanVal)
      )
      const fallbackNote = isIncome ? 'Received back' : 'Repayment'
      updateData((current) => {
        const poolEnabled = Boolean(current.pocketPool?.enabled)
        const shouldDeductPool = poolEnabled && !isIncome
        return {
          ...current,
          pocketPool: shouldDeductPool
            ? adjustPoolOnDelta(current.pocketPool, -cleanVal)
            : current.pocketPool,
          [collectionKey]: (current[collectionKey] || []).map((item) => {
            if (item.id !== id) return item
            const updatedRemaining = Math.max(
              0,
              roundCurrency(Number(item.remainingBalance || 0) - cleanVal)
            )
            return {
              ...item,
              [doneKey]: roundCurrency(Number(item[doneKey] || 0) + cleanVal),
              remainingBalance: updatedRemaining,
              settled: updatedRemaining <= 0,
              [logKey]: [
                ...(item[logKey] || []),
                {
                  id: generateId(),
                  amount: cleanVal,
                  date,
                  note: String(note || fallbackNote).slice(0, 100),
                },
              ],
            }
          }),
          transactions: [
            {
              id: generateId(),
              type: isIncome ? 'income' : 'expense',
              title: `${isIncome ? 'Received from' : 'Repaid'} ${target.name}`,
              category: isIncome ? 'Income' : 'Bills & EMI',
              amount: cleanVal,
              date,
              ...(isIncome ? {} : { poolDeducted: shouldDeductPool }),
              createdAt: new Date().toISOString(),
            },
            ...current.transactions,
          ],
        }
      })
      return nextRemaining
    },
    [updateData]
  )

  const payFriendDebt = useCallback(
    (id, amount, note = 'Repayment', date = getLocalDate()) =>
      applyFriendLedgerPayment({
        collectionKey: 'friendDebts',
        doneKey: 'paidAmount',
        logKey: 'payments',
        isIncome: false,
        id,
        amount,
        note,
        date,
      }),
    [applyFriendLedgerPayment]
  )

  const deleteFriendDebt = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        friendDebts: (current.friendDebts || []).filter((d) => d.id !== id),
      })),
    [updateData]
  )

  const addFriendLoan = useCallback(
    ({ name, totalAmount, dueDate = '', note = '' }) => {
      const total = toNonNegativeNumber(roundCurrency(totalAmount, 0))
      if (!String(name || '').trim() || total <= 0) return null
      const entry = {
        id: generateId(),
        name: String(name).trim().slice(0, 100),
        totalAmount: total,
        receivedAmount: 0,
        remainingBalance: total,
        dueDate: toValidDate(dueDate),
        note: String(note || '').slice(0, 200),
        settled: false,
        receipts: [],
      }
      updateData((current) => ({
        ...current,
        friendLoans: [...(current.friendLoans || []), entry],
      }))
      return entry
    },
    [updateData]
  )

  const updateFriendLoan = useCallback(
    (id, changes) =>
      updateData((current) => ({
        ...current,
        friendLoans: (current.friendLoans || []).map((item) =>
          item.id === id ? { ...item, ...changes } : item
        ),
      })),
    [updateData]
  )

  const receiveFriendLoan = useCallback(
    (id, amount, note = 'Received back', date = getLocalDate()) =>
      applyFriendLedgerPayment({
        collectionKey: 'friendLoans',
        doneKey: 'receivedAmount',
        logKey: 'receipts',
        isIncome: true,
        id,
        amount,
        note,
        date,
      }),
    [applyFriendLedgerPayment]
  )

  const deleteFriendLoan = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        friendLoans: (current.friendLoans || []).filter((d) => d.id !== id),
      })),
    [updateData]
  )

  const addInterestLending = useCallback(
    ({
      borrowerName,
      principalAmount,
      interestPerThousand = 100,
      date = getLocalDate(),
      note = '',
    }) => {
      const principal = toNonNegativeNumber(roundCurrency(principalAmount, 0))
      if (!String(borrowerName || '').trim() || principal <= 0) return null
      const entry = {
        id: generateId(),
        borrowerName: String(borrowerName).trim().slice(0, 100),
        principalAmount: principal,
        remainingPrincipal: principal,
        interestPerThousand: toNonNegativeNumber(
          roundCurrency(interestPerThousand, 100)
        ),
        date: toValidDate(date, getLocalDate()),
        note: String(note || '').slice(0, 200),
        settled: false,
        principalPayments: [],
      }
      updateData((current) => ({
        ...current,
        interestLendings: [...(current.interestLendings || []), entry],
      }))
      return entry
    },
    [updateData]
  )

  const settleInterestPrincipal = useCallback(
    (id, amount, note = 'Principal returned', date = getLocalDate()) => {
      const recVal = toNonNegativeNumber(roundCurrency(amount, 0))
      if (recVal <= 0) return null
      const target = (dataRef.current.interestLendings || []).find(
        (l) => l.id === id
      )
      if (!target) return null
      const nextRemaining = Math.max(
        0,
        roundCurrency(Number(target.remainingPrincipal || 0) - recVal)
      )
      updateData((current) => {
        return {
          ...current,
          interestLendings: (current.interestLendings || []).map((item) => {
            if (item.id !== id) return item
            const updatedRemaining = Math.max(
              0,
              roundCurrency(Number(item.remainingPrincipal || 0) - recVal)
            )
            return {
              ...item,
              remainingPrincipal: updatedRemaining,
              settled: updatedRemaining <= 0,
              principalPayments: [
                ...(item.principalPayments || []),
                {
                  id: generateId(),
                  amount: recVal,
                  date,
                  note: String(note || 'Principal returned').slice(0, 100),
                },
              ],
            }
          }),
          transactions: [
            {
              id: generateId(),
              type: 'income',
              title: `Principal Returned - ${target.borrowerName}`,
              category: 'Income',
              amount: recVal,
              date,
              createdAt: new Date().toISOString(),
            },
            ...current.transactions,
          ],
        }
      })
      return nextRemaining
    },
    [updateData]
  )

  const deleteInterestLending = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        interestLendings: (current.interestLendings || []).filter(
          (item) => item.id !== id
        ),
      })),
    [updateData]
  )

  const addInterestReceipt = useCallback(
    ({ lendingId = '', borrowerName = '', amount, date = getLocalDate(), note = '' }) => {
      const recAmount = toNonNegativeNumber(roundCurrency(amount, 0))
      if (recAmount <= 0) return null
      const matched = lendingId
        ? (dataRef.current.interestLendings || []).find(
            (l) => l.id === lendingId
          )
        : null
      const payer =
        String(borrowerName || matched?.borrowerName || '').trim() || 'Borrower'
      const entry = {
        id: generateId(),
        lendingId: matched?.id || '',
        borrowerName: payer.slice(0, 100),
        amount: recAmount,
        date: toValidDate(date, getLocalDate()),
        note: String(note || 'Interest received only').slice(0, 160),
      }
      updateData((current) => {
        return {
          ...current,
          interestReceipts: [entry, ...(current.interestReceipts || [])],
          transactions: [
            {
              id: generateId(),
              type: 'income',
              title: `Interest Only - ${entry.borrowerName}`,
              category: 'Income',
              amount: recAmount,
              date: entry.date,
              interestReceiptId: entry.id,
              createdAt: new Date().toISOString(),
            },
            ...current.transactions,
          ],
        }
      })
      return entry
    },
    [updateData]
  )

  const deleteInterestReceipt = useCallback(
    (id) =>
      updateData((current) => {
        const linkedTx = current.transactions.find(
          (t) => t.interestReceiptId === id
        )
        let nextPool = current.pocketPool
        const configuredAt = current.pocketPool?.configuredAt || ''
        const isPostConfigure =
          !configuredAt || !linkedTx?.createdAt || linkedTx.createdAt >= configuredAt
        if (linkedTx?.poolCredited && current.pocketPool?.enabled && isPostConfigure) {
          nextPool = adjustPoolOnDelta(
            current.pocketPool,
            -Number(linkedTx.amount || 0)
          )
        }
        return {
          ...current,
          pocketPool: nextPool,
          interestReceipts: (current.interestReceipts || []).filter(
            (r) => r.id !== id
          ),
          transactions: current.transactions.filter(
            (t) => t.interestReceiptId !== id
          ),
        }
      }),
    [updateData]
  )

  const addCreditCard = useCallback(
    (card) => {
      const billAmount = toNonNegativeNumber(roundCurrency(card.billAmount, 0))
      const remainingBill =
        card.remainingBill !== undefined
          ? toNonNegativeNumber(roundCurrency(card.remainingBill, billAmount))
          : billAmount
      const entry = {
        id: generateId(),
        name: String(card.name || 'Credit Card').trim().slice(0, 100),
        last4: String(card.last4 || '').replace(/\D/g, '').slice(0, 4),
        billAmount,
        remainingBill,
        minDue: toNonNegativeNumber(roundCurrency(card.minDue, 0)),
        apr: toNonNegativeNumber(roundCurrency(card.apr, 0)),
        dueDate: toValidDate(card.dueDate),
        cardStyle: ['emerald', 'obsidian', 'cobalt', 'gold'].includes(
          card.cardStyle
        )
          ? card.cardStyle
          : 'emerald',
        cardImage: isSafeImageDataUrl(card.cardImage)
          ? String(card.cardImage || '').trim()
          : '',
        paid: billAmount > 0 && remainingBill <= 0,
        payments: [],
      }
      updateData((current) => ({
        ...current,
        creditCards: [...(current.creditCards || []), entry],
      }))
      return entry
    },
    [updateData]
  )

  const updateCreditCard = useCallback(
    (id, changes) =>
      updateData((current) => ({
        ...current,
        creditCards: (current.creditCards || []).map((card) =>
          card.id === id ? { ...card, ...changes } : card
        ),
      })),
    [updateData]
  )

  const payCreditCard = useCallback(
    (id, amount, paymentType = 'Bill Pay', date = getLocalDate()) => {
      const payVal = toNonNegativeNumber(roundCurrency(amount, 0))
      if (payVal <= 0) return null
      const target = (dataRef.current.creditCards || []).find((c) => c.id === id)
      if (!target) return null
      const nextRemaining = Math.max(
        0,
        roundCurrency(Number(target.remainingBill || 0) - payVal)
      )
      updateData((current) => {
        const poolEnabled = Boolean(current.pocketPool?.enabled)
        return {
          ...current,
          pocketPool: poolEnabled
            ? adjustPoolOnDelta(current.pocketPool, -payVal)
            : current.pocketPool,
          creditCards: (current.creditCards || []).map((card) => {
            if (card.id !== id) return card
            const updatedRemaining = Math.max(
              0,
              roundCurrency(Number(card.remainingBill || 0) - payVal)
            )
            return {
              ...card,
              remainingBill: updatedRemaining,
              paid: updatedRemaining <= 0,
              payments: [
                ...(card.payments || []),
                {
                  id: generateId(),
                  amount: payVal,
                  date,
                  type: String(paymentType || 'Bill Pay').slice(0, 40),
                },
              ],
            }
          }),
          transactions: [
            {
              id: generateId(),
              type: 'expense',
              title: `${target.name} Card ${paymentType}`,
              category: 'Bills & EMI',
              amount: payVal,
              date,
              creditCardId: id,
              poolDeducted: poolEnabled,
              createdAt: new Date().toISOString(),
            },
            ...current.transactions,
          ],
        }
      })
      return nextRemaining
    },
    [updateData]
  )

  const deleteCreditCard = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        creditCards: (current.creditCards || []).filter((c) => c.id !== id),
      })),
    [updateData]
  )

  const addIncentiveBonus = useCallback(
    ({
      category = 'Bonus',
      amount,
      note = '',
      date = getLocalDate(),
      splitLikePay = false,
      routeToPool = false,
      splitFreq,
      splitRatios,
    } = {}) => {
      const bonusAmount = toNonNegativeNumber(roundCurrency(amount, 0))
      if (bonusAmount <= 0) return null
      const cleanCategory = VALID_INCENTIVE_CATEGORIES.includes(category)
        ? category
        : 'Bonus'
      const validDate = toValidDate(date, getLocalDate())
      const cleanNote = String(note || '').trim().slice(0, 200)
      let createdEntry = null

      updateData((current) => {
        const targetFreq = VALID_PAY_FREQUENCIES.includes(splitFreq)
          ? splitFreq
          : current.settings?.paydayFrequency || 'Daily'
        const useRatios = sanitizePaydayRatios(
          splitRatios || current.settings?.paydayRatios
        )
        let splitAmounts = null
        let nextSettings = current.settings

        if (splitLikePay) {
          const needsPart = roundCurrency((bonusAmount * useRatios.needs) / 100)
          const wantsPart = roundCurrency((bonusAmount * useRatios.wants) / 100)
          const momPart = roundCurrency((bonusAmount * (useRatios.mom || 0)) / 100)
          const savingsPart = roundCurrency(
            Math.max(0, bonusAmount - needsPart - wantsPart - momPart)
          )
          splitAmounts = {
            needs: needsPart,
            wants: wantsPart,
            savings: savingsPart,
            mom: momPart,
          }
          const prevSec = current.settings?.paydaySections?.[targetFreq] || {
            needs: 0,
            wants: 0,
            savings: 0,
            mom: 0,
          }
          const baseKey =
            targetFreq === 'Daily'
              ? 'paydayDailyAmount'
              : targetFreq === 'Weekly'
              ? 'paydayWeeklyAmount'
              : 'paydayMonthlyAmount'
          const prevBase = toNonNegativeNumber(
            roundCurrency(current.settings?.[baseKey] ?? 0, 0)
          )
          nextSettings = {
            ...current.settings,
            [baseKey]: roundCurrency(prevBase + bonusAmount),
            paydaySections: {
              ...(current.settings?.paydaySections || {}),
              [targetFreq]: {
                needs: roundCurrency(Number(prevSec.needs || 0) + needsPart),
                wants: roundCurrency(Number(prevSec.wants || 0) + wantsPart),
                savings: roundCurrency(
                  Number(prevSec.savings || 0) + savingsPart
                ),
                mom: roundCurrency(Number(prevSec.mom || 0) + momPart),
              },
            },
          }
        }

        const entry = {
          id: generateId(),
          category: cleanCategory,
          amount: bonusAmount,
          note: cleanNote,
          date: validDate,
          monthKey: getMonthKey(validDate),
          splitLikePay: Boolean(splitLikePay),
          splitFreq: targetFreq,
          splitAmounts,
          createdAt: new Date().toISOString(),
        }
        createdEntry = entry

        const shouldCreditPool =
          Boolean(current.pocketPool?.enabled) && Boolean(routeToPool)
        return {
          ...current,
          settings: nextSettings,
          pocketPool: shouldCreditPool
            ? adjustPoolOnDelta(current.pocketPool, bonusAmount, true)
            : current.pocketPool,
          incentiveBonuses: [entry, ...(current.incentiveBonuses || [])],
          transactions: [
            {
              id: generateId(),
              type: 'income',
              title: cleanNote
                ? `${cleanCategory}: ${cleanNote}`
                : `${cleanCategory} (Extra Pay)`,
              category: 'Income',
              amount: bonusAmount,
              date: validDate,
              incentiveId: entry.id,
              incentiveCategory: cleanCategory,
              splitLikePay: Boolean(splitLikePay),
              poolCredited: shouldCreditPool,
              createdAt: entry.createdAt,
            },
            ...current.transactions,
          ],
        }
      })

      return createdEntry
    },
    [updateData]
  )

  const deleteIncentiveBonus = useCallback(
    (id) => {
      const linkedTx = (dataRef.current.transactions || []).find(
        (t) => t.incentiveId === id
      )
      if (linkedTx) {
        deleteTransaction(linkedTx.id)
        return
      }
      updateData((current) => ({
        ...current,
        incentiveBonuses: (current.incentiveBonuses || []).filter(
          (b) => b.id !== id
        ),
      }))
    },
    [deleteTransaction, updateData]
  )

  const addWorkLog = useCallback(
    ({
      date = getLocalDate(),
      place = 'Work Site',
      category = 'Work / Labor',
      note = '',
      amount = 0,
    }) => {
      const cleanAmt = toNonNegativeNumber(roundCurrency(amount, 0))
      const cleanNote = String(note || '').trim().slice(0, 1000)
      if (!cleanNote && cleanAmt <= 0) return null
      const entry = {
        id: generateId(),
        date: toValidDate(date, getLocalDate()),
        place: ['Home', 'Work Site', 'Shop'].includes(place)
          ? place
          : 'Work Site',
        category: String(category || 'Work / Labor').slice(0, 60),
        note: cleanNote,
        amount: cleanAmt,
        createdAt: new Date().toISOString(),
      }
      updateData((current) => ({
        ...current,
        workLogs: [entry, ...(current.workLogs || [])],
      }))
      return entry
    },
    [updateData]
  )

  const updateWorkLog = useCallback(
    (id, changes) =>
      updateData((current) => ({
        ...current,
        workLogs: (current.workLogs || []).map((log) => {
          if (log.id !== id) return log
          return {
            ...log,
            date:
              changes.date !== undefined
                ? toValidDate(changes.date, log.date)
                : log.date,
            place: ['Home', 'Work Site', 'Shop'].includes(changes.place)
              ? changes.place
              : log.place,
            category:
              changes.category !== undefined
                ? String(changes.category || log.category).slice(0, 60)
                : log.category,
            note:
              changes.note !== undefined
                ? String(changes.note || '').slice(0, 1000)
                : log.note,
            amount:
              changes.amount !== undefined
                ? toNonNegativeNumber(roundCurrency(changes.amount, 0))
                : log.amount,
          }
        }),
      })),
    [updateData]
  )

  const deleteWorkLog = useCallback(
    (id) =>
      updateData((current) => ({
        ...current,
        workLogs: (current.workLogs || []).filter((log) => log.id !== id),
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
          ? current.bills
              .filter(
                (bill) =>
                  !(
                    (bill.loanId === id || bill.loanEmiId === id) &&
                    !bill.paid &&
                    (updatedLoanRecord.emiAmount <= 0 ||
                      updatedLoanRecord.remainingBalance <= 0)
                  )
              )
              .map((bill) => {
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
            const itemEmiVal = roundCurrency(
              item.emiAmount || item.monthlyEmi || 0
            )
            const prevRemainingEmis =
              item.remainingEmis !== undefined
                ? Math.max(0, Math.trunc(toSafeNumber(item.remainingEmis, 0)))
                : itemEmiVal > 0 && Number(item.remainingBalance || 0) > 0
                  ? Math.ceil(Number(item.remainingBalance || 0) / itemEmiVal)
                  : 0
            const nextRemainingEmis =
              updatedRemaining <= 0
                ? 0
                : paymentType === 'EMI'
                  ? Math.max(0, prevRemainingEmis - 1)
                  : itemEmiVal > 0
                    ? Math.min(
                        prevRemainingEmis || Math.ceil(updatedRemaining / itemEmiVal),
                        Math.ceil(updatedRemaining / itemEmiVal)
                      )
                    : prevRemainingEmis
            const paidMonths =
              (paymentType === 'EMI' || updatedRemaining <= 0) &&
              !item.paidMonths.includes(monthKey)
                ? [...item.paidMonths, monthKey]
                : item.paidMonths
            return {
              ...item,
              remainingBalance: updatedRemaining,
              remainingEmis: nextRemainingEmis,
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

  const setCategoryBudgets = useCallback(
    (budgetsMap) =>
      updateData((current) => {
        const nextBudgets = { ...current.categoryBudgets }
        Object.entries(budgetsMap || {}).forEach(([category, amount]) => {
          const key = typeof category === 'string' ? category.trim() : ''
          if (!key) return
          const cleanAmt = toNonNegativeNumber(roundCurrency(amount, 0))
          if (cleanAmt > 0) {
            nextBudgets[key] = cleanAmt
          } else {
            delete nextBudgets[key]
          }
        })
        return {
          ...current,
          categoryBudgets: nextBudgets,
        }
      }),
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
    workLogs: data.workLogs || [],
    incentiveBonuses: data.incentiveBonuses || [],
    friendDebts: data.friendDebts || [],
    friendLoans: data.friendLoans || [],
    interestLendings: data.interestLendings || [],
    interestReceipts: data.interestReceipts || [],
    creditCards: data.creditCards || [],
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
    addFriendDebt,
    updateFriendDebt,
    payFriendDebt,
    deleteFriendDebt,
    addFriendLoan,
    updateFriendLoan,
    receiveFriendLoan,
    deleteFriendLoan,
    addInterestLending,
    settleInterestPrincipal,
    deleteInterestLending,
    addInterestReceipt,
    deleteInterestReceipt,
    addCreditCard,
    updateCreditCard,
    payCreditCard,
    deleteCreditCard,
    addWorkLog,
    updateWorkLog,
    deleteWorkLog,
    addIncentiveBonus,
    deleteIncentiveBonus,
    addLoanEmi,
    updateLoan,
    deleteLoanEmi,
    addExtraLoanPayment,
    payLoanEmi,
    payOffLoan,
    ensureLoanEmiBills,
    setCategoryBudgets,
    setFinancialItems,
    updateSettings,
    createBackup,
    restoreData,
  }

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  )
}
