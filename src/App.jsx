import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Moon, Sun, ChevronDown, ChevronLeft, ChevronRight,
  Sparkles, RefreshCw, Wallet, Plus, Check, Banknote,
  ArrowUpRight, X, Download,
  Upload, Send, CheckCircle2, Circle, FileSpreadsheet,
  Trash2,
  Pencil, Save, Home, PieChart,
  BarChart3, LineChart, Shield, Clapperboard, PiggyBank,
  SlidersHorizontal, History, FileText, Database, RotateCcw,
  Camera, User, FolderClock, Bell, Calendar, Heart, AlertTriangle,
} from 'lucide-react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'
import { Bar, Doughnut, Line } from 'react-chartjs-2'
import * as XLSX from 'xlsx'
import { useFinance } from './context/useFinance'
import { getLocalDate } from './utils/dateUtils'
import {
  DEFAULT_DAILY_BUDGET,
  addDaysToDate,
  extractDueDay,
  formatDate,
  getDaysUntilDate,
  getMonth,
  getMonthlyDueDate,
  isSafeImageDataUrl,
  isVaultTransfer,
  money,
  monthLabel,
  roundCurrency,
  sanitizeSpreadsheetCell,
  splitMoneyParts,
  toNonNegativeNumber,
} from './utils/financeHelpers'
import { BottomNavPill } from './components/BottomNavPill'
import { CountryFlag } from './components/CountryFlag'
import { GuidanceSection } from './components/GuidanceSection'
import { FriendsAndInterestSection } from './components/FriendsAndInterestSection'
import { CreditCardsSection } from './components/CreditCardsSection'
import { CloseFirstSection } from './components/CloseFirstSection'
import { LoansCalendarSection } from './components/LoansCalendarSection'
import { WorkLogSection } from './components/WorkLogSection'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
)

const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$', iso: 'us' },
  { code: 'EUR', name: 'Euro', symbol: '€', iso: 'eu' },
  { code: 'GBP', name: 'British Pound', symbol: '£', iso: 'gb' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', iso: 'in' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', iso: 'ca' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', iso: 'au' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', iso: 'jp' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF ', iso: 'ch' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', iso: 'ae' },
]

const CATEGORY_META = {
  Food: {
    emoji: '🍔',
    bg: 'bg-amber-100',
    text: 'text-amber-700',
    stroke: '#f59e0b',
  },
  Groceries: {
    emoji: '🛒',
    bg: 'bg-lime-100',
    text: 'text-lime-700',
    stroke: '#65a30d',
  },
  Transport: {
    emoji: '🚗',
    bg: 'bg-sky-100',
    text: 'text-sky-700',
    stroke: '#0284c7',
  },
  'Dining out': {
    emoji: '🍕',
    bg: 'bg-orange-100',
    text: 'text-orange-700',
    stroke: '#ea580c',
  },
  Shopping: {
    emoji: '🛍️',
    bg: 'bg-pink-100',
    text: 'text-pink-700',
    stroke: '#db2777',
  },
  'Gold / Savings': {
    emoji: '🪙',
    bg: 'bg-yellow-100',
    text: 'text-yellow-700',
    stroke: '#ca8a04',
  },
  'Emergency Fund': {
    emoji: '🛡️',
    bg: 'bg-emerald-100',
    text: 'text-emerald-700',
    stroke: '#059669',
  },
  Entertainment: {
    emoji: '🎬',
    bg: 'bg-purple-100',
    text: 'text-purple-700',
    stroke: '#9333ea',
  },
  Health: {
    emoji: '🏥',
    bg: 'bg-rose-100',
    text: 'text-rose-700',
    stroke: '#e11d48',
  },
  'Bills & EMI': {
    emoji: '🧾',
    bg: 'bg-indigo-100',
    text: 'text-indigo-700',
    stroke: '#4f46e5',
  },
  'Home Rent': {
    emoji: '🏠',
    bg: 'bg-cyan-100',
    text: 'text-cyan-700',
    stroke: '#0891b2',
  },
  Education: {
    emoji: '🎓',
    bg: 'bg-teal-100',
    text: 'text-teal-700',
    stroke: '#0d9488',
  },
  Other: {
    emoji: '✨',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    stroke: '#475569',
  },
  Salary: {
    emoji: '💰',
    bg: 'bg-lime-100',
    text: 'text-lime-700',
    stroke: '#65a30d',
  },
  'Daily Wage': {
    emoji: '💵',
    bg: 'bg-lime-100',
    text: 'text-lime-700',
    stroke: '#65a30d',
  },
  'Weekly Salary': {
    emoji: '💸',
    bg: 'bg-lime-100',
    text: 'text-lime-700',
    stroke: '#65a30d',
  },
  Income: {
    emoji: '💰',
    bg: 'bg-lime-100',
    text: 'text-lime-700',
    stroke: '#65a30d',
  },
}

const CATEGORIES = [
  'Food',
  'Groceries',
  'Transport',
  'Dining out',
  'Shopping',
  'Gold / Savings',
  'Emergency Fund',
  'Entertainment',
  'Health',
  'Bills & EMI',
  'Home Rent',
  'Education',
  'Other',
]

const SPLIT_SECTIONS = [
  { key: 'needs', label: 'Needs', dailyTitle: "Today's Spend Limit" },
  { key: 'wants', label: 'Wants', dailyTitle: 'EMI & Bill Reserve' },
  { key: 'savings', label: 'Savings', dailyTitle: 'Savings' },
  { key: 'mom', label: 'Mom', dailyTitle: 'Send Home / Mom' },
]

const SPLIT_SECTION_LABELS = {
  needs: 'Needs',
  wants: 'Wants',
  savings: 'Savings',
  mom: 'Mom',
}

const INCENTIVE_CATEGORIES = [
  'Incentive',
  'Bonus',
  'Overtime',
  'Commission',
  'Gift / cash',
  'Other',
]

const AFFIRMATIONS = [
  'Financial freedom is not a dream, it is my destination.',
  'Every extra rupee paid toward my loan brings debt-free peace closer.',
  'I control my money; my money does not control me.',
  'Small daily discipline leads to massive wealth over time.',
  'An emergency fund turns a crisis into a mere inconvenience.',
]

const getLoanDisplayDueDate = (loan, monthKey) => {
  if (
    typeof loan?.dueDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(loan.dueDate) &&
    loan.dueDate.slice(0, 7) >= monthKey
  ) {
    return loan.dueDate
  }
  const [year, month] = String(monthKey || getMonth(getLocalDate()))
    .split('-')
    .map(Number)
  if (!year || !month) return ''
  return getMonthlyDueDate(year, month, loan?.dueDay ?? 5)
}

const getDueStatusInfo = (daysUntil) => {
  if (daysUntil === null) return null
  if (daysUntil < 0) {
    return {
      label: `Overdue ${Math.abs(daysUntil)}d`,
      urgent: true,
      badgeClass: 'bg-red-100 text-red-700',
    }
  }
  if (daysUntil === 0) {
    return {
      label: 'Due Today',
      urgent: true,
      badgeClass: 'bg-amber-100 text-amber-700',
    }
  }
  if (daysUntil === 1) {
    return {
      label: 'Due Tomorrow',
      urgent: true,
      badgeClass: 'bg-amber-50 text-amber-700',
    }
  }
  if (daysUntil <= 5) {
    return {
      label: `Due in ${daysUntil}d`,
      urgent: false,
      badgeClass: 'bg-emerald-50 text-emerald-700',
    }
  }
  return null
}

export default function App() {
  const {
    data,
    currency,
    setCurrency,
    addTransaction,
    deleteTransaction,
    pocketPool,
    configurePocketPool,
    togglePocketPoolMode,
    topUpPocketPool,
    setDailyBudget,
    addTask,
    toggleTask,
    deleteTask,
    setMonthlyIncome,
    applyPayday,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    addBill,
    updateBill,
    toggleBillPaid,
    deleteBill,
    friendDebts,
    addFriendDebt,
    updateFriendDebt,
    payFriendDebt,
    deleteFriendDebt,
    friendLoans,
    addFriendLoan,
    updateFriendLoan,
    receiveFriendLoan,
    deleteFriendLoan,
    interestLendings,
    addInterestLending,
    settleInterestPrincipal,
    deleteInterestLending,
    interestReceipts,
    addInterestReceipt,
    deleteInterestReceipt,
    creditCards,
    addCreditCard,
    updateCreditCard,
    payCreditCard,
    deleteCreditCard,
    workLogs,
    addWorkLog,
    updateWorkLog,
    deleteWorkLog,
    incentiveBonuses,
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
    createBackup,
    restoreData,
    updateSettings,
  } = useFinance()

  const [topTab, setTopTab] = useState('Daily')
  const [dailyTab, setDailyTab] = useState('Spending')
  const [monthlyTab, setMonthlyTab] = useState('Loans')
  const [historyFilter, setHistoryFilter] = useState('All')
  const [selectedDate, setSelectedDate] = useState(getLocalDate())
  const [expandedInsightCategory, setExpandedInsightCategory] = useState(null)

  const [currencyMenu, setCurrencyMenu] = useState(false)
  const [themeMode, setThemeMode] = useState(() => {
    try {
      const saved = localStorage.getItem('money-master-theme-mode')
      return saved === 'white' ? 'white' : 'dark'
    } catch {
      return 'dark'
    }
  })
  const [showProfileSlide, setShowProfileSlide] = useState(false)
  const [showPayday, setShowPayday] = useState(false)
  const [showBonusModal, setShowBonusModal] = useState(false)
  const [bonusCategory, setBonusCategory] = useState('Bonus')
  const [bonusAmount, setBonusAmount] = useState('')
  const [bonusNote, setBonusNote] = useState('')
  const [bonusDate, setBonusDate] = useState(getLocalDate())
  const [bonusSplitLikePay, setBonusSplitLikePay] = useState(false)
  const [bonusRouteToPool, setBonusRouteToPool] = useState(false)
  const [bonusCustomizeSplit, setBonusCustomizeSplit] = useState(false)
  const [bonusSplitFreq, setBonusSplitFreq] = useState(
    () => data.settings?.paydayFrequency || 'Daily'
  )
  const [bonusSplitRatios, setBonusSplitRatios] = useState(() => {
    const r = data.settings?.paydayRatios || {
      needs: 50,
      wants: 30,
      savings: 20,
      mom: 0,
    }
    return {
      needs: Number(r.needs ?? 50),
      wants: Number(r.wants ?? 30),
      savings: Number(r.savings ?? 20),
      mom: Number(r.mom ?? 0),
    }
  })
  const [showCoach, setShowCoach] = useState(false)
  const [showBackupModal, setShowBackupModal] = useState(false)
  const [showTourModal, setShowTourModal] = useState(false)
  const [confirmClearData, setConfirmClearData] = useState(false)

  const [showAddBill, setShowAddBill] = useState(false)
  const [showAddGoal, setShowAddGoal] = useState(false)
  const [showAddLoan, setShowAddLoan] = useState(false)
  const [newLoanKind, setNewLoanKind] = useState('loan')
  const [loanFilter, setLoanFilter] = useState('all')
  const [editingLoan, setEditingLoan] = useState(false)
  const [editLoanKind, setEditLoanKind] = useState('loan')
  const [openHistoryLoanId, setOpenHistoryLoanId] = useState(null)

  const [affirmationIndex, setAffirmationIndex] = useState(0)
  const [transactionType, setTransactionType] = useState('expense')
  const [transactionAmount, setTransactionAmount] = useState('')
  const [transactionCategory, setTransactionCategory] = useState('Food')

  const [convertToGoal, setConvertToGoal] = useState(false)
  const [selectedGoalId, setSelectedGoalId] = useState('')

  const [budgetInput, setBudgetInput] = useState('')
  const [directExpenseInput, setDirectExpenseInput] = useState('')
  const [directExpenseDeductMode, setDirectExpenseDeductMode] =
    useState('log_only')
  const [directExpenseSection, setDirectExpenseSection] = useState('needs')
  const [txDeductMode, setTxDeductMode] = useState('log_only')
  const [txSection, setTxSection] = useState('needs')
  const [showBudgetEditor, setShowBudgetEditor] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')

  const [extraPayments, setExtraPayments] = useState({})
  const [loanName, setLoanName] = useState('')
  const [loanTotal, setLoanTotal] = useState('')
  const [loanRemaining, setLoanRemaining] = useState('')
  const [loanEmi, setLoanEmi] = useState('')
  const [loanEmiCount, setLoanEmiCount] = useState('')
  const [loanDueDate, setLoanDueDate] = useState(getLocalDate())

  const [newLoanName, setNewLoanName] = useState('')
  const [newLoanTotal, setNewLoanTotal] = useState('')
  const [newLoanRemaining, setNewLoanRemaining] = useState('')
  const [newLoanEmi, setNewLoanEmi] = useState('')
  const [newLoanEmiCount, setNewLoanEmiCount] = useState('')
  const [newLoanDueDate, setNewLoanDueDate] = useState(getLocalDate())

  const [payFrequency, setPayFrequency] = useState(
    () => data.settings?.paydayFrequency || 'Daily'
  )
  const [modalPayFrequency, setModalPayFrequency] = useState(
    () => data.settings?.paydayFrequency || 'Daily'
  )
  const [draftSections, setDraftSections] = useState({
    needs: 0,
    wants: 0,
    savings: 0,
    mom: 0,
  })
  const [paydayAmount, setPaydayAmount] = useState(() => {
    const freq = data.settings?.paydayFrequency || 'Daily'
    const amt =
      freq === 'Daily'
        ? Number(data.settings?.paydayDailyAmount ?? 0)
        : freq === 'Weekly'
        ? Number(data.settings?.paydayWeeklyAmount ?? 0)
        : Number(data.settings?.paydayMonthlyAmount ?? 0)
    return amt > 0 ? String(amt) : ''
  })
  const [showPaySplit, setShowPaySplit] = useState(true)
  const [customizeSplit, setCustomizeSplit] = useState(false)
  const [ratios, setRatios] = useState(() => {
    const r = data.settings?.paydayRatios || {
      needs: 50,
      wants: 30,
      savings: 20,
      mom: 0,
    }
    return {
      needs: Number(r.needs ?? 50),
      wants: Number(r.wants ?? 30),
      savings: Number(r.savings ?? 20),
      mom: Number(r.mom ?? 0),
    }
  })
  const [lastEditedRatioKey, setLastEditedRatioKey] = useState('needs')
  const [ratioInputs, setRatioInputs] = useState(() => {
    const r = data.settings?.paydayRatios || {
      needs: 50,
      wants: 30,
      savings: 20,
      mom: 0,
    }
    return {
      needs: String(r.needs ?? 50),
      wants: String(r.wants ?? 30),
      savings: String(r.savings ?? 20),
      mom: String(r.mom ?? 0),
    }
  })
  const [splitInputs, setSplitInputs] = useState(() => {
    const freq = data.settings?.paydayFrequency || 'Daily'
    const savedSec = data.settings?.paydaySections?.[freq]
    if (savedSec) {
      const n = roundCurrency(savedSec.needs, 0)
      const w = roundCurrency(savedSec.wants, 0)
      const s = roundCurrency(savedSec.savings, 0)
      const m = roundCurrency(savedSec.mom || 0, 0)
      return {
        needs: n > 0 ? String(n) : '',
        wants: w > 0 ? String(w) : '',
        savings: s > 0 ? String(s) : '',
        mom: m > 0 ? String(m) : '',
      }
    }
    const baseAmt = toNonNegativeNumber(
      roundCurrency(data.settings?.paydayDailyAmount ?? 0, 0)
    )
    const r = data.settings?.paydayRatios || {
      needs: 50,
      wants: 30,
      savings: 20,
      mom: 0,
    }
    const n = roundCurrency((baseAmt * (r.needs || 0)) / 100)
    const w = roundCurrency((baseAmt * (r.wants || 0)) / 100)
    const s = roundCurrency((baseAmt * (r.savings || 0)) / 100)
    const m = roundCurrency((baseAmt * (r.mom || 0)) / 100)
    return {
      needs: n > 0 ? String(n) : '',
      wants: w > 0 ? String(w) : '',
      savings: s > 0 ? String(s) : '',
      mom: m > 0 ? String(m) : '',
    }
  })
  const [monthlyIncomeDraft, setMonthlyIncomeDraft] = useState(null)
  const [categoryBudgetDrafts, setCategoryBudgetDrafts] = useState({})
  const [budgetLimitCategory, setBudgetLimitCategory] = useState(CATEGORIES[0])
  const [budgetLimitAmount, setBudgetLimitAmount] = useState('')
  const [paydayGoalDrafts, setPaydayGoalDrafts] = useState({})
  const [paydayGoalName, setPaydayGoalName] = useState('')
  const [paydayGoalMonthly, setPaydayGoalMonthly] = useState('')
  const [showPaydayGoalForm, setShowPaydayGoalForm] = useState(false)
  const [applyGoalsOnPayday, setApplyGoalsOnPayday] = useState(true)
  const [setNeedsAsDailyBudget, setSetNeedsAsDailyBudget] = useState(true)

  const [showPoolSetup, setShowPoolSetup] = useState(false)
  const [showPoolTopUp, setShowPoolTopUp] = useState(false)
  const [poolDurationMode, setPoolDurationMode] = useState('days')
  const [poolBalanceInput, setPoolBalanceInput] = useState('')
  const [poolDaysInput, setPoolDaysInput] = useState('15')
  const [poolEndDateInput, setPoolEndDateInput] = useState(() =>
    addDaysToDate(getLocalDate(), 14)
  )
  const [poolTopUpAmount, setPoolTopUpAmount] = useState('')
  const [poolTopUpNote, setPoolTopUpNote] = useState('')
  const [applyPoolToBudgetOnSave, setApplyPoolToBudgetOnSave] = useState(true)
  const [poolCarryoverInput, setPoolCarryoverInput] = useState(false)

  const [billTitle, setBillTitle] = useState('')
  const [billType, setBillType] = useState('bill')
  const [billServiceTag, setBillServiceTag] = useState('')
  const [billAmount, setBillAmount] = useState('')
  const [billDueDate, setBillDueDate] = useState('')
  const [editingBill, setEditingBill] = useState(false)
  const [editBillTitle, setEditBillTitle] = useState('')
  const [editBillType, setEditBillType] = useState('bill')
  const [editBillServiceTag, setEditBillServiceTag] = useState('')
  const [editBillAmount, setEditBillAmount] = useState('')
  const [editBillEmiAmount, setEditBillEmiAmount] = useState('')
  const [editBillDueDate, setEditBillDueDate] = useState('')

  const [goalName, setGoalName] = useState('')
  const [goalTarget, setGoalTarget] = useState('')
  const [goalMonthly, setGoalMonthly] = useState('')
  const [goalAddAmounts, setGoalAddAmounts] = useState({})
  const [editingEmergencyTarget, setEditingEmergencyTarget] = useState(false)
  const [emergencyTargetInput, setEmergencyTargetInput] = useState('')

  const [profileNameInput, setProfileNameInput] = useState(
    data.settings?.profileName || 'User'
  )

  const [lastDeletedTx, setLastDeletedTx] = useState(null)
  const [toastMsg, setToastMsg] = useState('')

  const [chatInput, setChatInput] = useState('')
  const [chatLog, setChatLog] = useState([
    {
      from: 'ai',
      text: 'Hi! Ask me about your weekly spending insights, Daily Wage split, Emergency Fund, or loan balance.',
    },
  ])

  const importRef = useRef(null)
  const avatarInputRef = useRef(null)
  const dailySectionRef = useRef(null)
  const txAmountInputRef = useRef(null)
  const taskInputRef = useRef(null)
  const currencyMenuRef = useRef(null)
  const toastTimerRef = useRef(null)

  const profileName = data.settings?.profileName || 'User'
  const profileAvatar = data.settings?.profileAvatar || ''

  const openProfileModal = () => {
    setProfileNameInput(data.settings?.profileName || 'User')
    setShowProfileSlide(true)
  }

  useEffect(() => {
    try {
      localStorage.setItem('money-master-theme-mode', themeMode)
      document.documentElement.setAttribute('data-theme', themeMode)
    } catch {
      // Ignore storage errors
    }
  }, [themeMode])

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        currencyMenuRef.current &&
        !currencyMenuRef.current.contains(event.target)
      ) {
        setCurrencyMenu(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const curr =
    CURRENCIES.find((item) => item.code === currency) ||
    CURRENCIES.find((item) => item.code === 'INR') ||
    CURRENCIES[0]
  const sym = curr.symbol
  const today = getLocalDate()
  const currentMonth = getMonth(selectedDate)

  const showNotice = useCallback((msg) => {
    setToastMsg(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3200)
  }, [])

  const handleAvatarUpload = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const allowedTypes = [
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
    ]
    if (!allowedTypes.includes(file.type)) {
      showNotice('Please choose a PNG, JPG, WebP, or GIF image.')
      return
    }
    if (file.size > 1.5 * 1024 * 1024) {
      showNotice('Image is too large. Please keep it under 1.5 MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      if (!isSafeImageDataUrl(result)) {
        showNotice('Invalid or unsupported image file.')
        return
      }
      updateSettings({ profileAvatar: result })
      showNotice('Profile photo updated!')
    }
    reader.onerror = () => {
      showNotice('Could not read the selected image.')
    }
    reader.readAsDataURL(file)
  }

  const handleSaveProfile = (event) => {
    event.preventDefault()
    const cleanName = profileNameInput.trim() || 'User'
    updateSettings({ profileName: cleanName })
    setShowProfileSlide(false)
    showNotice('Profile saved!')
  }

  const loans = useMemo(() => data.loans || [], [data.loans])
  const activeLoans = loans.filter((loan) => loan.active !== false)
  const totalMonthlyEmi = roundCurrency(
    activeLoans
      .filter((loan) => Number(loan.remainingBalance || 0) > 0)
      .reduce(
        (sum, loan) => sum + Number(loan.emiAmount || loan.monthlyEmi || 0),
        0
      )
  )

  const rawGoals = useMemo(
    () => data.savingsGoals || [],
    [data.savingsGoals]
  )

  useEffect(() => {
    const emergencyItems = rawGoals.filter(
      (g) =>
        g.id === 'emergency-fund-vault' ||
        g.isEmergency ||
        String(g.name || '').toLowerCase().includes('emergency')
    )

    if (emergencyItems.length > 1) {
      const keep = emergencyItems[0]
      const totalSavedMerged = emergencyItems.reduce(
        (s, item) => s + Number(item.saved || 0),
        0
      )
      updateSavingsGoal(keep.id, { saved: totalSavedMerged })
      emergencyItems.slice(1).forEach((dup) => {
        deleteSavingsGoal(dup.id)
      })
    }
  }, [rawGoals, updateSavingsGoal, deleteSavingsGoal])

  const allGoals = useMemo(() => {
    const seen = new Set()
    const result = []
    let foundEmergency = false
    for (const g of rawGoals) {
      const isEmerg =
        g.id === 'emergency-fund-vault' ||
        g.isEmergency ||
        String(g.name || '').toLowerCase().includes('emergency')
      if (isEmerg) {
        if (foundEmergency) continue
        foundEmergency = true
        result.push(g)
        continue
      }
      if (seen.has(g.id)) continue
      seen.add(g.id)
      result.push(g)
    }
    return result
  }, [rawGoals])

  const emergencyGoal =
    allGoals.find(
      (g) =>
        g.id === 'emergency-fund-vault' ||
        g.isEmergency ||
        String(g.name || '').toLowerCase().includes('emergency')
    ) || null

  const regularGoals = allGoals.filter((g) => g.id !== emergencyGoal?.id)
  const effectiveSelectedGoalId = allGoals.some((g) => g.id === selectedGoalId)
    ? selectedGoalId
    : emergencyGoal?.id || allGoals[0]?.id || ''

  const todayMonthKey = getMonth(today)
  useEffect(() => {
    ensureLoanEmiBills(todayMonthKey)
  }, [todayMonthKey, ensureLoanEmiBills])

  const transactions = useMemo(
    () =>
      [...(data.transactions || [])].sort(
        (a, b) =>
          new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date)
      ),
    [data.transactions]
  )

  const dailyTransactions = transactions.filter(
    (item) => item.date === selectedDate
  )

  const todaySpent = roundCurrency(
    dailyTransactions
      .filter((item) => item.type === 'expense')
      .reduce((sum, item) => sum + Number(item.amount || 0), 0)
  )

  const directDailyExpense = roundCurrency(
    dailyTransactions
      .filter((item) => item.type === 'expense' && item.directDaily)
      .reduce((sum, item) => sum + Number(item.amount || 0), 0)
  )

  const savedDailyBudget = data.dailyBudgets?.[selectedDate]
  const dailyBudget =
    savedDailyBudget !== undefined
      ? roundCurrency(savedDailyBudget)
      : DEFAULT_DAILY_BUDGET
  const leftToSpend = roundCurrency(dailyBudget - todaySpent)

  const selectDate = (nextDate) => {
    setSelectedDate(nextDate)
    setBudgetInput('')
    setDirectExpenseInput('')
    setPoolCarryoverInput(false)
    setShowBudgetEditor(false)
  }

  const handleSaveDailyBudget = () => {
    const amount = roundCurrency(budgetInput, NaN)
    if (budgetInput.trim() === '' || !Number.isFinite(amount) || amount < 0) {
      showNotice('Enter a valid daily budget amount.')
      return false
    }
    setDailyBudget(selectedDate, amount)
    setBudgetInput('')
    showNotice(`Daily budget updated to ${money(amount, sym)}`)
    return true
  }

  const handleAddDirectDailyExpense = (event) => {
    event.preventDefault()
    const amount = roundCurrency(directExpenseInput, NaN)
    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice('Enter a valid positive daily expense amount.')
      return
    }
    const shouldDeduct = directExpenseDeductMode === 'deduct'
    const targetSection = SPLIT_SECTION_LABELS[directExpenseSection]
      ? directExpenseSection
      : 'needs'
    addTransaction({
      type: 'expense',
      title: 'Direct Daily Expense',
      category: 'Other',
      amount,
      date: selectedDate,
      directDaily: true,
      deductPool: shouldDeduct && Boolean(pocketPool?.enabled),
      ...(shouldDeduct ? { splitSection: targetSection } : {}),
    })
    setDirectExpenseInput('')
    const nextTotal = roundCurrency(todaySpent + amount)
    const nextLeft = roundCurrency(dailyBudget - nextTotal)
    if (!shouldDeduct) {
      showNotice(
        savedDailyBudget !== undefined && nextLeft < 0
          ? `Logged ${money(amount, sym)} (${money(nextLeft, sym)})`
          : `Logged ${money(amount, sym)} (no pool/bucket deducted)`
      )
      return
    }
    const nextSectionLeft = roundCurrency(
      activeSectionTargets[targetSection] -
        (sectionDeductions[targetSection] + amount)
    )
    showNotice(
      savedDailyBudget !== undefined && nextLeft < 0
        ? `Deducted ${money(amount, sym)} from ${SPLIT_SECTION_LABELS[targetSection]} (${money(nextLeft, sym)})`
        : `Deducted ${money(amount, sym)} from ${SPLIT_SECTION_LABELS[targetSection]} · ${money(nextSectionLeft, sym)} left`
    )
  }

  const pocketPoolStats = useMemo(() => {
    const todayDate = getLocalDate()
    const enabled = Boolean(pocketPool?.enabled)
    const balance = roundCurrency(Number(pocketPool?.balance || 0))
    const initialBalance = roundCurrency(
      Number(pocketPool?.initialBalance ?? Math.max(0, balance))
    )
    const endDate = pocketPool?.endDate || ''
    let daysLeft = Number(pocketPool?.daysPlanned || 30)
    if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      const diff = getDaysUntilDate(endDate, todayDate)
      daysLeft = diff !== null ? Math.max(0, diff + 1) : 0
    }
    const carryoverUnused = Boolean(pocketPool?.carryoverUnused)
    const baseDays = Math.max(1, Number(pocketPool?.daysPlanned || 30))
    const fixedDaily =
      initialBalance > 0
        ? roundCurrency(initialBalance / baseDays)
        : balance > 0
        ? roundCurrency(balance / baseDays)
        : 0
    const suggestedDaily =
      balance <= 0 || daysLeft <= 0
        ? 0
        : carryoverUnused
        ? roundCurrency(balance / daysLeft)
        : roundCurrency(Math.min(balance, fixedDaily))
    const remainingPct =
      balance < 0
        ? 100
        : initialBalance > 0
        ? Math.min(100, Math.max(0, Math.round((balance / initialBalance) * 100)))
        : balance > 0
        ? 100
        : 0

    return {
      enabled,
      balance,
      initialBalance,
      endDate,
      daysLeft,
      carryoverUnused,
      suggestedDaily,
      isZero: balance === 0,
      isOverdrawn: balance < 0,
      remainingPct,
    }
  }, [pocketPool])

  const previewPoolDays =
    poolDurationMode === 'days'
      ? Math.max(0, Math.trunc(Number(poolDaysInput || 0)))
      : (() => {
          const diff = getDaysUntilDate(poolEndDateInput, today)
          return diff !== null ? Math.max(0, diff + 1) : 0
        })()
  const previewPoolBalance =
    poolBalanceInput.trim() === '' ? 0 : roundCurrency(poolBalanceInput, 0)
  const poolPreviewDaily =
    previewPoolBalance > 0 && previewPoolDays > 0
      ? roundCurrency(previewPoolBalance / previewPoolDays)
      : 0

  const dailyTasks = (data.tasks || []).filter(
    (task) => !task.date || task.date === selectedDate
  )
  const completedTasks = dailyTasks.filter((task) => task.completed).length

  const bills = useMemo(() => data.bills || [], [data.bills])

  const monthlyTransactions = useMemo(() => {
    const fallbackDate = getLocalDate()
    return transactions.filter(
      (item) => getMonth(item.date || fallbackDate) === currentMonth
    )
  }, [transactions, currentMonth])

  const monthlyExpenses = roundCurrency(
    monthlyTransactions
      .filter((item) => item.type === 'expense' && !isVaultTransfer(item))
      .reduce((sum, item) => sum + Number(item.amount || 0), 0)
  )

  const monthlyNonBonusEarnings = roundCurrency(
    monthlyTransactions
      .filter((item) => item.type === 'income' && !item.incentiveId)
      .reduce((sum, item) => sum + Number(item.amount || 0), 0)
  )
  const monthlyIncentives = useMemo(() => {
    const fallbackDate = getLocalDate()
    return (incentiveBonuses || []).filter(
      (b) => getMonth(b.date || fallbackDate) === currentMonth
    )
  }, [incentiveBonuses, currentMonth])
  const monthlyIncentivesTotal = roundCurrency(
    monthlyIncentives.reduce((sum, b) => sum + Number(b.amount || 0), 0)
  )

  const effectiveMonthlyIncome = roundCurrency(
    (Number(data.monthlyIncome || 0) > 0
      ? Number(data.monthlyIncome || 0)
      : monthlyNonBonusEarnings) + monthlyIncentivesTotal
  )
  const monthlySaved = Math.max(
    0,
    roundCurrency(effectiveMonthlyIncome - monthlyExpenses)
  )
  const saveRate = effectiveMonthlyIncome
    ? Math.max(0, Math.round((monthlySaved / effectiveMonthlyIncome) * 100))
    : 0

  const totalAssets = roundCurrency(
    (data.assets || []).reduce((sum, item) => sum + Number(item.amount || 0), 0)
  )
  const loanDebt = roundCurrency(
    activeLoans.reduce(
      (sum, loan) => sum + Number(loan.remainingBalance || 0),
      0
    )
  )

  const billsSummary = useMemo(() => {
    const unpaid = bills.filter((b) => !b.paid)
    const unpaidTotal = roundCurrency(
      unpaid.reduce((sum, b) => sum + Number(b.amount || 0), 0)
    )
    const emiTotal = roundCurrency(
      unpaid.reduce((sum, b) => {
        const emi = Number(b.emiAmount || 0)
        if (emi > 0) return sum + emi
        return b.loanId || b.loanEmiId ? sum + Number(b.amount || 0) : sum
      }, 0)
    )
    const withDueDate = unpaid
      .filter((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.dueDate || ''))
      .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
    return {
      unpaidCount: unpaid.length,
      unpaidTotal,
      emiTotal,
      nextDueDate: withDueDate[0]?.dueDate || '',
    }
  }, [bills])

  const dueAlerts = useMemo(() => {
    const todayDate = getLocalDate()
    const monthKey = getMonth(todayDate)
    const dismissed = data.settings?.dismissedAlerts || {}
    const alerts = []
    const coveredLoanIds = new Set()

    bills.forEach((bill) => {
      if (bill.paid || !bill.dueDate) return
      const daysUntil = getDaysUntilDate(bill.dueDate, todayDate)
      if (daysUntil === null || daysUntil > 5) return
      const linkedLoanId = bill.loanId || bill.loanEmiId
      if (linkedLoanId) coveredLoanIds.add(linkedLoanId)

      const alertKey = `bill-${bill.id}-${bill.dueDate}`
      if (dismissed[alertKey]) return

      const displayAmount =
        Number(bill.emiAmount || 0) > 0 ? bill.emiAmount : bill.amount
      alerts.push({
        alertKey,
        kind: 'bill',
        billId: bill.id,
        loanId: linkedLoanId || null,
        title: bill.title,
        amount: roundCurrency(displayAmount),
        totalAmount: roundCurrency(bill.amount),
        dueDate: bill.dueDate,
        daysUntil,
        status: getDueStatusInfo(daysUntil),
      })
    })

    loans.forEach((loan) => {
      if (loan.active === false) return
      const remaining = Number(loan.remainingBalance || 0)
      const emi = Number(loan.emiAmount || loan.monthlyEmi || 0)
      const alertAmt = emi > 0 ? emi : loan.dueDate ? remaining : 0
      if (remaining <= 0 || alertAmt <= 0) return
      if (coveredLoanIds.has(loan.id)) return
      if ((loan.paidMonths || []).includes(monthKey)) return

      const dueDate = getLoanDisplayDueDate(loan, monthKey)
      const daysUntil = getDaysUntilDate(dueDate, todayDate)
      if (daysUntil === null || daysUntil > 5) return

      const alertKey = `loan-${loan.id}-${dueDate}`
      if (dismissed[alertKey]) return

      alerts.push({
        alertKey,
        kind: 'loan',
        billId: null,
        loanId: loan.id,
        title:
          loan.entryKind === 'emi' || emi > 0
            ? `${loan.name} EMI`
            : loan.name,
        amount: roundCurrency(alertAmt),
        totalAmount: roundCurrency(remaining),
        dueDate,
        daysUntil,
        status: getDueStatusInfo(daysUntil),
      })
    })

    ;(creditCards || []).forEach((card) => {
      const rem = Number(card.remainingBill || 0)
      if (rem <= 0 || !card.dueDate) return
      const daysUntil = getDaysUntilDate(card.dueDate, todayDate)
      if (daysUntil === null || daysUntil > 5) return
      const alertKey = `card-${card.id}-${card.dueDate}`
      if (dismissed[alertKey]) return
      alerts.push({
        alertKey,
        kind: 'card',
        billId: null,
        loanId: null,
        title: `${card.name} Card Bill`,
        amount: roundCurrency(rem),
        totalAmount: roundCurrency(card.billAmount || rem),
        dueDate: card.dueDate,
        daysUntil,
        status: getDueStatusInfo(daysUntil),
      })
    })

    ;(friendDebts || []).forEach((item) => {
      const rem = Number(item.remainingBalance || 0)
      if (rem <= 0 || !item.dueDate) return
      const daysUntil = getDaysUntilDate(item.dueDate, todayDate)
      if (daysUntil === null || daysUntil > 5) return
      const alertKey = `friend-debt-${item.id}-${item.dueDate}`
      if (dismissed[alertKey]) return
      alerts.push({
        alertKey,
        kind: 'friend-debt',
        billId: null,
        loanId: null,
        title: `Repay ${item.name}`,
        amount: roundCurrency(rem),
        totalAmount: roundCurrency(item.totalAmount || rem),
        dueDate: item.dueDate,
        daysUntil,
        status: getDueStatusInfo(daysUntil),
      })
    })

    return alerts.sort((a, b) => a.daysUntil - b.daysUntil)
  }, [bills, loans, creditCards, friendDebts, data.settings?.dismissedAlerts])

  const dismissDueAlert = (alertKey) => {
    const existing = data.settings?.dismissedAlerts || {}
    updateSettings({
      dismissedAlerts: {
        ...existing,
        [alertKey]: today,
      },
    })
  }

  const dismissAllDueAlerts = () => {
    if (dueAlerts.length === 0) return
    const nextDismissed = { ...(data.settings?.dismissedAlerts || {}) }
    dueAlerts.forEach((alert) => {
      nextDismissed[alert.alertKey] = today
    })
    updateSettings({ dismissedAlerts: nextDismissed })
  }

  const emergencySaved = roundCurrency(Number(emergencyGoal?.saved || 0))
  const emergencyTarget = roundCurrency(Number(emergencyGoal?.target || 0))
  const emergencyMonthly = roundCurrency(Number(emergencyGoal?.monthly || 0))

  const regularGoalsSaved = roundCurrency(
    regularGoals.reduce((sum, goal) => sum + Number(goal.saved || 0), 0)
  )
  const totalSavedAllVaults = roundCurrency(emergencySaved + regularGoalsSaved)

  const netWorth = roundCurrency(
    totalAssets + totalSavedAllVaults - loanDebt
  )

  const categoryBudgets = useMemo(
    () => data.categoryBudgets || {},
    [data.categoryBudgets]
  )
  const categorySpending = useMemo(() => {
    const result = {}
    monthlyTransactions
      .filter((item) => item.type === 'expense')
      .forEach((item) => {
        const category = item.category || 'Other'
        result[category] = roundCurrency(
          (result[category] || 0) + Number(item.amount || 0)
        )
      })
    return result
  }, [monthlyTransactions])

  const totalBudget = roundCurrency(
    Object.values(categoryBudgets).reduce(
      (sum, amount) => sum + Number(amount || 0),
      0
    )
  )

  const overLimitBudgets = useMemo(() => {
    return Object.entries(categoryBudgets || {})
      .map(([category, rawLimit]) => {
        const limit = toNonNegativeNumber(roundCurrency(rawLimit, 0))
        const spent = toNonNegativeNumber(
          roundCurrency(categorySpending[category] || 0, 0)
        )
        const remaining = roundCurrency(limit - spent)
        const overAmount = roundCurrency(spent - limit)
        return {
          category,
          limit,
          spent,
          remaining,
          overAmount,
          percentUsed: limit > 0 ? Math.round((spent / limit) * 100) : 0,
          meta: CATEGORY_META[category] || CATEGORY_META.Other,
        }
      })
      .filter((item) => item.limit > 0 && item.overAmount > 0)
      .sort((a, b) => b.overAmount - a.overAmount)
  }, [categoryBudgets, categorySpending])

  const totalOverLimitAmount = roundCurrency(
    overLimitBudgets.reduce((sum, item) => sum + item.overAmount, 0)
  )

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(`${selectedDate}T12:00:00`)
      const day = date.getDay()
      date.setDate(date.getDate() - ((day + 6) % 7) + index)

      const dateString = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-')

      const spent = roundCurrency(
        transactions
          .filter(
            (item) =>
              item.date === dateString &&
              item.type === 'expense' &&
              !isVaultTransfer(item)
          )
          .reduce((sum, item) => sum + Number(item.amount || 0), 0)
      )

      const earned = roundCurrency(
        transactions
          .filter((item) => item.date === dateString && item.type === 'income')
          .reduce((sum, item) => sum + Number(item.amount || 0), 0)
      )

      return {
        date: dateString,
        day: date.toLocaleDateString('en-IN', { weekday: 'short' }),
        spent,
        earned,
      }
    })
  }, [selectedDate, transactions])

  const prevWeekKeys = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(`${weekDays[0].date}T12:00:00`)
      date.setDate(date.getDate() - 7 + index)
      return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-')
    })
  }, [weekDays])

  const weekDateKeys = useMemo(() => weekDays.map((d) => d.date), [weekDays])

  const getPaydayBaseAmount = (freq) => {
    const raw =
      freq === 'Daily'
        ? Number(data.settings?.paydayDailyAmount ?? 0)
        : freq === 'Weekly'
        ? Number(data.settings?.paydayWeeklyAmount ?? 0)
        : Number(data.settings?.paydayMonthlyAmount ?? 0)
    return raw > 0 ? String(raw) : ''
  }

  const getSavedSectionsForFreq = (freq) => {
    const saved = data.settings?.paydaySections?.[freq]
    if (saved) {
      return {
        needs: toNonNegativeNumber(roundCurrency(saved.needs, 0)),
        wants: toNonNegativeNumber(roundCurrency(saved.wants, 0)),
        savings: toNonNegativeNumber(roundCurrency(saved.savings, 0)),
        mom: toNonNegativeNumber(roundCurrency(saved.mom || 0, 0)),
      }
    }
    const base = toNonNegativeNumber(roundCurrency(getPaydayBaseAmount(freq), 0))
    const r = data.settings?.paydayRatios || {
      needs: 50,
      wants: 30,
      savings: 20,
      mom: 0,
    }
    return {
      needs: roundCurrency((base * (r.needs || 0)) / 100),
      wants: roundCurrency((base * (r.wants || 0)) / 100),
      savings: roundCurrency((base * (r.savings || 0)) / 100),
      mom: roundCurrency((base * (r.mom || 0)) / 100),
    }
  }

  const getSectionDeductionsForFreq = (freq) => {
    let needs = 0
    let wants = 0
    let savings = 0
    let mom = 0
    const monthKey = getMonth(selectedDate)
    for (const t of transactions) {
      if (t.type !== 'expense' || !SPLIT_SECTION_LABELS[t.splitSection]) {
        continue
      }
      const inPeriod =
        freq === 'Daily'
          ? t.date === selectedDate
          : freq === 'Weekly'
            ? weekDateKeys.includes(t.date)
            : getMonth(t.date) === monthKey
      if (!inPeriod) continue
      const amt = Number(t.amount || 0)
      if (t.splitSection === 'needs') needs = roundCurrency(needs + amt)
      else if (t.splitSection === 'wants') wants = roundCurrency(wants + amt)
      else if (t.splitSection === 'savings') {
        savings = roundCurrency(savings + amt)
      } else if (t.splitSection === 'mom') mom = roundCurrency(mom + amt)
    }
    return { needs, wants, savings, mom }
  }

  const activeSectionTargets = getSavedSectionsForFreq(payFrequency)
  const sectionDeductions = getSectionDeductionsForFreq(payFrequency)
  const modalSectionDeductions = getSectionDeductionsForFreq(modalPayFrequency)

  const sectionRemaining = {
    needs: roundCurrency(activeSectionTargets.needs - sectionDeductions.needs),
    wants: roundCurrency(activeSectionTargets.wants - sectionDeductions.wants),
    savings: roundCurrency(
      activeSectionTargets.savings - sectionDeductions.savings
    ),
    mom: roundCurrency(activeSectionTargets.mom - sectionDeductions.mom),
  }

  const weeklyInsights = useMemo(() => {
    const thisWeekExpenses = transactions.filter(
      (t) =>
        weekDateKeys.includes(t.date) &&
        t.type === 'expense' &&
        !isVaultTransfer(t)
    )
    const prevWeekExpenses = transactions.filter(
      (t) =>
        prevWeekKeys.includes(t.date) &&
        t.type === 'expense' &&
        !isVaultTransfer(t)
    )

    const totalThisWeek = roundCurrency(
      thisWeekExpenses.reduce((sum, t) => sum + Number(t.amount || 0), 0)
    )

    const catMap = {}
    const catItemsMap = {}
    thisWeekExpenses.forEach((t) => {
      const cat = t.category || 'Other'
      catMap[cat] = roundCurrency((catMap[cat] || 0) + Number(t.amount || 0))
      if (!catItemsMap[cat]) catItemsMap[cat] = []
      catItemsMap[cat].push(t)
    })

    const prevCatMap = {}
    prevWeekExpenses.forEach((t) => {
      const cat = t.category || 'Other'
      prevCatMap[cat] = roundCurrency(
        (prevCatMap[cat] || 0) + Number(t.amount || 0)
      )
    })

    const breakdown = Object.entries(catMap)
      .map(([category, amount]) => {
        const prevAmount = prevCatMap[category] || 0
        const weeklyBudgetRef = Math.round(
          Number(categoryBudgets[category] || 0) / 4
        )
        const sharePct =
          totalThisWeek > 0
            ? Math.max(1, Math.round((amount / totalThisWeek) * 100))
            : 100

        let badgeText
        let isPositiveGood

        if (prevAmount > 0) {
          const pct = Math.round(((amount - prevAmount) / prevAmount) * 100)
          badgeText = pct > 0 ? `+${pct}% vs last wk` : `${pct}% vs last wk`
          isPositiveGood = pct <= 0
        } else if (weeklyBudgetRef > 0) {
          const usedPct = Math.round((amount / weeklyBudgetRef) * 100)
          badgeText = `${usedPct}% of wk limit`
          isPositiveGood = usedPct <= 100
        } else {
          badgeText = `${sharePct}% share`
          isPositiveGood = true
        }

        const dailySeries = weekDateKeys.map((dayKey) =>
          roundCurrency(
            thisWeekExpenses
              .filter(
                (t) => t.date === dayKey && (t.category || 'Other') === category
              )
              .reduce((s, t) => s + Number(t.amount || 0), 0)
          )
        )

        return {
          category,
          amount,
          badgeText,
          isPositiveGood,
          sharePct,
          dailySeries,
          items: catItemsMap[category] || [],
          meta: CATEGORY_META[category] || CATEGORY_META.Other,
        }
      })
      .sort((a, b) => b.amount - a.amount)

    return { totalThisWeek, breakdown }
  }, [transactions, weekDateKeys, prevWeekKeys, categoryBudgets])

  const completeHistory = useMemo(() => {
    const fallbackDate = getLocalDate()
    const records = []

    transactions.forEach((t) => {
      const isIncome = t.type === 'income'
      const isGoal = isVaultTransfer(t)
      const isLoan = Boolean(t.loanId || t.category === 'Bills & EMI')

      const sectionTag = SPLIT_SECTION_LABELS[t.splitSection]
      records.push({
        id: `tx-${t.id}`,
        date: t.date || fallbackDate,
        title: t.title || t.category || (isIncome ? 'Income' : 'Expense'),
        category: t.category || (isIncome ? 'Salary' : 'Other'),
        subtitle: `${t.category || (isIncome ? 'Salary' : 'Daily')} · ${
          isIncome ? 'Credited' : isGoal ? 'Saved' : 'Spent'
        }${sectionTag ? ` · ${sectionTag}` : ''}`,
        amount: Number(t.amount || 0),
        sign: isIncome ? '+' : '-',
        group: isIncome
          ? 'Income'
          : isGoal
          ? 'Goals'
          : isLoan
          ? 'Loans'
          : 'Expenses',
      })
    })

    loans.forEach((loan) => {
      ;(loan.payments || []).forEach((p, idx) => {
        const alreadyInTx = transactions.some(
          (t) =>
            t.loanId === loan.id &&
            t.date === p.date &&
            Number(t.amount) === Number(p.amount)
        )
        if (!alreadyInTx) {
          records.push({
            id: `loan-pay-${loan.id}-${p.id || idx}`,
            date: p.date || fallbackDate,
            title: `${loan.name} (${p.type || 'EMI'})`,
            category: 'Bills & EMI',
            subtitle: 'Loan repayment',
            amount: Number(p.amount || 0),
            sign: '-',
            group: 'Loans',
          })
        }
      })
    })

    bills
      .filter((b) => b.paid && !b.loanId && !b.loanEmiId)
      .forEach((b) => {
        records.push({
          id: `bill-${b.id}`,
          date: b.dueDate || fallbackDate,
          title: `${b.title} (Bill Paid)`,
          category: 'Bills & EMI',
          subtitle: 'Monthly bill',
          amount: Number(b.amount || 0),
          sign: '-',
          group: 'Expenses',
        })
      })

    return records.sort((a, b) => String(b.date).localeCompare(String(a.date)))
  }, [transactions, loans, bills])

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'All') return completeHistory
    return completeHistory.filter((item) => item.group === historyFilter)
  }, [completeHistory, historyFilter])

  const isDarkTheme = themeMode !== 'white'

  const weeklyBarData = {
    labels: weekDays.map((d) => d.day),
    datasets: [
      {
        label: 'Expense',
        data: weekDays.map((d) => d.spent),
        backgroundColor: isDarkTheme ? '#34d399' : '#133326',
        borderRadius: 8,
      },
      {
        label: 'Income',
        data: weekDays.map((d) => d.earned),
        backgroundColor: '#a3e635',
        borderRadius: 8,
      },
    ],
  }

  const categoryEntries = Object.entries(categorySpending).filter(
    ([, val]) => val > 0
  )

  const doughnutData = {
    labels:
      categoryEntries.length > 0
        ? categoryEntries.map(([cat]) => cat)
        : ['No Spending'],
    datasets: [
      {
        data:
          categoryEntries.length > 0
            ? categoryEntries.map(([, val]) => val)
            : [1],
        backgroundColor:
          categoryEntries.length > 0
            ? categoryEntries.map(
                ([cat]) => (CATEGORY_META[cat] || CATEGORY_META.Other).stroke
              )
            : ['#e5e7eb'],
        borderWidth: 0,
      },
    ],
  }

  const sixMonthsData = useMemo(() => {
    const months = []
    const base = new Date(`${currentMonth}-01T12:00:00`)
    for (let i = 5; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}`
      const label = d.toLocaleDateString('en-IN', { month: 'short' })
      const exp = roundCurrency(
        transactions
          .filter(
            (t) =>
              getMonth(t.date || '') === key &&
              t.type === 'expense' &&
              !isVaultTransfer(t)
          )
          .reduce((s, t) => s + Number(t.amount || 0), 0)
      )
      const inc = roundCurrency(
        transactions
          .filter((t) => getMonth(t.date || '') === key && t.type === 'income')
          .reduce((s, t) => s + Number(t.amount || 0), 0)
      )
      months.push({ label, exp, inc })
    }
    return months
  }, [currentMonth, transactions])

  const trendLineData = {
    labels: sixMonthsData.map((m) => m.label),
    datasets: [
      {
        label: 'Expenses',
        data: sixMonthsData.map((m) => m.exp),
        borderColor: '#0284c7',
        backgroundColor: 'rgba(2, 132, 199, 0.1)',
        tension: 0.35,
        fill: true,
        pointBackgroundColor: '#0284c7',
      },
      {
        label: 'Income',
        data: sixMonthsData.map((m) => m.inc),
        borderColor: '#65a30d',
        backgroundColor: 'rgba(163, 230, 53, 0.25)',
        tension: 0.35,
        fill: true,
        pointBackgroundColor: '#a3e635',
      },
    ],
  }

  const budgetCompareCategories = [
    'Food',
    'Groceries',
    'Transport',
    'Shopping',
    'Home Rent',
  ]
  const budgetCompareData = {
    labels: budgetCompareCategories,
    datasets: [
      {
        label: 'Budget Limit',
        data: budgetCompareCategories.map((c) => Number(categoryBudgets[c] || 0)),
        backgroundColor: isDarkTheme ? '#243a31' : '#e5e7eb',
        borderRadius: 6,
      },
      {
        label: 'Actual Spent',
        data: budgetCompareCategories.map((c) =>
          Number(categorySpending[c] || 0)
        ),
        backgroundColor: '#a3e635',
        borderRadius: 6,
      },
    ],
  }

  const commonChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: isDarkTheme ? '#d8e8df' : '#1f2937',
          boxWidth: 10,
          usePointStyle: true,
          font: { size: 11, weight: '500' },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: isDarkTheme ? '#9fb5aa' : '#6b7280',
          font: { size: 10 },
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: isDarkTheme ? 'rgba(255, 255, 255, 0.08)' : '#f3f4f6',
        },
        ticks: {
          color: isDarkTheme ? '#9fb5aa' : '#6b7280',
          font: { size: 10 },
        },
      },
    },
  }

  const handleAddTransaction = (event) => {
    event.preventDefault()
    const amount = roundCurrency(transactionAmount, NaN)
    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice('Enter a valid positive amount.')
      return
    }

    let allocatedGoalName = ''

    if (convertToGoal) {
      if (allGoals.length === 0) {
        showNotice(
          'Create an Emergency Fund or Savings Goal in Monthly → Goals first.'
        )
        return
      }
      const targetGoal =
        allGoals.find((g) => g.id === effectiveSelectedGoalId) || emergencyGoal
      if (targetGoal) {
        updateSavingsGoal(targetGoal.id, {
          saved: roundCurrency(Number(targetGoal.saved || 0) + amount),
        })
        allocatedGoalName = targetGoal.name
      }
    }

    const shouldDeduct = transactionType === 'expense' && txDeductMode === 'deduct'
    const targetTxSection = shouldDeduct
      ? SPLIT_SECTION_LABELS[txSection]
        ? txSection
        : 'needs'
      : undefined

    addTransaction({
      type: transactionType,
      title: allocatedGoalName
        ? `${transactionCategory} → ${allocatedGoalName}`
        : transactionType === 'expense'
        ? transactionCategory
        : 'Income',
      category:
        transactionType === 'expense' ? transactionCategory : 'Income',
      amount,
      date: selectedDate,
      goalAllocated: allocatedGoalName || undefined,
      ...(transactionType === 'expense'
        ? { deductPool: shouldDeduct && pocketPoolStats.enabled }
        : {}),
      ...(targetTxSection ? { splitSection: targetTxSection } : {}),
    })

    if (targetTxSection) {
      const nextRem = roundCurrency(
        activeSectionTargets[targetTxSection] -
          (sectionDeductions[targetTxSection] + amount)
      )
      showNotice(
        `Deducted ${money(amount, sym)} from ${SPLIT_SECTION_LABELS[targetTxSection]} (${money(nextRem, sym)} left)`
      )
    } else if (transactionType === 'expense') {
      showNotice(
        `Logged ${money(amount, sym)} (${transactionCategory}) without pool/bucket deduction.`
      )
    }

    setTransactionAmount('')
    setConvertToGoal(false)
  }

  const handleDeleteTxWithUndo = (item) => {
    const bonusRecord = item.incentiveId
      ? (incentiveBonuses || []).find((b) => b.id === item.incentiveId) || null
      : null
    setLastDeletedTx(bonusRecord ? { ...item, _bonusRecord: bonusRecord } : item)
    deleteTransaction(item.id)
  }

  const handleUndoDelete = () => {
    const tx = lastDeletedTx
    if (!tx) return
    setLastDeletedTx(null)
    if (tx._bonusRecord) {
      const b = tx._bonusRecord
      const restoredTotal = Number(b.amount || 0)
      const derivedRatios =
        b.splitLikePay && b.splitAmounts && restoredTotal > 0
          ? {
              needs: roundCurrency((b.splitAmounts.needs / restoredTotal) * 100),
              wants: roundCurrency((b.splitAmounts.wants / restoredTotal) * 100),
              savings: roundCurrency(
                (b.splitAmounts.savings / restoredTotal) * 100
              ),
            }
          : undefined
      addIncentiveBonus({
        category: b.category,
        amount: b.amount,
        note: b.note,
        date: b.date,
        splitLikePay: Boolean(b.splitLikePay),
        routeToPool: Boolean(tx.poolCredited),
        splitFreq: b.splitFreq,
        splitRatios: derivedRatios,
      })
      showNotice('Incentive / bonus restored.')
      return
    }
    addTransaction({
      ...tx,
      deductPool: Boolean(tx.poolDeducted),
      creditPool: Boolean(tx.poolCredited),
    })
    showNotice('Transaction restored.')
  }

  const handleAddTask = (event) => {
    event.preventDefault()
    if (!taskTitle.trim()) return
    addTask({
      title: taskTitle.trim(),
      date: selectedDate,
      completed: false,
    })
    setTaskTitle('')
  }

  const handleStartEditLoan = (loan) => {
    if (editingLoan === loan.id) {
      setEditingLoan(false)
      return
    }
    setEditLoanKind(loan.entryKind === 'emi' ? 'emi' : 'loan')
    setLoanName(loan.name || '')
    setLoanTotal(String(loan.totalAmount ?? loan.principalAmount ?? 0))
    setLoanRemaining(String(loan.remainingBalance ?? loan.totalAmount ?? 0))
    const currentEmi = Number(loan.emiAmount ?? loan.monthlyEmi ?? 0)
    setLoanEmi(currentEmi > 0 ? String(currentEmi) : '')
    const defaultRemEmis =
      loan.remainingEmis !== undefined
        ? loan.remainingEmis
        : currentEmi > 0 && Number(loan.remainingBalance || 0) > 0
          ? Math.ceil(Number(loan.remainingBalance || 0) / currentEmi)
          : 0
    setLoanEmiCount(String(defaultRemEmis))
    setLoanDueDate(getLoanDisplayDueDate(loan, todayMonthKey) || today)
    setEditingLoan(loan.id)
  }

  const handleSaveLoan = (event) => {
    event.preventDefault()
    if (!editingLoan) return
    const emi =
      loanEmi.trim() === '' ? 0 : roundCurrency(loanEmi, NaN)
    const parsedRemEmis =
      loanEmiCount.trim() === ''
        ? null
        : Math.trunc(Number(loanEmiCount))
    const rawTotal = roundCurrency(loanTotal, NaN)
    const remaining = roundCurrency(loanRemaining, NaN)
    const total =
      editLoanKind === 'emi' &&
      (!Number.isFinite(rawTotal) || rawTotal <= 0) &&
      Number.isFinite(emi) &&
      emi > 0 &&
      parsedRemEmis !== null &&
      parsedRemEmis > 0
        ? roundCurrency(emi * parsedRemEmis)
        : editLoanKind === 'emi' &&
          Number.isFinite(rawTotal) &&
          rawTotal > 0 &&
          Number.isFinite(remaining) &&
          remaining > rawTotal
          ? remaining
          : rawTotal
    const resolvedRemEmis =
      parsedRemEmis !== null
        ? parsedRemEmis
        : remaining <= 0
          ? 0
          : emi > 0
            ? Math.ceil(remaining / emi)
            : 0
    if (
      !loanName.trim() ||
      !Number.isFinite(total) ||
      total <= 0 ||
      !Number.isFinite(remaining) ||
      !Number.isFinite(emi) ||
      emi < 0 ||
      (editLoanKind === 'emi' && emi <= 0) ||
      !Number.isFinite(resolvedRemEmis) ||
      resolvedRemEmis < 0
    ) {
      showNotice(
        editLoanKind === 'emi'
          ? 'Enter EMI name, EMI amount, EMIs to pay, and valid balance.'
          : 'Enter valid loan name, total, and remaining balance.'
      )
      return
    }

    const existingLoan = loans.find((l) => l.id === editingLoan)
    const updatedEmiCount = Math.max(
      resolvedRemEmis,
      Number(existingLoan?.emiCount || 0)
    )
    const validDueDate = /^\d{4}-\d{2}-\d{2}$/.test(loanDueDate)
      ? loanDueDate
      : today
    updateLoan(editingLoan, {
      entryKind: editLoanKind,
      name: loanName.trim(),
      totalAmount: total,
      principalAmount: total,
      remainingBalance: remaining,
      emiAmount: emi,
      monthlyEmi: emi,
      emiCount: updatedEmiCount,
      remainingEmis: resolvedRemEmis,
      dueDate: validDueDate,
      dueDay: extractDueDay(validDueDate, 5),
    })
    setEditingLoan(false)
    showNotice(editLoanKind === 'emi' ? 'EMI details saved.' : 'Loan details saved.')
  }

  const handleCreateLoan = (event) => {
    event.preventDefault()
    const isEmiMode = newLoanKind === 'emi'
    const emi =
      newLoanEmi.trim() === '' ? (isEmiMode ? NaN : 0) : roundCurrency(newLoanEmi, NaN)
    const parsedCount =
      newLoanEmiCount.trim() === '' ? null : Math.trunc(Number(newLoanEmiCount))
    const rawTotalInput =
      newLoanTotal.trim() === '' ? null : roundCurrency(newLoanTotal, NaN)
    const total = isEmiMode
      ? Number.isFinite(emi) && emi > 0 && parsedCount && parsedCount > 0
        ? roundCurrency(emi * parsedCount)
        : NaN
      : rawTotalInput !== null && Number.isFinite(rawTotalInput) && rawTotalInput > 0
        ? rawTotalInput
        : parsedCount && parsedCount > 0 && Number.isFinite(emi) && emi > 0
          ? roundCurrency(emi * parsedCount)
          : NaN
    const remaining =
      newLoanRemaining.trim() === ''
        ? total
        : roundCurrency(newLoanRemaining, NaN)
    if (
      !newLoanName.trim() ||
      !Number.isFinite(total) ||
      total <= 0 ||
      !Number.isFinite(remaining) ||
      !Number.isFinite(emi) ||
      emi < 0 ||
      (isEmiMode && (emi <= 0 || !parsedCount || parsedCount <= 0)) ||
      (!isEmiMode && parsedCount !== null && (!Number.isFinite(parsedCount) || parsedCount <= 0))
    ) {
      showNotice(
        isEmiMode
          ? 'Enter EMI name, EMI amount, and number of EMIs to pay.'
          : 'Enter a loan name and valid principal amount.'
      )
      return
    }

    const resolvedEmiCount =
      parsedCount && parsedCount > 0
        ? parsedCount
        : emi > 0
          ? Math.max(1, Math.ceil(total / emi))
          : 0
    const resolvedRemEmis =
      remaining <= 0
        ? 0
        : parsedCount && parsedCount > 0 && newLoanRemaining.trim() === ''
          ? parsedCount
          : emi > 0
            ? Math.ceil(remaining / emi)
            : 0
    const validDueDate = /^\d{4}-\d{2}-\d{2}$/.test(newLoanDueDate)
      ? newLoanDueDate
      : today
    addLoanEmi({
      entryKind: newLoanKind,
      name: newLoanName.trim(),
      principalAmount: total,
      totalAmount: total,
      remainingBalance: remaining,
      emiAmount: emi,
      monthlyEmi: emi,
      emiCount: resolvedEmiCount,
      remainingEmis: resolvedRemEmis,
      dueDate: validDueDate,
      dueDay: extractDueDay(validDueDate, 5),
      active: true,
    })
    setNewLoanName('')
    setNewLoanTotal('')
    setNewLoanRemaining('')
    setNewLoanEmi('')
    setNewLoanEmiCount('')
    setNewLoanDueDate(today)
    setShowAddLoan(false)
    showNotice(isEmiMode ? 'EMI schedule added.' : 'Loan added.')
  }

  const formatBalanceNotice = (label, nextBalance) =>
    nextBalance < 0
      ? `${label} Balance is now ${money(nextBalance, sym)} (overpaid).`
      : nextBalance === 0
      ? `${label} Balance settled at ${money(0, sym)}!`
      : `${label} Remaining balance: ${money(nextBalance, sym)}.`

  const handleExtraPayment = (event, loan) => {
    event.preventDefault()
    const amount = roundCurrency(extraPayments[loan.id] || 0, NaN)
    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice('Enter a valid positive payment amount.')
      return
    }

    const nextBalance = roundCurrency(
      Number(loan.remainingBalance || 0) - amount
    )
    const success = addExtraLoanPayment(loan.id, amount, today)
    if (success) {
      setExtraPayments((prev) => ({ ...prev, [loan.id]: '' }))
      showNotice(
        formatBalanceNotice(`Paid ${money(amount, sym)}!`, nextBalance)
      )
    }
  }

  const handlePayLoanEmi = (loan) => {
    const emi = roundCurrency(loan.emiAmount || loan.monthlyEmi || 0)
    if (emi <= 0) {
      showNotice('Set a valid EMI amount first.')
      return
    }
    const nextBalance = payLoanEmi(loan.id, today)
    if (nextBalance !== null) {
      showNotice(
        formatBalanceNotice(`Paid EMI ${money(emi, sym)}!`, nextBalance)
      )
    }
  }

  const handlePayOffLoan = (loan) => {
    const remaining = roundCurrency(Number(loan.remainingBalance || 0))
    if (remaining <= 0) return
    const nextBalance = payOffLoan(loan.id, today)
    if (nextBalance !== null) {
      showNotice(`${loan.name} paid off (${money(remaining, sym)})!`)
    }
  }

  const openPocketPoolSetup = () => {
    if (showPoolSetup && pocketPoolStats.enabled) {
      setShowPoolSetup(false)
      return
    }
    setPoolBalanceInput(
      pocketPoolStats.enabled || Number(pocketPool?.balance || 0) !== 0
        ? String(pocketPoolStats.balance)
        : ''
    )
    const defaultDays = pocketPoolStats.daysLeft > 0
      ? pocketPoolStats.daysLeft
      : Number(pocketPool?.daysPlanned || 15)
    setPoolDaysInput(String(defaultDays))
    setPoolEndDateInput(
      pocketPoolStats.endDate || addDaysToDate(today, defaultDays - 1)
    )
    setPoolCarryoverInput(Boolean(pocketPool?.carryoverUnused))
    setShowPoolSetup(true)
  }

  const handleSavePocketPool = (event) => {
    event.preventDefault()
    const parsedBal =
      poolBalanceInput.trim() === '' ? 0 : roundCurrency(poolBalanceInput, NaN)
    if (!Number.isFinite(parsedBal) || parsedBal < 0) {
      showNotice('Enter a valid account pool balance (0 or more).')
      return
    }

    let resolvedDays
    let resolvedEndDate
    if (poolDurationMode === 'days') {
      const parsedDays = Math.trunc(Number(poolDaysInput))
      if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
        showNotice('Enter between 1 and 3650 days.')
        return
      }
      resolvedDays = parsedDays
      resolvedEndDate = addDaysToDate(today, parsedDays - 1)
    } else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(poolEndDateInput)) {
        showNotice('Select a valid target end date.')
        return
      }
      const diff = getDaysUntilDate(poolEndDateInput, today)
      if (diff === null || diff < 0) {
        showNotice('Select today or a future target end date.')
        return
      }
      resolvedDays = diff + 1
      resolvedEndDate = poolEndDateInput
    }

    const dailySuggestion =
      parsedBal > 0 && resolvedDays > 0
        ? roundCurrency(parsedBal / resolvedDays)
        : 0

    configurePocketPool({
      enabled: true,
      balance: parsedBal,
      initialBalance: Math.max(0, parsedBal),
      daysPlanned: Math.max(1, resolvedDays),
      endDate: resolvedEndDate,
      carryoverUnused: poolCarryoverInput,
      ...(applyPoolToBudgetOnSave
        ? {
            dailyBudgetDate: selectedDate,
            dailyBudgetAmount: dailySuggestion,
          }
        : {}),
    })

    setShowPoolSetup(false)
    showNotice(
      parsedBal === 0
        ? `Account Pool saved at ${money(0, sym)}.`
        : `Account Pool set: ${money(parsedBal, sym)} (${money(
            dailySuggestion,
            sym
          )}/day)`
    )
  }

  const handleTopUpPocketPool = (event) => {
    event.preventDefault()
    const amount = roundCurrency(poolTopUpAmount, NaN)
    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice('Enter a valid positive top-up amount.')
      return
    }
    const nextBalance = topUpPocketPool(
      amount,
      poolTopUpNote.trim() || 'Pocket Pool Top-up',
      today
    )
    setPoolTopUpAmount('')
    setPoolTopUpNote('')
    setShowPoolTopUp(false)
    if (nextBalance !== null) {
      showNotice(
        formatBalanceNotice(
          `Added ${money(amount, sym)} top-up!`,
          nextBalance
        )
      )
    }
  }

  const handleApplyPoolDailyBudget = () => {
    const amount = pocketPoolStats.suggestedDaily
    setDailyBudget(selectedDate, amount)
    showNotice(
      amount === 0
        ? `Daily budget set to ${money(0, sym)}.`
        : `Daily budget set to ${money(amount, sym)}/day!`
    )
  }

  const handleAddBill = (event) => {
    event.preventDefault()
    const amount = roundCurrency(billAmount, NaN)
    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice('Enter a valid positive bill or recharge amount.')
      return
    }
    const cleanTag = billServiceTag.trim()
    const resolvedTitle =
      billTitle.trim() ||
      cleanTag ||
      (billType === 'recharge' ? 'Mobile / Wi-Fi Recharge' : 'Utility Bill')
    addBill({
      title: resolvedTitle,
      billType,
      serviceTag: cleanTag,
      amount,
      emiAmount: 0,
      dueDate: billDueDate,
      paid: false,
    })
    setBillTitle('')
    setBillType('bill')
    setBillServiceTag('')
    setBillAmount('')
    setBillDueDate('')
    setShowAddBill(false)
    showNotice(billType === 'recharge' ? 'Recharge added.' : 'Bill added.')
  }

  const handleStartEditBill = (bill) => {
    if (editingBill === bill.id) {
      setEditingBill(false)
      return
    }
    setEditBillTitle(bill.title || '')
    setEditBillType(bill.billType === 'recharge' ? 'recharge' : 'bill')
    setEditBillServiceTag(bill.serviceTag || '')
    setEditBillAmount(String(bill.amount ?? ''))
    setEditBillEmiAmount(
      (bill.loanId || bill.loanEmiId) &&
        bill.emiAmount &&
        Number(bill.emiAmount) > 0
        ? String(bill.emiAmount)
        : ''
    )
    setEditBillDueDate(bill.dueDate || '')
    setEditingBill(bill.id)
  }

  const handleSaveBill = (event) => {
    event.preventDefault()
    if (!editingBill) return
    const targetBill = bills.find((b) => b.id === editingBill)
    const isLoanLinked = Boolean(targetBill?.loanId || targetBill?.loanEmiId)
    const amount = roundCurrency(editBillAmount, NaN)
    const emiVal = isLoanLinked
      ? editBillEmiAmount.trim() === ''
        ? 0
        : roundCurrency(editBillEmiAmount, NaN)
      : 0
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      (isLoanLinked && (!Number.isFinite(emiVal) || emiVal < 0))
    ) {
      showNotice('Enter a valid positive amount.')
      return
    }
    const cleanTag = editBillServiceTag.trim()
    const resolvedTitle =
      editBillTitle.trim() ||
      cleanTag ||
      (editBillType === 'recharge' ? 'Mobile / Wi-Fi Recharge' : 'Utility Bill')
    updateBill(editingBill, {
      title: resolvedTitle,
      billType: editBillType,
      serviceTag: cleanTag,
      amount,
      emiAmount: emiVal,
      dueDate: editBillDueDate,
    })
    setEditingBill(false)
    showNotice('Bill / Recharge updated.')
  }

  const handleAddGoal = (event) => {
    event.preventDefault()
    const target = roundCurrency(goalTarget, NaN)
    const monthly =
      goalMonthly.trim() === '' ? 0 : roundCurrency(goalMonthly, NaN)
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) {
      showNotice('Enter a goal name and valid target amount.')
      return
    }
    addSavingsGoal({
      name: goalName.trim(),
      target,
      saved: 0,
      monthly: Number.isFinite(monthly) && monthly >= 0 ? monthly : 0,
    })
    setGoalName('')
    setGoalTarget('')
    setGoalMonthly('')
    setShowAddGoal(false)
  }

  const handleContributeGoal = (goal) => {
    if (!goal) return
    const addVal = roundCurrency(goalAddAmounts[goal.id] || 0, NaN)
    if (!Number.isFinite(addVal) || addVal <= 0) {
      showNotice('Enter a valid positive amount to deposit.')
      return
    }
    updateSavingsGoal(goal.id, {
      saved: roundCurrency(toNonNegativeNumber(goal.saved, 0) + addVal),
    })
    addTransaction({
      type: 'expense',
      title: `Deposit → ${goal.name}`,
      category:
        goal.id === emergencyGoal?.id ? 'Emergency Fund' : 'Gold / Savings',
      amount: addVal,
      date: today,
      goalAllocated: goal.name,
    })
    setGoalAddAmounts((prev) => ({ ...prev, [goal.id]: '' }))
    showNotice(`Added ${money(addVal, sym)} to ${goal.name}`)
  }

  const rawPayAmount = toNonNegativeNumber(roundCurrency(paydayAmount || 0, 0))
  const ratiosTotal = roundCurrency(
    ratios.needs + ratios.wants + ratios.savings + (ratios.mom || 0)
  )
  const needsValue = draftSections.needs
  const wantsValue = draftSections.wants
  const savingsValue = draftSections.savings
  const momValue = draftSections.mom || 0
  const sumSplitValues = roundCurrency(
    needsValue + wantsValue + savingsValue + momValue
  )
  const isSplitBalanced =
    Math.abs(ratiosTotal - 100) <= 0.05 ||
    (rawPayAmount > 0 && Math.abs(sumSplitValues - rawPayAmount) <= 0.02)

  const getScaledGoalContribution = (goal, freq = modalPayFrequency) => {
    if (
      paydayGoalDrafts[goal.id] !== undefined &&
      paydayGoalDrafts[goal.id].trim() !== ''
    ) {
      return toNonNegativeNumber(roundCurrency(paydayGoalDrafts[goal.id], 0))
    }
    if (paydayGoalDrafts[goal.id] === '') return 0
    const baseMonthly = roundCurrency(goal.monthly || 0)
    if (freq === 'Daily') return roundCurrency(baseMonthly / 30)
    if (freq === 'Weekly') return roundCurrency(baseMonthly / 4)
    return baseMonthly
  }

  const totalScaledGoalsDeposit = roundCurrency(
    allGoals.reduce(
      (sum, g) => sum + getScaledGoalContribution(g, modalPayFrequency),
      0
    )
  )
  const unallocatedSavings = roundCurrency(savingsValue - totalScaledGoalsDeposit)

  const syncSplitAmountsFromSections = (nextSections) => {
    const n = roundCurrency(nextSections.needs, 0)
    const w = roundCurrency(nextSections.wants, 0)
    const s = roundCurrency(nextSections.savings, 0)
    const m = roundCurrency(nextSections.mom || 0, 0)
    setSplitInputs({
      needs: n > 0 ? String(n) : '',
      wants: w > 0 ? String(w) : '',
      savings: s > 0 ? String(s) : '',
      mom: m > 0 ? String(m) : '',
    })
  }

  const syncRatioStrings = (nextRatios) => {
    setRatioInputs({
      needs: String(nextRatios.needs ?? 0),
      wants: String(nextRatios.wants ?? 0),
      savings: String(nextRatios.savings ?? 0),
      mom: String(nextRatios.mom ?? 0),
    })
  }

  const getFreqBaseSettingKey = (freq) =>
    freq === 'Daily'
      ? 'paydayDailyAmount'
      : freq === 'Weekly'
      ? 'paydayWeeklyAmount'
      : 'paydayMonthlyAmount'

  const handlePaydayAmountChange = (val) => {
    setPaydayAmount(val)
    if (val.trim() === '') {
      const zeroSections = { needs: 0, wants: 0, savings: 0, mom: 0 }
      setDraftSections(zeroSections)
      syncSplitAmountsFromSections(zeroSections)
      return
    }
    const nextPay = toNonNegativeNumber(roundCurrency(val, 0))
    const nextSections = {
      needs: roundCurrency((nextPay * (ratios.needs || 0)) / 100),
      wants: roundCurrency((nextPay * (ratios.wants || 0)) / 100),
      savings: roundCurrency((nextPay * (ratios.savings || 0)) / 100),
      mom: roundCurrency((nextPay * (ratios.mom || 0)) / 100),
    }
    setDraftSections(nextSections)
    syncSplitAmountsFromSections(nextSections)
  }

  const handleRatioSliderChange = (key, rawVal, fromTextInput = false) => {
    setLastEditedRatioKey(key)
    if (fromTextInput) {
      setRatioInputs((prev) => ({ ...prev, [key]: rawVal }))
      if (rawVal.trim() === '') {
        setRatios((prev) => ({ ...prev, [key]: 0 }))
        setDraftSections((prev) => ({ ...prev, [key]: 0 }))
        setSplitInputs((prev) => ({ ...prev, [key]: '' }))
        return
      }
      const parsed = roundCurrency(rawVal, NaN)
      if (!Number.isFinite(parsed) || parsed < 0) return
      const clamped = Math.min(parsed, 100)
      const nextAmt = roundCurrency((rawPayAmount * clamped) / 100)
      setRatios((prev) => ({ ...prev, [key]: clamped }))
      setDraftSections((prev) => ({ ...prev, [key]: nextAmt }))
      setSplitInputs((prev) => ({
        ...prev,
        [key]: nextAmt > 0 ? String(nextAmt) : '',
      }))
      return
    }

    const clamped = Math.min(Math.max(roundCurrency(rawVal, 0), 0), 100)
    const nextAmt = roundCurrency((rawPayAmount * clamped) / 100)
    setRatios((prev) => ({ ...prev, [key]: clamped }))
    setDraftSections((prev) => ({ ...prev, [key]: nextAmt }))
    setRatioInputs((prev) => ({ ...prev, [key]: String(clamped) }))
    setSplitInputs((prev) => ({
      ...prev,
      [key]: nextAmt > 0 ? String(nextAmt) : '',
    }))
  }

  const handleSplitAmountChange = (key, rawValue) => {
    setLastEditedRatioKey(key)
    setSplitInputs((prev) => ({ ...prev, [key]: rawValue }))
    const isBlank = rawValue.trim() === ''
    const parsedAmt = isBlank ? 0 : roundCurrency(rawValue, NaN)
    if (!Number.isFinite(parsedAmt) || parsedAmt < 0) {
      return
    }

    const exactAmt =
      rawPayAmount > 0 ? Math.min(parsedAmt, rawPayAmount) : parsedAmt
    const nextSections = { ...draftSections, [key]: exactAmt }
    setDraftSections(nextSections)

    if (rawPayAmount > 0) {
      const nextPct = roundCurrency((exactAmt / rawPayAmount) * 100)
      setRatios((prev) => ({ ...prev, [key]: nextPct }))
      setRatioInputs((prev) => ({ ...prev, [key]: String(nextPct) }))
      return
    }

    const totalSections = roundCurrency(
      nextSections.needs +
        nextSections.wants +
        nextSections.savings +
        (nextSections.mom || 0)
    )
    if (totalSections > 0) {
      const needsPct = roundCurrency((nextSections.needs / totalSections) * 100)
      const wantsPct = roundCurrency((nextSections.wants / totalSections) * 100)
      const momPct = roundCurrency(
        ((nextSections.mom || 0) / totalSections) * 100
      )
      const savingsPct = roundCurrency(
        Math.max(0, 100 - needsPct - wantsPct - momPct)
      )
      const nextRatios = {
        needs: needsPct,
        wants: wantsPct,
        savings: savingsPct,
        mom: momPct,
      }
      setRatios(nextRatios)
      syncRatioStrings(nextRatios)
    }
  }

  const handleBalanceTo100 = () => {
    const allKeys = ['needs', 'wants', 'savings', 'mom']
    const anchor = allKeys.includes(lastEditedRatioKey)
      ? lastEditedRatioKey
      : 'needs'
    const anchorVal = Math.min(
      Math.max(roundCurrency(ratios[anchor], 0), 0),
      100
    )
    const others = allKeys.filter((k) => k !== anchor)
    const remainingPct = roundCurrency(Math.max(0, 100 - anchorVal))
    const otherSum = roundCurrency(
      others.reduce((s, k) => s + Number(ratios[k] || 0), 0)
    )
    const nextRatios = { ...ratios, [anchor]: anchorVal }
    if (otherSum > 0) {
      const activeOthers = others.filter((k) => Number(ratios[k] || 0) > 0)
      let running = 0
      activeOthers.forEach((k, idx) => {
        if (idx === activeOthers.length - 1) {
          nextRatios[k] = roundCurrency(Math.max(0, remainingPct - running))
        } else {
          const val = roundCurrency(
            (Number(ratios[k] || 0) / otherSum) * remainingPct
          )
          nextRatios[k] = val
          running = roundCurrency(running + val)
        }
      })
      others
        .filter((k) => Number(ratios[k] || 0) <= 0)
        .forEach((k) => {
          nextRatios[k] = 0
        })
    } else {
      const coreOthers = ['needs', 'wants', 'savings'].filter((k) => k !== anchor)
      const splitEach = roundCurrency(remainingPct / coreOthers.length)
      coreOthers.forEach((k, idx) => {
        nextRatios[k] =
          idx === coreOthers.length - 1
            ? roundCurrency(
                Math.max(
                  0,
                  remainingPct - splitEach * (coreOthers.length - 1)
                )
              )
            : splitEach
      })
      if (anchor !== 'mom') nextRatios.mom = 0
    }

    const anchorAmt =
      rawPayAmount > 0
        ? Math.min(draftSections[anchor] || 0, rawPayAmount)
        : draftSections[anchor] || 0
    const nextSections = { ...draftSections, [anchor]: anchorAmt }
    let amtRunning = anchorAmt
    const activeAmts = others.filter((k) => nextRatios[k] > 0)
    others.forEach((k) => {
      if (nextRatios[k] <= 0) nextSections[k] = 0
    })
    activeAmts.forEach((k, idx) => {
      if (idx === activeAmts.length - 1 && rawPayAmount > 0) {
        nextSections[k] = roundCurrency(Math.max(0, rawPayAmount - amtRunning))
      } else {
        const val = roundCurrency((rawPayAmount * nextRatios[k]) / 100)
        nextSections[k] = val
        amtRunning = roundCurrency(amtRunning + val)
      }
    })
    setRatios(nextRatios)
    setDraftSections(nextSections)
    syncRatioStrings(nextRatios)
    syncSplitAmountsFromSections(nextSections)
  }

  const handleSwitchFrequency = (freq) => {
    setPayFrequency(freq)
    updateSettings({ paydayFrequency: freq })
  }

  const handleSwitchModalFrequency = (freq) => {
    setModalPayFrequency(freq)
    setPaydayGoalDrafts({})
    const nextAmtStr = getPaydayBaseAmount(freq)
    setPaydayAmount(nextAmtStr)
    const nextPay = toNonNegativeNumber(roundCurrency(nextAmtStr || 0, 0))
    const nextSections = getSavedSectionsForFreq(freq)
    setDraftSections(nextSections)
    if (nextPay > 0) {
      const derivedRatios = {
        needs: roundCurrency((nextSections.needs / nextPay) * 100),
        wants: roundCurrency((nextSections.wants / nextPay) * 100),
        savings: roundCurrency((nextSections.savings / nextPay) * 100),
        mom: roundCurrency(((nextSections.mom || 0) / nextPay) * 100),
      }
      setRatios(derivedRatios)
      syncRatioStrings(derivedRatios)
    } else {
      const savedRatios = data.settings?.paydayRatios || {
        needs: 50,
        wants: 30,
        savings: 20,
        mom: 0,
      }
      const normalized = {
        needs: Number(savedRatios.needs ?? 50),
        wants: Number(savedRatios.wants ?? 30),
        savings: Number(savedRatios.savings ?? 20),
        mom: Number(savedRatios.mom ?? 0),
      }
      setRatios(normalized)
      syncRatioStrings(normalized)
    }
    syncSplitAmountsFromSections(nextSections)
  }

  const commitPaydayGoalDrafts = (freq) => {
    Object.entries(paydayGoalDrafts).forEach(([goalId, rawVal]) => {
      const entered = toNonNegativeNumber(roundCurrency(rawVal, 0))
      const newMonthly = roundCurrency(
        freq === 'Daily'
          ? entered * 30
          : freq === 'Weekly'
          ? entered * 4
          : entered
      )
      updateSavingsGoal(goalId, { monthly: newMonthly })
    })
  }

  const handleSaveSplitOnly = () => {
    const enteredSectionsTotal = roundCurrency(
      needsValue + wantsValue + savingsValue + momValue
    )
    const baseAmt =
      paydayAmount.trim() === '' && enteredSectionsTotal > 0
        ? enteredSectionsTotal
        : toNonNegativeNumber(roundCurrency(paydayAmount || 0, 0))
    commitPaydayGoalDrafts(modalPayFrequency)
    setPayFrequency(modalPayFrequency)
    updateSettings({
      paydayFrequency: modalPayFrequency,
      paydayRatios: ratios,
      [getFreqBaseSettingKey(modalPayFrequency)]: baseAmt,
      paydaySections: {
        ...(data.settings?.paydaySections || {}),
        [modalPayFrequency]: draftSections,
      },
    })
    setPaydayGoalDrafts({})
    setShowPayday(false)
    showNotice(`${modalPayFrequency} split plan saved!`)
  }

  const handleAddPaydayGoal = (e) => {
    e.preventDefault()
    const inputVal = roundCurrency(paydayGoalMonthly || 0, NaN)
    if (!paydayGoalName.trim() || !Number.isFinite(inputVal) || inputVal <= 0) {
      showNotice('Enter a goal name and valid positive amount.')
      return
    }
    const normalizedMonthly =
      modalPayFrequency === 'Daily'
        ? roundCurrency(inputVal * 30)
        : modalPayFrequency === 'Weekly'
        ? roundCurrency(inputVal * 4)
        : inputVal

    addSavingsGoal({
      name: paydayGoalName.trim(),
      target: roundCurrency(normalizedMonthly * 12),
      saved: 0,
      monthly: normalizedMonthly,
    })
    setPaydayGoalName('')
    setPaydayGoalMonthly('')
    setShowPaydayGoalForm(false)
  }

  const handlePayday = (event) => {
    event.preventDefault()
    const enteredSectionsTotal = roundCurrency(
      needsValue + wantsValue + savingsValue + momValue
    )
    const amount =
      paydayAmount.trim() === '' && enteredSectionsTotal > 0
        ? enteredSectionsTotal
        : roundCurrency(paydayAmount, NaN)
    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice('Enter a valid positive income amount.')
      return
    }
    const balancedForSubmit =
      Math.abs(ratiosTotal - 100) <= 0.05 ||
      Math.abs(enteredSectionsTotal - amount) <= 0.02
    if (!balancedForSubmit) {
      showNotice('Your split ratios must add up to 100%.')
      return
    }

    commitPaydayGoalDrafts(modalPayFrequency)
    setPayFrequency(modalPayFrequency)
    updateSettings({
      paydayFrequency: modalPayFrequency,
      paydayRatios: ratios,
      [getFreqBaseSettingKey(modalPayFrequency)]: amount,
      paydaySections: {
        ...(data.settings?.paydaySections || {}),
        [modalPayFrequency]: draftSections,
      },
    })

    if (modalPayFrequency === 'Monthly') {
      applyPayday(amount, selectedDate)
    } else {
      addTransaction({
        type: 'income',
        title:
          modalPayFrequency === 'Daily'
            ? 'Daily Wage Credited'
            : 'Weekly Salary Credited',
        category: modalPayFrequency === 'Daily' ? 'Daily Wage' : 'Weekly Salary',
        amount,
        date: selectedDate,
      })
    }

    if (modalPayFrequency === 'Daily' && setNeedsAsDailyBudget && needsValue >= 0) {
      setDailyBudget(selectedDate, needsValue)
    }

    if (applyGoalsOnPayday && allGoals.length > 0) {
      allGoals.forEach((goal) => {
        const contrib = getScaledGoalContribution(goal, modalPayFrequency)
        if (contrib > 0) {
          updateSavingsGoal(goal.id, {
            saved: roundCurrency(Number(goal.saved || 0) + contrib),
          })
          addTransaction({
            type: 'expense',
            title: `${modalPayFrequency} Deposit → ${goal.name}`,
            category:
              goal.id === emergencyGoal?.id
                ? 'Emergency Fund'
                : 'Gold / Savings',
            amount: contrib,
            date: selectedDate,
            goalAllocated: goal.name,
          })
        }
      })
    }

    setPaydayGoalDrafts({})
    setShowPayday(false)
    showNotice(
      `${modalPayFrequency} pay of ${money(amount, sym)} credited & split!`
    )
  }

  const handleSaveMonthlyIncome = () => {
    if (monthlyIncomeDraft === null) return
    const trimmed = monthlyIncomeDraft.trim()
    if (trimmed === '') {
      setMonthlyIncome(0)
      setMonthlyIncomeDraft(null)
      showNotice('Monthly income cleared.')
      return
    }
    const parsed = roundCurrency(trimmed, NaN)
    if (!Number.isFinite(parsed) || parsed < 0) {
      showNotice('Enter a valid non-negative monthly income.')
      return
    }
    setMonthlyIncome(parsed)
    setMonthlyIncomeDraft(null)
    showNotice(`Monthly income saved (${money(parsed, sym)})!`)
  }

  const handleSaveCategoryBudgets = () => {
    const entries = Object.entries(categoryBudgetDrafts)
    if (entries.length === 0) return
    const nextMap = {}
    for (const [cat, raw] of entries) {
      const trimmed = String(raw ?? '').trim()
      if (trimmed === '') {
        nextMap[cat] = 0
      } else {
        const parsed = roundCurrency(trimmed, NaN)
        if (!Number.isFinite(parsed) || parsed < 0) {
          showNotice(`Enter a valid non-negative limit for ${cat}.`)
          return
        }
        nextMap[cat] = parsed
      }
    }
    setCategoryBudgets(nextMap)
    if (nextMap[budgetLimitCategory] !== undefined) {
      setBudgetLimitAmount(
        nextMap[budgetLimitCategory] > 0
          ? String(nextMap[budgetLimitCategory])
          : ''
      )
    }
    setCategoryBudgetDrafts({})
    showNotice('Category budgets saved!')
  }

  const handleSaveBudgetLimitForm = (event) => {
    event.preventDefault()
    const trimmed = budgetLimitAmount.trim()
    if (trimmed === '') {
      showNotice('Enter a budget limit amount.')
      return
    }
    const parsed = roundCurrency(trimmed, NaN)
    if (!Number.isFinite(parsed) || parsed < 0) {
      showNotice('Enter a valid non-negative budget limit.')
      return
    }
    setCategoryBudgets({ [budgetLimitCategory]: parsed })
    setCategoryBudgetDrafts((prev) => {
      if (!(budgetLimitCategory in prev)) return prev
      const next = { ...prev }
      delete next[budgetLimitCategory]
      return next
    })
    setBudgetLimitAmount(parsed > 0 ? String(parsed) : '')
    showNotice(
      parsed > 0
        ? `${budgetLimitCategory} limit saved (${money(parsed, sym)}).`
        : `${budgetLimitCategory} limit cleared.`
    )
  }

  const handleSaveSingleCategoryBudget = (category) => {
    const raw = categoryBudgetDrafts[category]
    if (raw === undefined) return
    const trimmed = String(raw ?? '').trim()
    const parsed = trimmed === '' ? 0 : roundCurrency(trimmed, NaN)
    if (!Number.isFinite(parsed) || parsed < 0) {
      showNotice(`Enter a valid non-negative limit for ${category}.`)
      return
    }
    setCategoryBudgets({ [category]: parsed })
    setCategoryBudgetDrafts((prev) => {
      const next = { ...prev }
      delete next[category]
      return next
    })
    if (budgetLimitCategory === category) {
      setBudgetLimitAmount(parsed > 0 ? String(parsed) : '')
    }
    showNotice(
      parsed > 0
        ? `${category} limit saved (${money(parsed, sym)}).`
        : `${category} limit cleared.`
    )
  }

  const handleClearSingleCategoryBudget = (category) => {
    setCategoryBudgets({ [category]: 0 })
    setCategoryBudgetDrafts((prev) => {
      if (!(category in prev)) return prev
      const next = { ...prev }
      delete next[category]
      return next
    })
    if (budgetLimitCategory === category) {
      setBudgetLimitAmount('')
    }
    showNotice(`${category} budget limit cleared.`)
  }

  const downloadJsonBackup = () => {
    const blob = new Blob([createBackup()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `MoneyMaster_Backup_${today}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showNotice('JSON backup downloaded.')
  }

  const exportExcel = () => {
    const workbook = XLSX.utils.book_new()

    const transactionRows = transactions.map((item) => ({
      Date: sanitizeSpreadsheetCell(item.date),
      Type: sanitizeSpreadsheetCell(item.type),
      Title: sanitizeSpreadsheetCell(item.title),
      Category: sanitizeSpreadsheetCell(item.category),
      Amount: Number(item.amount || 0),
      GoalAllocated: sanitizeSpreadsheetCell(item.goalAllocated || ''),
    }))

    const budgetCategoriesList = Array.from(
      new Set([...CATEGORIES, ...Object.keys(categoryBudgets)])
    )
    const budgetRows = budgetCategoriesList.map((category) => ({
      Category: sanitizeSpreadsheetCell(category),
      Budget: Number(categoryBudgets[category] || 0),
      Spent: Number(categorySpending[category] || 0),
      Remaining: roundCurrency(
        Number(categoryBudgets[category] || 0) -
          Number(categorySpending[category] || 0)
      ),
    }))

    const loanRows = loans.flatMap((loan) => [
      {
        Loan: sanitizeSpreadsheetCell(loan.name),
        Type: loan.entryKind === 'emi' ? 'EMI Summary' : 'Loan Summary',
        Date: '',
        Amount: Number(loan.totalAmount || 0),
        Remaining: Number(loan.remainingBalance || 0),
        EMI: Number(loan.emiAmount || loan.monthlyEmi || 0),
      },
      ...(loan.payments || []).map((payment) => ({
        Loan: sanitizeSpreadsheetCell(loan.name),
        Type: sanitizeSpreadsheetCell(payment.type),
        Date: sanitizeSpreadsheetCell(payment.date),
        Amount: Number(payment.amount || 0),
        Remaining: '',
        EMI: '',
      })),
    ])

    const billRows = bills.map((bill) => ({
      Bill: sanitizeSpreadsheetCell(bill.title),
      Kind: bill.billType === 'recharge' ? 'Recharge' : 'Bill / EMI',
      Service: sanitizeSpreadsheetCell(bill.serviceTag || ''),
      Amount: Number(bill.amount || 0),
      EMI: Number(bill.emiAmount || 0),
      DueDate: sanitizeSpreadsheetCell(bill.dueDate),
      Status: bill.paid ? 'Paid' : 'Unpaid',
    }))

    const extraRows = [
      ...creditCards.map((c) => ({
        Group: 'Credit Card',
        Name: sanitizeSpreadsheetCell(c.name),
        Amount: Number(c.billAmount || 0),
        Remaining: Number(c.remainingBill || 0),
        RateOrApr: Number(c.apr || 0),
        DueDate: sanitizeSpreadsheetCell(c.dueDate || ''),
      })),
      ...friendDebts.map((d) => ({
        Group: 'Borrowed from Friend',
        Name: sanitizeSpreadsheetCell(d.name),
        Amount: Number(d.totalAmount || 0),
        Remaining: Number(d.remainingBalance || 0),
        RateOrApr: '',
        DueDate: sanitizeSpreadsheetCell(d.dueDate || ''),
      })),
      ...friendLoans.map((l) => ({
        Group: 'Lent to Friend',
        Name: sanitizeSpreadsheetCell(l.name),
        Amount: Number(l.totalAmount || 0),
        Remaining: Number(l.remainingBalance || 0),
        RateOrApr: '',
        DueDate: sanitizeSpreadsheetCell(l.dueDate || ''),
      })),
      ...interestLendings.map((il) => ({
        Group: 'Given on Interest',
        Name: sanitizeSpreadsheetCell(il.borrowerName),
        Amount: Number(il.principalAmount || 0),
        Remaining: Number(il.remainingPrincipal || 0),
        RateOrApr: Number(il.interestPerThousand ?? 100),
        DueDate: sanitizeSpreadsheetCell(il.date || il.startDate || il.dueDate || ''),
      })),
      ...interestReceipts.map((ir) => ({
        Group: 'Interest Received Only',
        Name: sanitizeSpreadsheetCell(ir.borrowerName),
        Amount: Number(ir.amount || 0),
        Remaining: 0,
        RateOrApr: '',
        DueDate: sanitizeSpreadsheetCell(ir.date || ''),
      })),
    ]

    const goalRows = allGoals.map((goal) => ({
      Goal: sanitizeSpreadsheetCell(goal.name),
      Target: Number(goal.target || 0),
      Saved: Number(goal.saved || 0),
      MonthlyContribution: Number(goal.monthly || 0),
    }))

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(transactionRows),
      'Daily_Transactions'
    )
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(budgetRows),
      'Monthly_Budgets'
    )
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(loanRows),
      'Loans_and_EMIs'
    )
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet([...billRows, ...goalRows]),
      'Bills_and_Goals'
    )
    if (extraRows.length > 0) {
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(extraRows),
        'Friends_Cards_Interest'
      )
    }
    if (workLogs.length > 0) {
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(
          workLogs.map((log) => ({
            Date: sanitizeSpreadsheetCell(log.date),
            Place: sanitizeSpreadsheetCell(log.place),
            Category: sanitizeSpreadsheetCell(log.category),
            NotepadDetails: sanitizeSpreadsheetCell(log.note || ''),
            Amount: Number(log.amount || 0),
          }))
        ),
        'Work_Site_Shop_Log'
      )
    }
    if ((incentiveBonuses || []).length > 0) {
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(
          incentiveBonuses.map((b) => ({
            Date: sanitizeSpreadsheetCell(b.date),
            Month: sanitizeSpreadsheetCell(b.monthKey),
            Category: sanitizeSpreadsheetCell(b.category),
            Note: sanitizeSpreadsheetCell(b.note || ''),
            Amount: Number(b.amount || 0),
            SplitLikePay: b.splitLikePay ? `Yes (${b.splitFreq})` : 'No',
          }))
        ),
        'Incentives_Bonuses'
      )
    }

    XLSX.writeFile(workbook, `MoneyMaster_Report_${today}.xlsx`)
    showNotice('Excel (.xlsx) report exported.')
  }

  const exportCsv = () => {
    const header = ['Date', 'Type', 'Title', 'Category', 'Amount']
    const escapeCsv = (val) =>
      `"${sanitizeSpreadsheetCell(val).replaceAll('"', '""')}"`
    const rows = transactions.map((t) => [
      escapeCsv(t.date),
      escapeCsv(t.type),
      escapeCsv(t.title || t.category || ''),
      escapeCsv(t.category || ''),
      Number(t.amount || 0),
    ])
    const csvContent = [
      header.join(','),
      ...rows.map((r) => r.join(',')),
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `MoneyMaster_Entries_${today}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showNotice('CSV file exported.')
  }

  const syncPaydayLocalState = (nextSettings) => {
    const freq = ['Daily', 'Weekly', 'Monthly'].includes(
      nextSettings?.paydayFrequency
    )
      ? nextSettings.paydayFrequency
      : 'Daily'
    const nextRatios = nextSettings?.paydayRatios || {
      needs: 50,
      wants: 30,
      savings: 20,
    }
    const baseAmt =
      freq === 'Daily'
        ? nextSettings?.paydayDailyAmount ?? 0
        : freq === 'Weekly'
        ? nextSettings?.paydayWeeklyAmount ?? 0
        : nextSettings?.paydayMonthlyAmount ?? 0
    const nextSections = nextSettings?.paydaySections?.[freq] || {
      needs: roundCurrency((Number(baseAmt) * (nextRatios.needs || 0)) / 100),
      wants: roundCurrency((Number(baseAmt) * (nextRatios.wants || 0)) / 100),
      savings: roundCurrency((Number(baseAmt) * (nextRatios.savings || 0)) / 100),
      mom: roundCurrency((Number(baseAmt) * (nextRatios.mom || 0)) / 100),
    }
    const normalizedRatios = {
      needs: Number(nextRatios.needs ?? 50),
      wants: Number(nextRatios.wants ?? 30),
      savings: Number(nextRatios.savings ?? 20),
      mom: Number(nextRatios.mom ?? 0),
    }
    setPayFrequency(freq)
    setModalPayFrequency(freq)
    setDraftSections({
      needs: toNonNegativeNumber(roundCurrency(nextSections.needs, 0)),
      wants: toNonNegativeNumber(roundCurrency(nextSections.wants, 0)),
      savings: toNonNegativeNumber(roundCurrency(nextSections.savings, 0)),
      mom: toNonNegativeNumber(roundCurrency(nextSections.mom || 0, 0)),
    })
    setRatios(normalizedRatios)
    syncRatioStrings(normalizedRatios)
    setPaydayAmount(Number(baseAmt) > 0 ? String(baseAmt) : '')
    syncSplitAmountsFromSections(nextSections)
  }

  const resetUiAfterRestore = (settingsOverride = null) => {
    setLastDeletedTx(null)
    setMonthlyIncomeDraft(null)
    setCategoryBudgetDrafts({})
    setBudgetLimitCategory(CATEGORIES[0])
    setBudgetLimitAmount('')
    setPaydayGoalDrafts({})
    setExtraPayments({})
    setGoalAddAmounts({})
    setShowAddLoan(false)
    setShowAddBill(false)
    setShowAddGoal(false)
    setOpenHistoryLoanId(null)
    setLoanFilter('all')
    setNewLoanKind('loan')
    setEditLoanKind('loan')
    setBillType('bill')
    setBillServiceTag('')
    setBillDueDate('')
    setNewLoanEmiCount('')
    setEditingLoan(false)
    setEditingBill(false)
    setBudgetInput('')
    setDirectExpenseInput('')
    setPoolCarryoverInput(false)
    let resolvedSettings = settingsOverride
    if (!resolvedSettings) {
      try {
        const stored = JSON.parse(
          localStorage.getItem('finance-planner-data-v1') || 'null'
        )
        resolvedSettings = stored?.settings || null
      } catch {
        resolvedSettings = null
      }
    }
    if (resolvedSettings) {
      syncPaydayLocalState(resolvedSettings)
    }
  }

  const importBackup = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      showNotice('Backup file is too large (max 5 MB).')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const success = restoreData(reader.result)
      if (success) {
        resetUiAfterRestore()
      }
      showNotice(
        success ? 'Backup restored successfully!' : 'Invalid backup file.'
      )
      setShowBackupModal(false)
    }
    reader.onerror = () => {
      showNotice('Unable to read backup file.')
    }
    reader.readAsText(file)
  }

  const handleLoadSampleData = () => {
    const d1 = getLocalDate()
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const d2 = getLocalDate(yesterday)
    const twoDaysAgo = new Date()
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
    const d3 = getLocalDate(twoDaysAgo)

    const lastWeekDate = new Date()
    lastWeekDate.setDate(lastWeekDate.getDate() - 7)
    const dPrev = getLocalDate(lastWeekDate)

    const samplePayload = {
      currency: 'INR',
      monthlyIncome: 45000,
      dailyBudgets: { [d1]: 1000, [d2]: 1000, [d3]: 1000 },
      transactions: [
        {
          id: 'sample-1',
          type: 'income',
          title: 'Monthly Salary',
          category: 'Salary',
          amount: 45000,
          date: d3,
        },
        {
          id: 'sample-prev-1',
          type: 'expense',
          title: 'Food',
          category: 'Food',
          amount: 1970,
          date: dPrev,
        },
        {
          id: 'sample-prev-2',
          type: 'expense',
          title: 'Transport',
          category: 'Transport',
          amount: 1030,
          date: dPrev,
        },
        {
          id: 'sample-2',
          type: 'expense',
          title: 'Food',
          category: 'Food',
          amount: 1360,
          date: d1,
        },
        {
          id: 'sample-3',
          type: 'expense',
          title: 'Transport',
          category: 'Transport',
          amount: 940,
          date: d1,
        },
        {
          id: 'sample-4',
          type: 'expense',
          title: 'Entertainment',
          category: 'Entertainment',
          amount: 540,
          date: d2,
        },
        {
          id: 'sample-5',
          type: 'expense',
          title: 'Education',
          category: 'Education',
          amount: 609,
          date: d3,
        },
      ],
      savingsGoals: [
        {
          id: 'emergency-fund-vault',
          name: 'Emergency Fund',
          isEmergency: true,
          target: 60000,
          saved: 18000,
          monthly: 6000,
        },
        {
          id: 'default-gold-goal',
          name: 'Gold Savings',
          target: 50000,
          saved: 9000,
          monthly: 3000,
        },
      ],
      loans: [
        {
          id: 'loan-emi-5000',
          name: 'Monthly Fixed EMI',
          principalAmount: 150000,
          totalAmount: 150000,
          emiAmount: 5000,
          monthlyEmi: 5000,
          dueDay: 5,
          remainingBalance: 140000,
          active: true,
          paidMonths: [],
          payments: [{ id: 'p1', date: d3, type: 'EMI', amount: 5000 }],
        },
        {
          id: 'default-personal-loan',
          name: 'Personal Loan',
          principalAmount: 217000,
          totalAmount: 217000,
          emiAmount: 3000,
          monthlyEmi: 3000,
          dueDay: 10,
          remainingBalance: 211000,
          active: true,
          paidMonths: [],
          payments: [{ id: 'p2', date: d3, type: 'EMI', amount: 3000 }],
        },
      ],
    }

    restoreData(samplePayload)
    resetUiAfterRestore()
    setShowBackupModal(false)
    showNotice('Sample data loaded with weekly comparison!')
  }

  const handleClearAllData = () => {
    const freshData = {
      currency: 'INR',
      transactions: [],
      dailyBudgets: {},
      tasks: [],
      monthlyIncome: 0,
      pocketPool: {
        enabled: false,
        balance: 0,
        initialBalance: 0,
        endDate: '',
        daysPlanned: 30,
        carryoverUnused: false,
        configuredAt: '',
        topUps: [],
      },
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
        profileName,
        profileAvatar,
      },
    }
    restoreData(freshData)
    resetUiAfterRestore({
      paydayFrequency: 'Daily',
      paydayRatios: { needs: 50, wants: 30, savings: 20, mom: 0 },
      paydayDailyAmount: 0,
      paydayWeeklyAmount: 0,
      paydayMonthlyAmount: 0,
      paydaySections: {
        Daily: { needs: 0, wants: 0, savings: 0, mom: 0 },
        Weekly: { needs: 0, wants: 0, savings: 0, mom: 0 },
        Monthly: { needs: 0, wants: 0, savings: 0, mom: 0 },
      },
    })
    setDirectExpenseDeductMode('log_only')
    setDirectExpenseSection('needs')
    setTxDeductMode('log_only')
    setTxSection('needs')
    setCustomizeSplit(false)
    setExpandedInsightCategory(null)
    setShowBudgetEditor(false)
    setShowPoolSetup(false)
    setShowPoolTopUp(false)
    setConfirmClearData(false)
    setShowBackupModal(false)
    setShowBonusModal(false)
    showNotice('All entries cleared. Started fresh!')
  }

  const askCoach = (preset) => {
    const question = (preset || chatInput).trim()
    if (!question) return
    const lower = question.toLowerCase()

    let answer = `Your remaining daily budget is ${money(
      leftToSpend,
      sym
    )} out of ${money(dailyBudget, sym)}. Emergency Fund balance is ${money(
      emergencySaved,
      sym
    )}.`

    if (lower.includes('daily') && lower.includes('wage')) {
      answer = `For a ${money(1000, sym)} daily wage, set ${money(500, sym)} for daily expenses, ${money(300, sym)} toward monthly EMI/bills reserve, and ${money(200, sym)} into your Emergency Fund or Gold.`
    } else if (lower.includes('weekly')) {
      answer = `This week's total spending is ${money(
        weeklyInsights.totalThisWeek,
        sym
      )}. Check the Weekly tab for category sparkline trends.`
    } else if (lower.includes('emergency')) {
      answer = `Your Emergency Fund has ${money(
        emergencySaved,
        sym
      )} saved toward your ${money(emergencyTarget, sym)} target.`
    } else if (
      lower.includes('loan') ||
      lower.includes('emi') ||
      lower.includes('balance')
    ) {
      answer = `Total active loan debt is ${money(
        loanDebt,
        sym
      )} across ${activeLoans.length} loans, with a combined monthly EMI of ${money(
        totalMonthlyEmi,
        sym
      )}.`
    } else if (lower.includes('safe')) {
      answer = `You have spent ${money(
        todaySpent,
        sym
      )} today. You can safely spend ${money(
        Math.max(0, leftToSpend),
        sym
      )} more within your ${money(dailyBudget, sym)} daily limit.`
    }

    setChatLog((prev) => [
      ...prev,
      { from: 'user', text: question },
      { from: 'ai', text: answer },
    ])
    setChatInput('')
  }

  const changeDate = (days) => {
    const date = new Date(`${selectedDate}T12:00:00`)
    if (Number.isNaN(date.getTime())) {
      selectDate(today)
      return
    }
    date.setDate(date.getDate() + days)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    selectDate(`${year}-${month}-${day}`)
  }

  const openPaydayModal = () => {
    const savedRatios = data.settings?.paydayRatios || {
      needs: 50,
      wants: 30,
      savings: 20,
    }
    const activeFreq = payFrequency || data.settings?.paydayFrequency || 'Daily'
    const currentSections = getSavedSectionsForFreq(activeFreq)
    const nextAmtStr = getPaydayBaseAmount(activeFreq)
    const baseNum = toNonNegativeNumber(roundCurrency(nextAmtStr || 0, 0))
    setModalPayFrequency(activeFreq)
    setPaydayGoalDrafts({})
    setDraftSections(currentSections)
    if (baseNum > 0) {
      const derivedRatios = {
        needs: roundCurrency((currentSections.needs / baseNum) * 100),
        wants: roundCurrency((currentSections.wants / baseNum) * 100),
        savings: roundCurrency((currentSections.savings / baseNum) * 100),
        mom: roundCurrency(((currentSections.mom || 0) / baseNum) * 100),
      }
      setRatios(derivedRatios)
      syncRatioStrings(derivedRatios)
    } else {
      const normalized = {
        needs: Number(savedRatios.needs ?? 50),
        wants: Number(savedRatios.wants ?? 30),
        savings: Number(savedRatios.savings ?? 20),
        mom: Number(savedRatios.mom ?? 0),
      }
      setRatios(normalized)
      syncRatioStrings(normalized)
    }
    setPaydayAmount(nextAmtStr)
    syncSplitAmountsFromSections(currentSections)
    setShowPayday(true)
  }

  const openBonusModal = () => {
    const savedRatios = data.settings?.paydayRatios || {
      needs: 50,
      wants: 30,
      savings: 20,
      mom: 0,
    }
    setBonusCategory('Bonus')
    setBonusAmount('')
    setBonusNote('')
    setBonusDate(selectedDate || today)
    setBonusSplitLikePay(false)
    setBonusRouteToPool(false)
    setBonusCustomizeSplit(false)
    setBonusSplitFreq(payFrequency || data.settings?.paydayFrequency || 'Daily')
    setBonusSplitRatios({
      needs: Number(savedRatios.needs ?? 50),
      wants: Number(savedRatios.wants ?? 30),
      savings: Number(savedRatios.savings ?? 20),
      mom: Number(savedRatios.mom ?? 0),
    })
    setShowBonusModal(true)
  }

  const handleBonusRatioChange = (key, rawVal) => {
    const clamped = Math.min(Math.max(roundCurrency(rawVal, 0), 0), 100)
    setBonusSplitRatios((prev) => ({ ...prev, [key]: clamped }))
  }

  const handleBalanceBonusRatios = () => {
    const needsVal = Math.min(
      Math.max(roundCurrency(bonusSplitRatios.needs, 0), 0),
      100
    )
    const momVal = Math.min(
      Math.max(roundCurrency(bonusSplitRatios.mom || 0, 0), 0),
      Math.max(0, 100 - needsVal)
    )
    const remaining = roundCurrency(Math.max(0, 100 - needsVal - momVal))
    const otherSum = roundCurrency(
      bonusSplitRatios.wants + bonusSplitRatios.savings
    )
    const wantsVal =
      otherSum > 0
        ? roundCurrency((bonusSplitRatios.wants / otherSum) * remaining)
        : roundCurrency(remaining / 2)
    const savingsVal = roundCurrency(
      Math.max(0, 100 - needsVal - wantsVal - momVal)
    )
    setBonusSplitRatios({
      needs: needsVal,
      wants: wantsVal,
      savings: savingsVal,
      mom: momVal,
    })
  }

  const handleSubmitBonus = (event) => {
    event.preventDefault()
    const amt = roundCurrency(bonusAmount, NaN)
    if (!Number.isFinite(amt) || amt <= 0) {
      showNotice('Enter a valid positive bonus or incentive amount.')
      return
    }
    if (bonusSplitLikePay) {
      const ratioSum = roundCurrency(
        bonusSplitRatios.needs +
          bonusSplitRatios.wants +
          bonusSplitRatios.savings +
          (bonusSplitRatios.mom || 0)
      )
      if (Math.abs(ratioSum - 100) > 0.05) {
        showNotice('Split percentages must add up to 100%.')
        return
      }
    }
    const targetMonth = getMonth(bonusDate || today)
    const created = addIncentiveBonus({
      category: bonusCategory,
      amount: amt,
      note: bonusNote,
      date: bonusDate || today,
      splitLikePay: bonusSplitLikePay,
      routeToPool: bonusRouteToPool,
      splitFreq: bonusSplitFreq,
      splitRatios: bonusSplitRatios,
    })
    if (!created) return
    setShowBonusModal(false)
    showNotice(
      bonusSplitLikePay
        ? `Added ${money(amt, sym)} ${bonusCategory} to ${monthLabel(
            targetMonth
          )} & split across ${bonusSplitFreq} buckets!`
        : bonusRouteToPool
        ? `Added ${money(amt, sym)} ${bonusCategory} to ${monthLabel(
            targetMonth
          )} & Account Pool!`
        : `Added ${money(amt, sym)} ${bonusCategory} to ${monthLabel(
            targetMonth
          )} income!`
    )
  }

  const handleNavigateFromGuide = (action) => {
    switch (action) {
      case 'daily':
        setTopTab('Daily')
        break
      case 'worklog':
        setTopTab('Daily')
        setDailyTab('Work Log')
        break
      case 'weekly':
        setTopTab('Weekly')
        break
      case 'budgets':
        setTopTab('Monthly')
        setMonthlyTab('Budgets')
        break
      case 'loans':
        setTopTab('Monthly')
        setMonthlyTab('Loans')
        break
      case 'cards':
        setTopTab('Monthly')
        setMonthlyTab('Cards & Bills')
        break
      case 'friends':
        setTopTab('Monthly')
        setMonthlyTab('Friends')
        break
      case 'closefirst':
        setTopTab('Monthly')
        setMonthlyTab('Close First')
        break
      case 'calendar':
        setTopTab('Calendar')
        break
      case 'goals':
        setTopTab('Monthly')
        setMonthlyTab('Goals')
        break
      case 'networth':
        setTopTab('Monthly')
        setMonthlyTab('Net Worth')
        break
      case 'history':
        setTopTab('History')
        break
      case 'payday':
        openPaydayModal()
        break
      case 'coach':
        setShowCoach(true)
        break
      case 'backup':
        setShowBackupModal(true)
        break
      default:
        setTopTab('Daily')
    }
  }

  const spentParts = splitMoneyParts(todaySpent, sym)

  const scrollToDailyTab = (targetTab, focusTarget) => {
    setDailyTab(targetTab)
    setTimeout(() => {
      dailySectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
      if (focusTarget === 'amount') txAmountInputRef.current?.focus()
      if (focusTarget === 'task') taskInputRef.current?.focus()
    }, 80)
  }

  const renderAddLoanForm = () => {
    const isEmiMode = newLoanKind === 'emi'
    const previewEmiAmt = roundCurrency(newLoanEmi, 0)
    const previewCount = Math.max(0, Math.trunc(Number(newLoanEmiCount || 0)))
    const autoTotalPreview =
      previewEmiAmt > 0 && previewCount > 0
        ? roundCurrency(previewEmiAmt * previewCount)
        : 0

    return (
      <form
        onSubmit={handleCreateLoan}
        className="bg-white border border-gray-200 rounded-2xl p-3.5 space-y-2.5"
      >
        <div className="bg-[#f3f5f4] p-1 rounded-xl grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setNewLoanKind('loan')}
            className={`py-1.5 rounded-lg text-xs font-semibold transition ${
              !isEmiMode
                ? 'bg-[#133326] text-[#a3e635]'
                : 'text-gray-600'
            }`}
          >
            Loan
          </button>
          <button
            type="button"
            onClick={() => setNewLoanKind('emi')}
            className={`py-1.5 rounded-lg text-xs font-semibold transition ${
              isEmiMode
                ? 'bg-[#133326] text-[#a3e635]'
                : 'text-gray-600'
            }`}
          >
            EMI
          </button>
        </div>

        <input
          value={newLoanName}
          onChange={(e) => setNewLoanName(e.target.value)}
          placeholder={
            isEmiMode
              ? 'EMI name (e.g., Phone EMI, Laptop EMI)'
              : 'Loan name (e.g., Education Loan, Personal Loan)'
          }
          className="w-full bg-[#f3f5f4] rounded-xl p-2.5 text-xs outline-none"
        />

        {isEmiMode ? (
          <div className="bg-[#f8faf9] border border-gray-100 rounded-xl p-2.5 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="min-w-0">
                <label className="text-[10px] text-gray-500 block mb-1">
                  EMI Amount ({sym})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="any"
                  value={newLoanEmi}
                  onChange={(e) => setNewLoanEmi(e.target.value)}
                  placeholder="e.g., 2500"
                  className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                />
              </div>
              <div className="min-w-0">
                <label className="text-[10px] text-gray-500 block mb-1">
                  Number of EMIs to Pay
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={newLoanEmiCount}
                  onChange={(e) => setNewLoanEmiCount(e.target.value)}
                  placeholder="e.g., 6"
                  className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                />
              </div>
              <div className="min-w-0">
                <label className="text-[10px] text-gray-500 block mb-1">
                  EMI Date
                </label>
                <input
                  type="date"
                  value={newLoanDueDate}
                  onChange={(e) => setNewLoanDueDate(e.target.value)}
                  className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                />
              </div>
            </div>
            {autoTotalPreview > 0 && (
              <p className="text-[10px] font-medium text-emerald-700">
                {previewCount} EMIs × {money(previewEmiAmt, sym)} ={' '}
                {money(autoTotalPreview, sym)} total
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={newLoanTotal}
                onChange={(e) => setNewLoanTotal(e.target.value)}
                placeholder="Total / Principal amount"
                className="w-full bg-[#f3f5f4] rounded-xl p-2.5 text-xs outline-none"
              />
              <input
                type="number"
                inputMode="decimal"
                step="any"
                value={newLoanRemaining}
                onChange={(e) => setNewLoanRemaining(e.target.value)}
                placeholder="Remaining (opt)"
                className="w-full bg-[#f3f5f4] rounded-xl p-2.5 text-xs outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={newLoanEmi}
                onChange={(e) => setNewLoanEmi(e.target.value)}
                placeholder="Monthly installment (opt)"
                className="w-full bg-[#f3f5f4] rounded-xl p-2.5 text-xs outline-none"
              />
              <input
                type="date"
                value={newLoanDueDate}
                onChange={(e) => setNewLoanDueDate(e.target.value)}
                className="w-full bg-[#f3f5f4] rounded-xl p-2.5 text-xs outline-none"
              />
            </div>
          </>
        )}

        <p className="text-[10px] text-gray-500 px-1">
          Due monthly on day {extractDueDay(newLoanDueDate, 5)}
        </p>
        <button className="w-full bg-[#a3e635] text-[#133326] rounded-xl py-2.5 text-xs font-semibold">
          {isEmiMode ? 'Save EMI' : 'Save Loan'}
        </button>
      </form>
    )
  }

  const renderLoanCard = (loan) => {
    const total = roundCurrency(
      Number(loan.totalAmount || loan.principalAmount || 0)
    )
    const remaining = roundCurrency(Number(loan.remainingBalance || 0))
    const emiVal = roundCurrency(Number(loan.emiAmount || loan.monthlyEmi || 0))
    const payments = loan.payments || []
    const paidFromLogs = roundCurrency(
      payments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
    )
    const paidSoFar =
      paidFromLogs > 0
        ? paidFromLogs
        : total > remaining
        ? roundCurrency(total - remaining)
        : 0
    const paidPct =
      total > 0
        ? Math.min(100, Math.max(0, Math.round(((total - remaining) / total) * 100)))
        : 0
    const isHistoryOpen = openHistoryLoanId === loan.id
    const effectiveDueDate = getLoanDisplayDueDate(loan, todayMonthKey)
    const isPaidThisMonth = (loan.paidMonths || []).includes(todayMonthKey)
    const loanDaysUntil =
      !isPaidThisMonth && remaining > 0
        ? getDaysUntilDate(effectiveDueDate, today)
        : null
    const loanDueInfo = getDueStatusInfo(loanDaysUntil)

    return (
      <section
        key={loan.id}
        className="bg-white border border-gray-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-indigo-100 flex items-center justify-center text-base shrink-0">
              🏦
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-medium text-sm text-[#1f2937] truncate">
                  {loan.name}
                </h3>
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                    loan.entryKind === 'emi'
                      ? 'bg-purple-100 text-purple-700'
                      : 'bg-[#f3f5f4] text-gray-600'
                  }`}
                >
                  {loan.entryKind === 'emi' ? 'EMI' : 'Loan'}
                </span>
                {remaining < 0 && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                    Overpaid {money(Math.abs(remaining), sym)}
                  </span>
                )}
                {remaining === 0 && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    Paid Off
                  </span>
                )}
                {loanDueInfo && (
                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${loanDueInfo.badgeClass}`}
                  >
                    {loanDueInfo.label}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500">
                {emiVal > 0 ? `EMI: ${money(emiVal, sym)}/mo` : 'Flexible Loan'}
                {(loan.entryKind === 'emi' || loan.emiCount > 0) &&
                  (loan.remainingEmis !== undefined || emiVal > 0) &&
                  ` · ${
                    loan.remainingEmis !== undefined
                      ? loan.remainingEmis
                      : remaining <= 0
                        ? 0
                        : emiVal > 0
                          ? Math.ceil(remaining / emiVal)
                          : 0
                  }${loan.emiCount > 0 ? `/${loan.emiCount}` : ''} EMIs left`}
                {' · '}
                {loan.entryKind === 'emi' ? 'EMI Date: ' : 'Due: '}
                {effectiveDueDate || `Day ${loan.dueDay || 5}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                setOpenHistoryLoanId(isHistoryOpen ? null : loan.id)
              }
              className="px-2 py-1.5 rounded-lg bg-[#f3f5f4] text-[10px] font-medium text-[#1f2937] flex items-center gap-1"
            >
              <History size={12} /> {payments.length}
            </button>
            <button
              type="button"
              onClick={() => handleStartEditLoan(loan)}
              aria-label={`Edit ${loan.name}`}
              className="p-1.5 rounded-lg bg-[#f3f5f4] text-[#1f2937]"
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              onClick={() => {
                if (editingLoan === loan.id) setEditingLoan(false)
                if (openHistoryLoanId === loan.id) setOpenHistoryLoanId(null)
                deleteLoanEmi(loan.id)
              }}
              aria-label={`Delete ${loan.name}`}
              className="p-1.5 rounded-lg bg-[#f3f5f4] text-red-600"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <p
              className={`text-xl font-semibold ${
                remaining < 0 ? 'text-emerald-700' : 'text-[#1f2937]'
              }`}
            >
              {money(remaining, sym)}
            </p>
            <span className="text-[11px] text-gray-500">
              Paid {money(paidSoFar, sym)} of {money(total, sym)} ({paidPct}%)
            </span>
          </div>
          <div className="h-1.5 bg-[#f3f5f4] rounded-full overflow-hidden mt-1.5">
            <div
              className="h-full bg-[#a3e635] rounded-full transition-all"
              style={{ width: `${paidPct}%` }}
            />
          </div>
        </div>

        {editingLoan === loan.id && (
          <form
            onSubmit={handleSaveLoan}
            className="bg-[#f3f5f4] rounded-xl p-2.5 space-y-2"
          >
            <div className="bg-white p-0.5 rounded-lg grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setEditLoanKind('loan')}
                className={`py-1 rounded text-[11px] font-semibold transition ${
                  editLoanKind === 'loan'
                    ? 'bg-[#133326] text-[#a3e635]'
                    : 'text-gray-600'
                }`}
              >
                Loan
              </button>
              <button
                type="button"
                onClick={() => setEditLoanKind('emi')}
                className={`py-1 rounded text-[11px] font-semibold transition ${
                  editLoanKind === 'emi'
                    ? 'bg-[#133326] text-[#a3e635]'
                    : 'text-gray-600'
                }`}
              >
                EMI
              </button>
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block mb-1">
                {editLoanKind === 'emi' ? 'EMI Name' : 'Loan Name'}
              </label>
              <input
                value={loanName}
                onChange={(e) => setLoanName(e.target.value)}
                placeholder={editLoanKind === 'emi' ? 'EMI name' : 'Loan name'}
                className="w-full bg-white rounded-lg p-2 text-xs outline-none"
              />
            </div>
            {editLoanKind === 'emi' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="min-w-0">
                    <label className="text-[10px] text-gray-500 block mb-1">
                      EMI Amount
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="any"
                      value={loanEmi}
                      onChange={(e) => setLoanEmi(e.target.value)}
                      placeholder="EMI"
                      className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="text-[10px] text-gray-500 block mb-1">
                      EMIs to Pay
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={loanEmiCount}
                      onChange={(e) => setLoanEmiCount(e.target.value)}
                      placeholder="Count"
                      className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="text-[10px] text-gray-500 block mb-1">
                      EMI Date
                    </label>
                    <input
                      type="date"
                      value={loanDueDate}
                      onChange={(e) => setLoanDueDate(e.target.value)}
                      className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-gray-500 block mb-1">
                    Remaining Balance
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={loanRemaining}
                    onChange={(e) => setLoanRemaining(e.target.value)}
                    placeholder="Remaining"
                    className="w-full bg-white rounded-lg p-2 text-xs outline-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-gray-500 block mb-1">
                      Total / Principal
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="any"
                      value={loanTotal}
                      onChange={(e) => setLoanTotal(e.target.value)}
                      placeholder="Total amount"
                      className="w-full bg-white rounded-lg p-2 text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block mb-1">
                      Remaining Balance
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={loanRemaining}
                      onChange={(e) => setLoanRemaining(e.target.value)}
                      placeholder="Remaining"
                      className="w-full bg-white rounded-lg p-2 text-xs outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-gray-500 block mb-1">
                      Monthly EMI (opt)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={loanEmi}
                      onChange={(e) => setLoanEmi(e.target.value)}
                      placeholder="Optional"
                      className="w-full bg-white rounded-lg p-2 text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block mb-1">
                      Due Date (Day {extractDueDay(loanDueDate, 5)})
                    </label>
                    <input
                      type="date"
                      value={loanDueDate}
                      onChange={(e) => setLoanDueDate(e.target.value)}
                      className="w-full bg-white rounded-lg p-2 text-xs outline-none"
                    />
                  </div>
                </div>
              </>
            )}
            <div className="flex gap-2">
              <button className="flex-1 bg-[#133326] text-[#a3e635] rounded-lg py-1.5 text-xs font-medium">
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingLoan(false)}
                className="flex-1 bg-white rounded-lg py-1.5 text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {(emiVal > 0 || remaining > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {emiVal > 0 && (
              <button
                type="button"
                onClick={() => handlePayLoanEmi(loan)}
                className="bg-[#a3e635] hover:bg-[#95d62b] text-[#133326] px-3 py-1.5 rounded-lg text-[11px] font-semibold transition"
              >
                Pay EMI ({money(emiVal, sym)})
              </button>
            )}
            {remaining > 0 && (
              <button
                type="button"
                onClick={() => handlePayOffLoan(loan)}
                className="bg-[#f3f5f4] hover:bg-gray-200 text-[#1f2937] px-3 py-1.5 rounded-lg text-[11px] font-medium transition"
              >
                Pay Off ({money(remaining, sym)})
              </button>
            )}
          </div>
        )}

        <form
          onSubmit={(e) => handleExtraPayment(e, loan)}
          className="flex flex-wrap gap-1.5 pt-0.5"
        >
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="any"
            value={extraPayments[loan.id] || ''}
            onChange={(e) =>
              setExtraPayments((prev) => ({
                ...prev,
                [loan.id]: e.target.value,
              }))
            }
            placeholder={`Custom / extra payment (${sym})`}
            className="flex-1 min-w-[140px] bg-[#f3f5f4] rounded-xl px-3 py-2 text-xs outline-none"
          />
          <button className="bg-[#133326] text-[#a3e635] px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0">
            + Pay
          </button>
        </form>

        {isHistoryOpen && (
          <div className="pt-2 border-t border-gray-100 space-y-1.5">
            {payments.length === 0 ? (
              <p className="text-[11px] text-gray-400">
                No payments recorded yet.
              </p>
            ) : (
              [...payments].reverse().map((payment) => (
                <div
                  key={payment.id}
                  className="flex justify-between text-[11px] py-1"
                >
                  <span className="text-gray-600">
                    {payment.type} · {payment.date}
                  </span>
                  <span className="font-medium text-lime-700">
                    {money(payment.amount, sym)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    )
  }

  return (
    <div className="mm-outer min-h-screen bg-[#f4f6f5] text-[#1f2937] flex justify-center font-normal md:p-4 transition-colors duration-200">
      <div className="mm-shell w-full max-w-[460px] md:max-w-6xl min-h-screen md:min-h-[88vh] bg-white relative pb-28 md:pb-8 border-x md:border border-gray-200 shadow-xl md:rounded-3xl overflow-x-hidden md:overflow-hidden md:grid md:grid-cols-12 transition-colors duration-200">
        {toastMsg && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#133326] text-white px-4 py-2.5 rounded-full text-xs font-medium shadow-lg flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#a3e635]" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* LEFT COLUMN ON LAPTOP (md:col-span-4) / TOP BAR ON MOBILE */}
        <aside className="md:col-span-4 min-w-0 md:bg-[#f8faf9] md:border-r md:border-gray-200 md:p-4 md:space-y-4">
          <div className="bg-[#133326] text-white px-3.5 py-3 md:rounded-2xl flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
            <button
              type="button"
              onClick={openProfileModal}
              className="flex items-center gap-2.5 text-left group min-w-0 flex-1"
            >
              {profileAvatar ? (
                <img
                  src={profileAvatar}
                  alt={profileName}
                  className="w-9 h-9 rounded-full object-cover border-2 border-[#a3e635] shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#a3e635] text-[#133326] flex items-center justify-center font-semibold text-sm shrink-0">
                  {profileName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-emerald-200/80 whitespace-nowrap">
                  MONEY MASTER
                </p>
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium text-white group-hover:text-[#a3e635] transition leading-tight break-words">
                    {profileName}
                  </p>
                  <Pencil size={11} className="text-[#a3e635] shrink-0" />
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Theme Mode Toggle */}
              <button
                type="button"
                onClick={() =>
                  setThemeMode((prev) => (prev === 'dark' ? 'white' : 'dark'))
                }
                title={`Theme: ${themeMode === 'dark' ? 'Dark' : 'Light'} mode`}
                aria-label="Toggle light and dark theme"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center transition"
              >
                {themeMode === 'dark' ? (
                  <Moon size={15} className="text-[#a3e635]" />
                ) : (
                  <Sun size={15} className="text-[#a3e635]" />
                )}
              </button>

              <div className="relative" ref={currencyMenuRef}>
                <button
                  onClick={() => setCurrencyMenu(!currencyMenu)}
                  className="flex items-center gap-1 bg-white/10 hover:bg-white/15 px-2.5 py-1.5 rounded-full text-xs text-white transition"
                >
                  <CountryFlag
                    iso={curr.iso}
                    className="w-5 h-3.5 rounded-[2px] object-cover"
                  />
                  <span className="font-medium">{curr.code}</span>
                  <ChevronDown size={13} className="text-emerald-200" />
                </button>

                {currencyMenu && (
                  <div className="absolute right-0 top-11 z-50 bg-white text-[#1f2937] border border-gray-200 rounded-2xl w-60 p-1.5 shadow-2xl">
                    {CURRENCIES.map((item) => {
                      const active = currency === item.code
                      return (
                        <button
                          key={item.code}
                          onClick={() => {
                            setCurrency(item.code)
                            setCurrencyMenu(false)
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl text-xs flex items-center justify-between transition ${
                            active
                              ? 'bg-[#a3e635]/30 font-medium text-[#133326]'
                              : 'hover:bg-gray-50 text-gray-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <CountryFlag
                              iso={item.iso}
                              className="w-6 h-4 rounded-[3px] object-cover shadow-2xs"
                            />
                            <span className="font-semibold text-[#1f2937] w-9">
                              {item.code}
                            </span>
                            <span className="text-gray-500">{item.name}</span>
                          </div>
                          {active && (
                            <span className="text-lime-700 font-semibold">✓</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowBackupModal(true)}
                title="Backup & data"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-[#a3e635]"
              >
                <Database size={15} />
              </button>
            </div>
          </div>

          <div className="hidden md:block space-y-3">
            <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-2 shadow-2xs">
              <p className="text-[11px] uppercase tracking-wider text-gray-400 font-medium">
                Quick Snapshot
              </p>
              <div className="flex justify-between items-center text-xs py-1 border-b border-gray-100">
                <span className="text-gray-500">Left Today</span>
                <span
                  className={`font-semibold ${
                    leftToSpend < 0 ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {money(leftToSpend, sym)}
                </span>
              </div>
              {pocketPoolStats.enabled && (
                <div className="flex justify-between items-center text-xs py-1 border-b border-gray-100">
                  <span className="text-gray-500">Account Pool</span>
                  <span
                    className={`font-semibold ${
                      pocketPoolStats.isOverdrawn
                        ? 'text-red-600'
                        : pocketPoolStats.isZero
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {money(pocketPoolStats.balance, sym)} ({pocketPoolStats.daysLeft}d)
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center text-xs py-1 border-b border-gray-100">
                <span className="text-gray-500">Emergency Fund</span>
                <span className="font-semibold text-emerald-700">
                  {money(emergencySaved, sym)}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs py-1">
                <span className="text-gray-500">Active Loan Debt</span>
                <span className="font-semibold text-[#1f2937]">
                  {money(loanDebt, sym)}
                </span>
              </div>
            </div>

            <button
              onClick={openPaydayModal}
              className="w-full bg-[#a3e635] hover:bg-[#95d62b] text-[#133326] rounded-2xl px-4 py-3.5 shadow-xs flex items-center justify-between transition"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#133326] text-[#a3e635] flex items-center justify-center">
                  <Banknote size={16} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold">Payday planner</p>
                  <p className="text-[10px] text-[#133326]/75">
                    Daily wage · Weekly · Monthly split
                  </p>
                </div>
              </div>
              <ArrowUpRight size={17} />
            </button>

            <button
              type="button"
              onClick={openBonusModal}
              className="w-full bg-white hover:bg-[#f3f5f4] text-[#1f2937] border border-gray-200 rounded-2xl px-4 py-3 shadow-xs flex items-center justify-between transition"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Sparkles size={15} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold">Add incentive or bonus</p>
                  <p className="text-[10px] text-gray-500">
                    Extra money on top of your pay
                  </p>
                </div>
              </div>
              <Plus size={15} className="text-lime-700" />
            </button>
          </div>
        </aside>

        {/* RIGHT COLUMN ON LAPTOP (md:col-span-8) / MAIN CONTENT ON MOBILE */}
        <div className="md:col-span-8 min-w-0 md:p-2">
          {overLimitBudgets.length > 0 && (
            <div className="px-4 mt-3 md:mt-2">
              <div
                role="alert"
                aria-label="Budget Limit Exceeded Warning"
                className={`rounded-2xl border p-3.5 space-y-2.5 shadow-xs ${
                  isDarkTheme
                    ? 'bg-[#35181c] border-red-400/50 text-white'
                    : 'bg-red-50 border-red-200 text-[#1f2937]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
                      <AlertTriangle size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">
                        Budget Limit Warning ({overLimitBudgets.length})
                      </p>
                      <p
                        className={`text-[10px] ${
                          isDarkTheme ? 'text-red-200' : 'text-red-700'
                        }`}
                      >
                        Over limit by {money(-totalOverLimitAmount, sym)} this month
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTopTab('Monthly')
                      setMonthlyTab('Budgets')
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white text-[10px] font-semibold px-2.5 py-1.5 rounded-lg transition shrink-0"
                  >
                    View Budgets
                  </button>
                </div>

                <div className="space-y-1.5">
                  {overLimitBudgets.map((item) => (
                    <div
                      key={item.category}
                      className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${
                        isDarkTheme
                          ? 'bg-[#221013] border border-red-400/20'
                          : 'bg-white border border-red-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate flex items-center gap-1.5">
                          <span>{item.meta.emoji}</span>
                          <span className="truncate">{item.category}</span>
                        </p>
                        <p
                          className={`text-[10px] mt-0.5 ${
                            isDarkTheme ? 'text-red-200/80' : 'text-gray-600'
                          }`}
                        >
                          Spent {money(item.spent, sym)} / Limit{' '}
                          {money(item.limit, sym)} ({item.percentUsed}%)
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-bold text-red-600 block">
                          {money(item.remaining, sym)}
                        </span>
                        <span
                          className={`text-[9px] font-medium block ${
                            isDarkTheme ? 'text-red-300' : 'text-red-600'
                          }`}
                        >
                          Over limit
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {dueAlerts.length > 0 && (
            <div className="px-4 mt-3 md:mt-2">
              <div
                role="region"
                aria-label="Upcoming and Due Bills Alert"
                className={`rounded-2xl border p-3.5 space-y-2.5 shadow-xs ${
                  isDarkTheme
                    ? 'bg-[#1a2e22] border-[#a3e635]/40 text-white'
                    : 'bg-amber-50 border-amber-200 text-[#1f2937]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-xl bg-[#a3e635] text-[#133326] flex items-center justify-center shrink-0">
                      <Bell size={14} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold">
                        EMI &amp; Bill Due Alert ({dueAlerts.length})
                      </p>
                      <p
                        className={`text-[10px] ${
                          isDarkTheme ? 'text-emerald-200/75' : 'text-amber-800'
                        }`}
                      >
                        Payment due soon or overdue
                      </p>
                    </div>
                  </div>
                  {dueAlerts.length > 1 && (
                    <button
                      type="button"
                      onClick={dismissAllDueAlerts}
                      className={`text-[10px] font-medium px-2.5 py-1 rounded-full ${
                        isDarkTheme
                          ? 'bg-white/10 text-emerald-100 hover:bg-white/15'
                          : 'bg-white text-amber-800 border border-amber-200'
                      }`}
                    >
                      Dismiss all
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  {dueAlerts.map((alert) => (
                    <div
                      key={alert.alertKey}
                      className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${
                        isDarkTheme
                          ? 'bg-[#111f18] border border-white/10'
                          : 'bg-white border border-amber-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-semibold truncate">
                            {alert.title}
                          </p>
                          {alert.status && (
                            <span
                              className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${alert.status.badgeClass}`}
                            >
                              {alert.status.label}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[11px] flex items-center gap-1 mt-0.5 ${
                            isDarkTheme ? 'text-emerald-200/80' : 'text-gray-600'
                          }`}
                        >
                          <span className="font-semibold">
                            {money(alert.amount, sym)}
                          </span>
                          <span>·</span>
                          <Calendar size={11} className="inline shrink-0" />
                          <span>Due {alert.dueDate}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {alert.billId ? (
                          <button
                            type="button"
                            onClick={() => {
                              toggleBillPaid(alert.billId)
                              showNotice(`${alert.title} marked paid!`)
                            }}
                            className="bg-[#a3e635] hover:bg-[#95d62b] text-[#133326] text-[10px] font-semibold px-2.5 py-1.5 rounded-lg transition"
                          >
                            Mark Paid
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setTopTab('Monthly')
                              setMonthlyTab(
                                alert.kind === 'card'
                                  ? 'Cards & Bills'
                                  : alert.kind === 'friend-debt'
                                  ? 'Friends'
                                  : 'Loans'
                              )
                            }}
                            className="bg-[#a3e635] hover:bg-[#95d62b] text-[#133326] text-[10px] font-semibold px-2.5 py-1.5 rounded-lg transition"
                          >
                            View
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => dismissDueAlert(alert.alertKey)}
                          aria-label={`Dismiss ${alert.title} alert`}
                          className={`p-1.5 rounded-lg transition ${
                            isDarkTheme
                              ? 'text-emerald-200/70 hover:bg-white/10 hover:text-white'
                              : 'text-gray-400 hover:bg-gray-100 hover:text-gray-700'
                          }`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="px-4 mt-3 md:mt-2">
            <div className="bg-[#f3f5f4] p-1 rounded-2xl sm:rounded-full grid grid-cols-3 sm:grid-cols-6 gap-1 sm:gap-0 border border-gray-200/80">
              {['Daily', 'Weekly', 'Monthly', 'Calendar', 'History', 'Guide'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setTopTab(tab)}
                  className={`py-2 px-1.5 rounded-xl sm:rounded-full text-[11px] sm:text-xs font-medium transition truncate ${
                    topTab === tab
                      ? 'bg-[#133326] text-white shadow-xs'
                      : 'text-gray-500'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* DAILY TAB */}
          {topTab === 'Daily' && (
            <main className="px-4 mt-4 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#a3e635] flex items-center justify-center text-[#133326] shrink-0">
                  {new Date().getHours() < 17 ? (
                    <Sun size={20} />
                  ) : (
                    <Moon size={20} />
                  )}
                </div>
                <div>
                  <p className="text-xs text-gray-500">
                    {new Date().getHours() < 12
                      ? 'Good morning'
                      : new Date().getHours() < 17
                      ? 'Good afternoon'
                      : 'Good evening'}
                    , {profileName}
                  </p>
                  <h1 className="text-lg font-semibold text-[#1f2937] tracking-tight">
                    Your money, your plan.
                  </h1>
                </div>
              </div>

              <div className="flex justify-between items-center bg-[#f3f5f4] border border-gray-200/70 rounded-2xl p-2">
                <button
                  onClick={() => changeDate(-1)}
                  className="w-9 h-9 rounded-xl bg-white text-[#1f2937] flex items-center justify-center shadow-xs"
                >
                  <ChevronLeft size={17} />
                </button>
                <div className="text-center">
                  <p className="text-xs font-medium text-[#1f2937]">
                    {formatDate(selectedDate)}
                  </p>
                  <button
                    onClick={() => selectDate(today)}
                    className="text-[11px] font-medium text-lime-700"
                  >
                    {selectedDate === today ? 'Today' : 'Tap for today'}
                  </button>
                </div>
                <button
                  onClick={() => changeDate(1)}
                  disabled={selectedDate >= today}
                  className="w-9 h-9 rounded-xl bg-white text-[#1f2937] flex items-center justify-center shadow-xs disabled:opacity-30"
                >
                  <ChevronRight size={17} />
                </button>
              </div>

              <section className="spent-today-card bg-[#a3e635] text-[#133326] rounded-3xl p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium flex items-center gap-1.5 text-[#133326]">
                    <Wallet size={15} /> Spent today
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setBudgetInput(
                        savedDailyBudget !== undefined
                          ? String(savedDailyBudget)
                          : ''
                      )
                      setShowBudgetEditor(!showBudgetEditor)
                    }}
                    className="bg-[#133326] text-[#a3e635] hover:bg-[#0f291e] rounded-full p-1 pl-3 flex items-center gap-2 text-xs font-medium transition"
                    title="Set or edit daily budget"
                  >
                    <span className="text-[#a3e635]/85">Budget</span>
                    <span className="bg-white/15 text-white font-semibold px-2.5 py-0.5 rounded-full">
                      {savedDailyBudget !== undefined
                        ? money(dailyBudget, sym)
                        : 'Set'}
                    </span>
                  </button>
                </div>

                <h2 className="mt-3 tracking-tight flex items-baseline">
                  <span
                    className={`text-4xl font-semibold ${
                      savedDailyBudget !== undefined && leftToSpend < 0
                        ? 'text-black'
                        : 'text-[#133326]'
                    }`}
                  >
                    {spentParts.intPart}
                  </span>
                  <span className="text-xl font-medium text-[#133326]/65">
                    {spentParts.decPart}
                  </span>
                </h2>

                {savedDailyBudget === undefined ? (
                  <p className="text-xs text-[#133326]/80 mt-1.5">
                    Set a daily budget and I&apos;ll show what&apos;s left.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    <div className="flex items-center gap-2 text-xs flex-wrap">
                      {leftToSpend >= 0 && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-medium ${
                            leftToSpend > 0
                              ? 'bg-[#133326] text-white'
                              : 'bg-[#133326]/85 text-[#a3e635]'
                          }`}
                        >
                          {leftToSpend > 0
                            ? '✓ On track'
                            : `✓ ${money(0, sym)} left`}
                        </span>
                      )}
                      <span className="text-[#133326]/85 font-medium">
                        {leftToSpend > 0
                          ? `${money(leftToSpend, sym)} left of ${money(
                              dailyBudget,
                              sym
                            )}`
                          : leftToSpend === 0
                          ? `Budget reached (${money(dailyBudget, sym)})`
                          : `${money(leftToSpend, sym)} · Over by ${money(
                              Math.abs(leftToSpend),
                              sym
                            )}`}
                      </span>
                    </div>

                    <div className="w-full h-2 bg-[#133326]/15 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          leftToSpend < 0 ? 'bg-red-600' : 'bg-[#133326]'
                        }`}
                        style={{
                          width: `${
                            dailyBudget > 0
                              ? Math.min(100, (todaySpent / dailyBudget) * 100)
                              : todaySpent > 0
                              ? 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {showBudgetEditor && (
                  <div className="mt-4 pt-3 border-t border-[#133326]/15 space-y-1.5">
                    <label className="text-[11px] font-medium text-[#133326]">
                      Set daily spending budget ({sym})
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={budgetInput}
                        onChange={(e) => setBudgetInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            if (handleSaveDailyBudget()) {
                              setShowBudgetEditor(false)
                            }
                          }
                        }}
                        placeholder={
                          dailyBudget > 0 ? String(dailyBudget) : 'Enter amount'
                        }
                        className="spent-budget-input flex-1 min-w-0 bg-white/95 border border-[#133326]/20 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#133326] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (handleSaveDailyBudget()) {
                            setShowBudgetEditor(false)
                          }
                        }}
                        className="bg-[#133326] text-[#a3e635] font-medium text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Save size={14} /> Save
                      </button>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleAddDirectDailyExpense}
                  className="mt-3.5 pt-3 border-t border-[#133326]/15 space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor="direct-daily-expense-input"
                      className="font-medium text-[#133326]"
                    >
                      Direct daily expense ({sym})
                    </label>
                    <span className="font-semibold text-[#133326]">
                      Accumulated: {money(directDailyExpense, sym)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDirectExpenseDeductMode('deduct')}
                      className={`py-1.5 px-2 rounded-xl text-[10px] font-semibold transition border ${
                        directExpenseDeductMode === 'deduct'
                          ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                          : 'spent-pill-light border-[#133326]/20'
                      }`}
                    >
                      Deduct from pool / bucket
                    </button>
                    <button
                      type="button"
                      onClick={() => setDirectExpenseDeductMode('log_only')}
                      className={`py-1.5 px-2 rounded-xl text-[10px] font-semibold transition border ${
                        directExpenseDeductMode === 'log_only'
                          ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                          : 'spent-pill-light border-[#133326]/20'
                      }`}
                    >
                      Just log expense
                    </button>
                  </div>
                  {directExpenseDeductMode === 'deduct' ? (
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[10px] font-medium text-[#133326]/80">
                        Deduct from{pocketPoolStats.enabled ? ' (Bucket + Pool)' : ''}:
                      </span>
                      <div className="flex items-center gap-1 flex-wrap">
                        {SPLIT_SECTIONS.map((sec) => {
                          const isSelected = directExpenseSection === sec.key
                          return (
                            <button
                              key={sec.key}
                              type="button"
                              onClick={() => setDirectExpenseSection(sec.key)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition ${
                                isSelected
                                  ? 'bg-[#133326] text-[#a3e635]'
                                  : 'spent-pill-light border border-[#133326]/20'
                              }`}
                            >
                              {sec.label} ({money(sectionRemaining[sec.key] || 0, sym)})
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] font-medium text-[#133326]/80">
                      Adds to daily/weekly/monthly totals without deducting from any pool or bucket.
                    </p>
                  )}
                  <div className="flex gap-2">
                    <input
                      id="direct-daily-expense-input"
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="any"
                      value={directExpenseInput}
                      onChange={(e) => setDirectExpenseInput(e.target.value)}
                      placeholder={`Add today's expense (${sym})`}
                      className="spent-budget-input flex-1 min-w-0 bg-white/95 border border-[#133326]/20 rounded-xl px-3.5 py-2 text-sm font-medium text-[#133326] outline-none"
                    />
                    <button
                      type="submit"
                      className="bg-[#133326] hover:bg-[#0f291e] text-[#a3e635] font-semibold text-xs px-4 py-2 rounded-xl flex items-center gap-1 whitespace-nowrap shrink-0 transition"
                    >
                      <Plus size={14} /> Add
                    </button>
                  </div>
                </form>

                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setTransactionType('expense')
                      scrollToDailyTab('Spending', 'amount')
                    }}
                    className="bg-[#133326] hover:bg-[#0f291e] text-[#a3e635] rounded-full px-4 py-2.5 text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <Plus size={14} />
                    <span>Log spend</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToDailyTab('Tasks', 'task')}
                    className="spent-pill-light rounded-full px-4 py-2.5 text-xs font-semibold flex items-center gap-1.5 transition shadow-2xs"
                  >
                    <Check size={14} />
                    <span>Add task</span>
                  </button>

                  <button
                    type="button"
                    onClick={openPaydayModal}
                    className="spent-pill-light rounded-full px-4 py-2.5 text-xs font-semibold flex items-center gap-1.5 transition shadow-2xs"
                  >
                    <Banknote size={14} />
                    <span>Payday</span>
                  </button>

                  <button
                    type="button"
                    onClick={openBonusModal}
                    className="spent-pill-light rounded-full px-4 py-2.5 text-xs font-semibold flex items-center gap-1.5 transition shadow-2xs"
                  >
                    <Sparkles size={14} />
                    <span>+ Bonus</span>
                  </button>
                </div>
              </section>

              {/* OPTIONAL STUDENT / ACCOUNT POOL ("POCKET POOL") */}
              {!pocketPoolStats.enabled && !showPoolSetup ? (
                <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-2 shadow-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-base shrink-0">🎓</span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1f2937] truncate">
                        Student / Account Pool Mode
                      </p>
                      <p className="text-[11px] text-gray-500 truncate">
                        Budget from your pocket balance over custom days
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={openPocketPoolSetup}
                    className="bg-[#133326] text-[#a3e635] text-[11px] font-semibold px-3 py-1.5 rounded-xl shrink-0"
                  >
                    Set up Pool
                  </button>
                </div>
              ) : (
                <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-2xl bg-[#133326] text-[#a3e635] flex items-center justify-center text-base shrink-0">
                        🎓
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-sm font-semibold text-[#1f2937]">
                            Account Pool / Pocket Budget
                          </h3>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                              pocketPoolStats.isOverdrawn
                                ? 'bg-red-100 text-red-700'
                                : pocketPoolStats.isZero
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {pocketPoolStats.isOverdrawn
                              ? `Overdrawn ${money(
                                  Math.abs(pocketPoolStats.balance),
                                  sym
                                )}`
                              : pocketPoolStats.isZero
                              ? `${money(0, sym)} · Depleted`
                              : pocketPoolStats.daysLeft > 0
                              ? `${pocketPoolStats.daysLeft}d left`
                              : 'Period ended'}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500">
                          {pocketPoolStats.endDate
                            ? `Until ${pocketPoolStats.endDate}`
                            : `${pocketPoolStats.daysLeft} day plan`}
                          {pocketPoolStats.initialBalance > 0
                            ? ` · Pool total: ${money(
                                pocketPoolStats.initialBalance,
                                sym
                              )}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={openPocketPoolSetup}
                        aria-label="Edit Account Pool"
                        className="p-1.5 rounded-lg bg-[#f3f5f4] text-[#1f2937]"
                      >
                        <Pencil size={13} />
                      </button>
                      {pocketPoolStats.enabled && (
                        <button
                          type="button"
                          onClick={() => {
                            togglePocketPoolMode(false)
                            setShowPoolSetup(false)
                            showNotice('Account Pool paused (saved in backup).')
                          }}
                          className="px-2 py-1 rounded-lg bg-[#f3f5f4] text-[10px] font-medium text-gray-500"
                        >
                          Off
                        </button>
                      )}
                    </div>
                  </div>

                  {pocketPoolStats.enabled && (
                    <>
                      <div className="flex items-baseline justify-between gap-2 flex-wrap">
                        <div>
                          <p
                            className={`text-2xl font-semibold ${
                              pocketPoolStats.isOverdrawn
                                ? 'text-red-600'
                                : pocketPoolStats.isZero
                                ? 'text-amber-700'
                                : 'text-[#1f2937]'
                            }`}
                          >
                            {money(pocketPoolStats.balance, sym)}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {pocketPoolStats.isOverdrawn
                              ? `Shortfall of ${money(
                                  Math.abs(pocketPoolStats.balance),
                                  sym
                                )} — add a top-up to rebalance`
                              : pocketPoolStats.isZero
                              ? `Pool balance is ${money(0, sym)}. Top up or reset days to continue.`
                              : 'Remaining available pool balance'}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-[10px] text-gray-500">
                            {pocketPoolStats.carryoverUnused
                              ? 'Daily pace (rollover on)'
                              : 'Fixed daily spend'}
                          </p>
                          <p className="text-base font-semibold text-lime-700">
                            {money(pocketPoolStats.suggestedDaily, sym)}/day
                          </p>
                        </div>
                      </div>

                      <div className="h-1.5 bg-[#f3f5f4] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pocketPoolStats.isOverdrawn
                              ? 'bg-red-500'
                              : 'bg-[#a3e635]'
                          }`}
                          style={{ width: `${pocketPoolStats.remainingPct}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={handleApplyPoolDailyBudget}
                          className="bg-[#a3e635] hover:bg-[#95d62b] text-[#133326] px-3 py-1.5 rounded-xl text-[11px] font-semibold transition"
                        >
                          Use {money(pocketPoolStats.suggestedDaily, sym)}/day
                          as Daily Budget
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowPoolTopUp(!showPoolTopUp)}
                          className="bg-[#133326] text-[#a3e635] px-3 py-1.5 rounded-xl text-[11px] font-medium flex items-center gap-1"
                        >
                          <Plus size={12} /> Top-up
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextVal = !pocketPoolStats.carryoverUnused
                            configurePocketPool({ carryoverUnused: nextVal })
                            setPoolCarryoverInput(nextVal)
                            showNotice(
                              nextVal
                                ? 'Unused daily budget rollover turned ON.'
                                : 'Unused daily budget rollover turned OFF (fixed pace).'
                            )
                          }}
                          className={`px-2.5 py-1.5 rounded-xl text-[10px] font-semibold border transition ${
                            pocketPoolStats.carryoverUnused
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-[#f3f5f4] text-gray-600 border-gray-200'
                          }`}
                        >
                          Rollover: {pocketPoolStats.carryoverUnused ? 'On' : 'Off'}
                        </button>
                      </div>
                    </>
                  )}

                  {showPoolTopUp && (
                    <form
                      onSubmit={handleTopUpPocketPool}
                      className="bg-[#f3f5f4] rounded-2xl p-3 space-y-2"
                    >
                      <p className="text-[11px] font-medium text-[#1f2937]">
                        Add money / pocket top-up
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0.01"
                          step="any"
                          value={poolTopUpAmount}
                          onChange={(e) => setPoolTopUpAmount(e.target.value)}
                          placeholder={`Amount (${sym})`}
                          className="w-full bg-white rounded-xl p-2 text-xs outline-none"
                        />
                        <input
                          value={poolTopUpNote}
                          onChange={(e) => setPoolTopUpNote(e.target.value)}
                          placeholder="Source (e.g., Pocket money)"
                          className="w-full bg-white rounded-xl p-2 text-xs outline-none"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button className="flex-1 bg-[#133326] text-[#a3e635] rounded-xl py-1.5 text-xs font-medium">
                          + Add Top-up
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowPoolTopUp(false)}
                          className="px-3 bg-white rounded-xl py-1.5 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {showPoolSetup && (
                    <form
                      onSubmit={handleSavePocketPool}
                      className="bg-[#f3f5f4] rounded-2xl p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-[#1f2937]">
                          Configure Account Pool
                        </p>
                        <div className="bg-white p-0.5 rounded-full grid grid-cols-2 text-[10px]">
                          <button
                            type="button"
                            onClick={() => setPoolDurationMode('days')}
                            className={`px-2.5 py-1 rounded-full font-medium ${
                              poolDurationMode === 'days'
                                ? 'bg-[#133326] text-white'
                                : 'text-gray-500'
                            }`}
                          >
                            Days
                          </button>
                          <button
                            type="button"
                            onClick={() => setPoolDurationMode('date')}
                            className={`px-2.5 py-1 rounded-full font-medium ${
                              poolDurationMode === 'date'
                                ? 'bg-[#133326] text-white'
                                : 'text-gray-500'
                            }`}
                          >
                            End Date
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-gray-500 block mb-1">
                            Available Balance ({sym})
                          </label>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            value={poolBalanceInput}
                            onChange={(e) =>
                              setPoolBalanceInput(e.target.value)
                            }
                            placeholder="e.g., 5000"
                            className="w-full bg-white rounded-xl p-2 text-xs outline-none"
                          />
                        </div>
                        {poolDurationMode === 'days' ? (
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-1">
                              Days to last
                            </label>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              step="1"
                              value={poolDaysInput}
                              onChange={(e) => setPoolDaysInput(e.target.value)}
                              placeholder="e.g., 15"
                              className="w-full bg-white rounded-xl p-2 text-xs outline-none"
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-1">
                              Target End Date
                            </label>
                            <input
                              type="date"
                              value={poolEndDateInput}
                              onChange={(e) =>
                                setPoolEndDateInput(e.target.value)
                              }
                              className="w-full bg-white rounded-xl p-2 text-xs outline-none"
                            />
                          </div>
                        )}
                      </div>

                      <label className="flex items-center justify-between text-[11px] text-[#1f2937] bg-white px-2.5 py-2 rounded-xl cursor-pointer">
                        <span>
                          Apply {money(poolPreviewDaily, sym)}/day to daily
                          budget
                        </span>
                        <input
                          type="checkbox"
                          checked={applyPoolToBudgetOnSave}
                          onChange={(e) =>
                            setApplyPoolToBudgetOnSave(e.target.checked)
                          }
                          className="accent-[#133326] w-4 h-4"
                        />
                      </label>

                      <label className="flex items-center justify-between gap-2 text-[11px] text-[#1f2937] bg-white px-2.5 py-2 rounded-xl cursor-pointer">
                        <span className="leading-snug">
                          Roll over unused daily budget to next days
                          <span className="block text-[9px] text-gray-500">
                            Off keeps daily spend fixed; On divides leftover across remaining days
                          </span>
                        </span>
                        <input
                          type="checkbox"
                          checked={poolCarryoverInput}
                          onChange={(e) =>
                            setPoolCarryoverInput(e.target.checked)
                          }
                          className="accent-[#133326] w-4 h-4 shrink-0"
                        />
                      </label>

                      <div className="flex gap-2">
                        <button className="flex-1 bg-[#a3e635] text-[#133326] rounded-xl py-2 text-xs font-semibold">
                          Save Pool ({money(poolPreviewDaily, sym)}/day)
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowPoolSetup(false)}
                          className="px-3 bg-white rounded-xl py-2 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </section>
              )}

              <section className="bg-white border border-gray-100 rounded-3xl p-4 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      Split Sections ({payFrequency})
                    </p>
                    <p className="text-xs text-gray-500">
                      Live deduction from each section&apos;s exact set amount
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center bg-[#f3f5f4] rounded-xl p-0.5 border border-gray-200">
                      {['Daily', 'Weekly', 'Monthly'].map((freq) => (
                        <button
                          key={freq}
                          type="button"
                          onClick={() => handleSwitchFrequency(freq)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition ${
                            payFrequency === freq
                              ? 'bg-[#133326] text-[#a3e635]'
                              : 'text-gray-600 hover:text-[#1f2937]'
                          }`}
                        >
                          {freq}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={openPaydayModal}
                      className="text-[11px] font-semibold text-[#1f2937] bg-[#f3f5f4] hover:bg-gray-200/70 px-2.5 py-1.5 rounded-xl border border-gray-200 transition"
                    >
                      Edit
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {SPLIT_SECTIONS.map((sec) => {
                    const setAmt = activeSectionTargets[sec.key] || 0
                    const deductedAmt = sectionDeductions[sec.key] || 0
                    const remAmt = sectionRemaining[sec.key] || 0
                    const isActive = directExpenseSection === sec.key
                    const pctUsed =
                      setAmt > 0
                        ? Math.min(100, Math.max(0, (deductedAmt / setAmt) * 100))
                        : deductedAmt > 0
                          ? 100
                          : 0

                    return (
                      <button
                        key={sec.key}
                        type="button"
                        onClick={() => {
                          setDirectExpenseSection(sec.key)
                          setTxSection(sec.key)
                        }}
                        className={`text-left rounded-2xl p-3 border transition ${
                          isActive
                            ? 'bg-[#133326] text-white border-[#133326]'
                            : 'bg-[#f8faf9] text-[#1f2937] border-gray-200 hover:border-[#133326]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold">
                            {payFrequency === 'Daily' && sec.dailyTitle
                              ? `${sec.label} (${sec.dailyTitle})`
                              : sec.label}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                              isActive
                                ? 'bg-[#a3e635] text-[#133326]'
                                : 'bg-white text-gray-600 border border-gray-200'
                            }`}
                          >
                            Set {money(setAmt, sym)}
                          </span>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between gap-1">
                          <span
                            className={`text-sm font-bold ${
                              remAmt < 0
                                ? isActive
                                  ? 'text-red-300'
                                  : 'text-red-600'
                                : isActive
                                  ? 'text-[#a3e635]'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {money(remAmt, sym)} left
                          </span>
                          <span
                            className={`text-[10px] font-medium ${
                              isActive ? 'text-emerald-100/80' : 'text-gray-500'
                            }`}
                          >
                            -{money(deductedAmt, sym)}
                          </span>
                        </div>
                        <div
                          className={`mt-2 h-1.5 rounded-full overflow-hidden ${
                            isActive ? 'bg-white/20' : 'bg-gray-200'
                          }`}
                        >
                          <div
                            className={`h-full rounded-full transition-all ${
                              remAmt < 0
                                ? 'bg-red-500'
                                : isActive
                                  ? 'bg-[#a3e635]'
                                  : 'bg-emerald-600'
                            }`}
                            style={{ width: `${pctUsed}%` }}
                          />
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    setTopTab('Monthly')
                    setMonthlyTab('Goals')
                  }}
                  className="bg-[#133326] text-white rounded-3xl p-4 text-left shadow-xs"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-base">🛡️</span>
                    <span className="text-[10px] text-[#a3e635]">
                      +{money(emergencyMonthly, sym)}/mo
                    </span>
                  </div>
                  <p className="text-lg font-semibold text-white">
                    {money(emergencySaved, sym)}
                  </p>
                  <p className="text-[11px] text-emerald-200/70">
                    Emergency Fund
                  </p>
                </button>

                <button
                  onClick={() => setTopTab('Weekly')}
                  className="bg-white border border-gray-200 rounded-3xl p-4 text-left shadow-xs"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="w-7 h-7 rounded-xl bg-amber-100 flex items-center justify-center text-sm">
                      📊
                    </div>
                    <span className="text-[10px] text-lime-700 font-medium">
                      Tap to view
                    </span>
                  </div>
                  <p className="text-lg font-semibold text-[#1f2937]">
                    {money(weeklyInsights.totalThisWeek, sym)}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Where it went this week
                  </p>
                </button>
              </div>

              <section
                ref={dailySectionRef}
                className="bg-white border border-gray-200 rounded-3xl p-4 space-y-4 shadow-xs"
              >
                <div className="bg-[#f3f5f4] p-1 rounded-full grid grid-cols-4">
                  {['Spending', 'Tasks', 'Work Log', 'Notes'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setDailyTab(tab)}
                      className={`py-2 px-1 rounded-full text-[11px] sm:text-xs font-medium transition truncate ${
                        dailyTab === tab
                          ? 'bg-[#133326] text-white'
                          : 'text-gray-500'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {dailyTab === 'Spending' && (
                  <div className="space-y-3">
                    <form onSubmit={handleAddTransaction} className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setTransactionType('expense')}
                          className={`rounded-xl py-2.5 text-xs font-medium border transition ${
                            transactionType === 'expense'
                              ? 'bg-[#133326] text-white border-[#133326]'
                              : 'bg-[#f3f5f4] text-gray-600 border-transparent'
                          }`}
                        >
                          - Expense
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransactionType('income')}
                          className={`rounded-xl py-2.5 text-xs font-medium border transition ${
                            transactionType === 'income'
                              ? 'bg-[#a3e635] text-[#133326] border-[#a3e635]'
                              : 'bg-[#f3f5f4] text-gray-600 border-transparent'
                          }`}
                        >
                          + Income
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          ref={txAmountInputRef}
                          type="number"
                          inputMode="decimal"
                          min="0.01"
                          step="any"
                          value={transactionAmount}
                          onChange={(e) => setTransactionAmount(e.target.value)}
                          placeholder={`Amount (${sym})`}
                          required
                          className="min-w-0 bg-[#f3f5f4] border border-gray-200 rounded-xl px-3.5 py-3 text-sm font-medium text-[#1f2937] outline-none focus:border-[#133326]"
                        />

                        <select
                          value={transactionCategory}
                          onChange={(e) => {
                            const cat = e.target.value
                            setTransactionCategory(cat)
                            if (cat === 'Emergency Fund' && emergencyGoal) {
                              setConvertToGoal(true)
                              setSelectedGoalId(emergencyGoal.id)
                              setTxSection('savings')
                            } else if (cat === 'Gold / Savings') {
                              setConvertToGoal(true)
                              setTxSection('savings')
                              if (regularGoals[0]) {
                                setSelectedGoalId(regularGoals[0].id)
                              }
                            }
                          }}
                          disabled={transactionType === 'income'}
                          className="min-w-0 bg-[#f3f5f4] border border-gray-200 rounded-xl px-3 py-3 text-sm text-[#1f2937] outline-none focus:border-[#133326]"
                        >
                          {CATEGORIES.map((category) => {
                            const meta =
                              CATEGORY_META[category] || CATEGORY_META.Other
                            return (
                              <option key={category} value={category}>
                                {meta.emoji} {category}
                              </option>
                            )
                          })}
                        </select>
                      </div>

                      {transactionType === 'expense' && (
                        <div className="bg-[#f3f5f4] border border-gray-200 rounded-2xl p-3 space-y-2.5">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-medium text-[#1f2937]">
                              Expense Handling
                            </span>
                            <span className="text-[10px] font-medium text-gray-500">
                              {txDeductMode === 'deduct'
                                ? `${SPLIT_SECTION_LABELS[txSection]} · ${money(
                                    sectionRemaining[txSection] || 0,
                                    sym
                                  )} left`
                                : 'No pool/bucket deduction'}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => setTxDeductMode('deduct')}
                              className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold transition border ${
                                txDeductMode === 'deduct'
                                  ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                                  : 'bg-white text-[#1f2937] border-gray-200 hover:border-[#133326]/40'
                              }`}
                            >
                              Deduct from pool / bucket
                            </button>
                            <button
                              type="button"
                              onClick={() => setTxDeductMode('log_only')}
                              className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold transition border ${
                                txDeductMode === 'log_only'
                                  ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                                  : 'bg-white text-[#1f2937] border-gray-200 hover:border-[#133326]/40'
                              }`}
                            >
                              Just log expense
                            </button>
                          </div>

                          {txDeductMode === 'deduct' ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-gray-600 font-medium">
                                  Choose Bucket ({payFrequency})
                                  {pocketPoolStats.enabled
                                    ? ` + Pool (${money(pocketPoolStats.balance, sym)})`
                                    : ''}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                {SPLIT_SECTIONS.map((sec) => {
                                  const isSelected = txSection === sec.key
                                  return (
                                    <button
                                      key={sec.key}
                                      type="button"
                                      onClick={() => setTxSection(sec.key)}
                                      className={`px-2 py-2 rounded-xl text-xs font-semibold transition border ${
                                        isSelected
                                          ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                                          : 'bg-white text-[#1f2937] border-gray-200 hover:border-[#133326]/40'
                                      }`}
                                    >
                                      <span className="block truncate">
                                        {sec.label}
                                      </span>
                                      <span
                                        className={`block text-[10px] font-medium ${
                                          isSelected
                                            ? 'text-emerald-100'
                                            : 'text-gray-500'
                                        }`}
                                      >
                                        {money(
                                          sectionRemaining[sec.key] || 0,
                                          sym
                                        )}{' '}
                                        left
                                      </span>
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-gray-600">
                              Records this expense in daily/weekly/monthly totals, charts, and history without subtracting from Needs, Wants, Savings, or Account Pool.
                            </p>
                          )}
                        </div>
                      )}

                      <div className="bg-[#f3f5f4] border border-gray-200 rounded-2xl p-3 space-y-2">
                        <button
                          type="button"
                          onClick={() => setConvertToGoal(!convertToGoal)}
                          className="w-full flex items-center justify-between text-left"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center text-base">
                              🛡️
                            </div>
                            <div>
                              <p className="text-xs font-medium text-[#1f2937]">
                                Deposit to Emergency Fund / Goal
                              </p>
                              <p className="text-[10px] text-gray-500">
                                Also credit this amount to your vault
                              </p>
                            </div>
                          </div>

                          <div
                            className={`w-10 h-6 rounded-full p-0.5 transition ${
                              convertToGoal ? 'bg-[#133326]' : 'bg-gray-300'
                            }`}
                          >
                            <div
                              className={`w-5 h-5 rounded-full transition-transform ${
                                convertToGoal
                                  ? 'translate-x-4 bg-[#a3e635]'
                                  : 'translate-x-0 bg-white'
                              }`}
                            />
                          </div>
                        </button>

                        {convertToGoal && allGoals.length > 0 && (
                          <div className="pt-1">
                            <select
                              value={effectiveSelectedGoalId}
                              onChange={(e) => setSelectedGoalId(e.target.value)}
                              className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-[#1f2937] outline-none"
                            >
                              {allGoals.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name} ({money(g.saved, sym)} /{' '}
                                  {money(g.target, sym)})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        {convertToGoal && allGoals.length === 0 && (
                          <div className="pt-1 flex items-center justify-between gap-2 bg-white border border-amber-200 rounded-xl px-3 py-2">
                            <span className="text-[11px] text-amber-800">
                              No goals created yet.
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setTopTab('Monthly')
                                setMonthlyTab('Goals')
                              }}
                              className="text-[11px] font-semibold text-[#133326] bg-[#a3e635] px-2.5 py-1 rounded-lg shrink-0"
                            >
                              Create Goal
                            </button>
                          </div>
                        )}
                      </div>

                      <button className="w-full bg-[#a3e635] active:bg-[#95d62b] text-[#133326] rounded-2xl py-3 text-xs font-semibold flex items-center justify-center gap-1.5 transition">
                        <Plus size={16} />
                        {convertToGoal
                          ? 'Save & Deposit to Vault'
                          : `Save ${transactionType}`}
                      </button>
                    </form>

                    {lastDeletedTx && (
                      <div className="flex items-center justify-between bg-[#133326] text-white px-3.5 py-2.5 rounded-xl text-xs">
                        <span>
                          Deleted {lastDeletedTx.category} (
                          {money(lastDeletedTx.amount, sym)})
                        </span>
                        <button
                          type="button"
                          onClick={handleUndoDelete}
                          className="text-[#a3e635] font-medium underline"
                        >
                          Undo
                        </button>
                      </div>
                    )}

                    <div className="space-y-2 max-h-72 overflow-y-auto pt-1">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-medium text-gray-500">
                          Entries on {formatDate(selectedDate)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTopTab('History')}
                          className="text-[11px] font-medium text-lime-700"
                        >
                          See all history →
                        </button>
                      </div>

                      {dailyTransactions.length === 0 && (
                        <p className="text-xs text-gray-400 text-center py-6">
                          No transactions logged for this day.
                        </p>
                      )}

                      {dailyTransactions.map((item) => {
                        const meta =
                          CATEGORY_META[item.category] || CATEGORY_META.Other
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between bg-[#f8faf9] border border-gray-100 px-3.5 py-3 rounded-2xl"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-2xl ${meta.bg} flex items-center justify-center text-base shrink-0`}
                              >
                                {meta.emoji}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#1f2937] truncate">
                                  {item.title || item.category}
                                </p>
                                <p className="text-[10px] text-gray-500">
                                  {item.category}
                                  {item.splitSection &&
                                  SPLIT_SECTION_LABELS[item.splitSection]
                                    ? ` · ${SPLIT_SECTION_LABELS[item.splitSection]}`
                                    : ''}{' '}
                                  · {item.date}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-xs font-semibold ${
                                  item.type === 'income'
                                    ? 'text-lime-700'
                                    : 'text-[#1f2937]'
                                }`}
                              >
                                {item.type === 'income' ? '+' : '-'}
                                {money(item.amount, sym)}
                              </span>
                              <button
                                onClick={() => handleDeleteTxWithUndo(item)}
                                className="text-gray-400 hover:text-red-600 p-1.5"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {dailyTab === 'Tasks' && (
                  <div className="space-y-3">
                    <form onSubmit={handleAddTask} className="flex gap-2">
                      <input
                        ref={taskInputRef}
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        placeholder="Add money habit task..."
                        className="flex-1 min-w-0 bg-[#f3f5f4] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                      />
                      <button className="bg-[#133326] text-[#a3e635] px-4 rounded-xl">
                        <Plus size={17} />
                      </button>
                    </form>

                    <p className="text-[11px] text-gray-500">
                      {completedTasks} of {dailyTasks.length} completed
                    </p>

                    {dailyTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-center justify-between bg-[#f3f5f4] rounded-xl p-3"
                      >
                        <button
                          onClick={() => toggleTask(task.id)}
                          className="flex items-center gap-2.5 text-left min-w-0"
                        >
                          {task.completed ? (
                            <CheckCircle2
                              className="text-lime-600 shrink-0"
                              size={18}
                            />
                          ) : (
                            <Circle
                              className="text-gray-400 shrink-0"
                              size={18}
                            />
                          )}
                          <span
                            className={`text-xs ${
                              task.completed
                                ? 'line-through text-gray-400'
                                : 'text-[#1f2937]'
                            }`}
                          >
                            {task.title}
                          </span>
                        </button>
                        <button
                          onClick={() => deleteTask(task.id)}
                          className="text-gray-400 hover:text-red-600 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {dailyTab === 'Work Log' && (
                  <WorkLogSection
                    sym={sym}
                    selectedDate={selectedDate}
                    workLogs={workLogs}
                    onAddWorkLog={addWorkLog}
                    onUpdateWorkLog={updateWorkLog}
                    onDeleteWorkLog={deleteWorkLog}
                    onNotice={showNotice}
                  />
                )}

                {dailyTab === 'Notes' && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#1f2937]">
                      Personal finance notes
                    </p>
                    <textarea
                      rows={4}
                      value={data.settings?.notes || ''}
                      onChange={(e) => updateSettings({ notes: e.target.value })}
                      placeholder="Write reminders..."
                      className="w-full bg-[#f3f5f4] border border-gray-200 rounded-xl p-3 text-sm outline-none resize-none"
                    />
                  </div>
                )}
              </section>

              <div className="bg-[#f3f5f4] border border-gray-200 rounded-2xl p-3.5 flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 flex items-center gap-1 mb-1">
                    <Sparkles size={13} className="text-lime-600" /> Daily
                    mindset
                  </p>
                  <p className="text-xs text-[#1f2937]">
                    {AFFIRMATIONS[affirmationIndex]}
                  </p>
                </div>
                <button
                  onClick={() =>
                    setAffirmationIndex((v) => (v + 1) % AFFIRMATIONS.length)
                  }
                  className="w-9 h-9 rounded-full bg-[#133326] text-[#a3e635] flex items-center justify-center shrink-0"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </main>
          )}

          {/* WEEKLY TAB */}
          {topTab === 'Weekly' && (
            <main className="px-4 mt-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-lime-700">
                    <span className="w-2 h-2 rounded-full bg-lime-500" />
                    <span>Smart insights</span>
                  </div>
                  <h2 className="text-2xl font-semibold text-[#1f2937] tracking-tight">
                    Insights &amp; Highlights
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setTopTab('History')}
                  className="bg-[#133326] text-[#a3e635] px-3.5 py-2 rounded-full text-xs font-medium flex items-center gap-1.5"
                >
                  <FolderClock size={13} /> Full History
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-[#1f2937]">
                    AI recommendations
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Category spend &amp; limits
                  </p>
                </div>

                {weeklyInsights.breakdown.length === 0 ? (
                  <div className="bg-[#f8faf9] border border-gray-200 rounded-3xl p-5 text-center">
                    <p className="text-xs text-gray-500">
                      Log any daily expense to see live category percentages and
                      sparkline waves here.
                    </p>
                  </div>
                ) : (
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {weeklyInsights.breakdown.map((item, idx) => (
                      <button
                        type="button"
                        key={item.category}
                        onClick={() =>
                          setExpandedInsightCategory(
                            expandedInsightCategory === item.category
                              ? null
                              : item.category
                          )
                        }
                        className={`min-w-[195px] rounded-3xl p-4 bg-white border-2 text-left transition shrink-0 ${
                          expandedInsightCategory === item.category || idx === 0
                            ? 'border-amber-400 shadow-sm'
                            : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-base font-medium text-[#1f2937]">
                            {item.category}
                          </p>
                          <span className="text-lg">{item.meta.emoji}</span>
                        </div>

                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-sm font-semibold text-[#1f2937]">
                            {money(item.amount, sym)}
                          </span>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                              item.isPositiveGood
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {item.badgeText}
                          </span>
                        </div>

                        <div className="h-14 mt-3">
                          <Line
                            data={{
                              labels: weekDays.map((d) => d.day),
                              datasets: [
                                {
                                  data: item.dailySeries.some((v) => v > 0)
                                    ? item.dailySeries
                                    : [10, 25, 18, 42, 15, 28, 20],
                                  borderColor: item.meta.stroke,
                                  borderWidth: 2,
                                  tension: 0.45,
                                  pointRadius: 0,
                                  fill: false,
                                },
                              ],
                            }}
                            options={{
                              responsive: true,
                              maintainAspectRatio: false,
                              plugins: {
                                legend: { display: false },
                                tooltip: { enabled: false },
                              },
                              scales: {
                                x: { display: false },
                                y: { display: false },
                              },
                            }}
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1f2937]">
                      Where it went this week
                    </h3>
                    <p className="text-[10px] text-gray-400">
                      Tap a category to see individual entries
                    </p>
                  </div>
                  <span className="text-xs font-medium text-gray-600">
                    {money(weeklyInsights.totalThisWeek, sym)} total
                  </span>
                </div>

                {weeklyInsights.breakdown.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">
                    No weekly spending recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {weeklyInsights.breakdown.map((item) => {
                      const isOpen = expandedInsightCategory === item.category
                      return (
                        <div
                          key={item.category}
                          className="py-3 first:pt-1 last:pb-1"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedInsightCategory(
                                isOpen ? null : item.category
                              )
                            }
                            className="w-full flex items-center justify-between text-left"
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-10 h-10 rounded-2xl ${item.meta.bg} flex items-center justify-center text-lg shrink-0`}
                              >
                                {item.meta.emoji}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-[#1f2937]">
                                  {item.category}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {item.sharePct}% of the week ·{' '}
                                  {item.items.length} entries
                                </p>
                              </div>
                            </div>

                            <div className="text-right">
                              <p className="text-sm font-semibold text-[#1f2937]">
                                {money(item.amount, sym)}
                              </p>
                              <p
                                className={`text-[11px] font-medium ${
                                  item.isPositiveGood
                                    ? 'text-emerald-600'
                                    : 'text-amber-600'
                                }`}
                              >
                                {item.badgeText}
                              </p>
                            </div>
                          </button>

                          {isOpen && item.items.length > 0 && (
                            <div className="mt-2.5 ml-12 bg-[#f8faf9] rounded-2xl p-2.5 space-y-1.5 border border-gray-100">
                              {item.items.map((tx) => (
                                <div
                                  key={tx.id}
                                  className="flex justify-between items-center text-xs py-1 px-1.5"
                                >
                                  <span className="text-gray-600">
                                    {tx.title || tx.category} · {tx.date}
                                  </span>
                                  <span className="font-semibold text-[#1f2937]">
                                    -{money(tx.amount, sym)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              <section className="bg-white border border-gray-200 rounded-3xl p-4 shadow-xs">
                <div className="flex items-center gap-2 mb-3">
                  <BarChart3 size={16} className="text-lime-600" />
                  <h3 className="text-sm font-medium text-[#1f2937]">
                    7-Day Cashflow Chart
                  </h3>
                </div>
                <div className="h-52">
                  <Bar data={weeklyBarData} options={commonChartOptions} />
                </div>
              </section>
            </main>
          )}

          {/* MONTHLY TAB */}
          {topTab === 'Monthly' && (
            <main className="px-4 mt-5 space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#1f2937]">
                  Monthly overview
                </h2>
                <p className="text-xs text-gray-500">
                  {monthLabel(currentMonth)}
                </p>
              </div>

              <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1f2937]">
                      Monthly Salary &amp; Live Deductions
                    </h3>
                    <p className="text-[11px] text-gray-500">
                      Track your {monthLabel(currentMonth)} salary, minus expenses, and remaining balance
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openBonusModal}
                    className="bg-[#133326] text-[#a3e635] text-[11px] font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1 shrink-0"
                  >
                    <Sparkles size={12} /> Add incentive or bonus
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={
                      monthlyIncomeDraft !== null
                        ? monthlyIncomeDraft
                        : data.monthlyIncome || ''
                    }
                    onChange={(e) => setMonthlyIncomeDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleSaveMonthlyIncome()
                      }
                    }}
                    placeholder={`Set monthly salary (${sym})`}
                    className="flex-1 min-w-0 bg-[#f3f5f4] border border-gray-200 rounded-xl px-3 py-2 text-sm font-medium text-[#1f2937] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveMonthlyIncome}
                    disabled={monthlyIncomeDraft === null}
                    className="bg-[#a3e635] text-[#133326] disabled:opacity-50 px-4 py-2 rounded-xl text-xs font-semibold shrink-0 flex items-center gap-1"
                  >
                    <Save size={13} /> Save
                  </button>
                </div>

                {(() => {
                  const baseSalary = toNonNegativeNumber(
                    roundCurrency(data.monthlyIncome || 0, 0)
                  )
                  const totalMonthlyPay = roundCurrency(
                    baseSalary + monthlyIncentivesTotal
                  )
                  const deducted = toNonNegativeNumber(
                    roundCurrency(monthlyExpenses, 0)
                  )
                  const remainingSalary = roundCurrency(
                    totalMonthlyPay - deducted
                  )
                  const usedPct =
                    totalMonthlyPay > 0
                      ? Math.min(100, Math.max(0, (deducted / totalMonthlyPay) * 100))
                      : deducted > 0
                        ? 100
                        : 0

                  return (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-2.5 min-w-0">
                          <p className="text-[10px] text-gray-500">
                            Total Salary
                          </p>
                          <p className="text-xs sm:text-sm font-semibold text-[#1f2937] mt-0.5 break-words">
                            {money(totalMonthlyPay, sym)}
                          </p>
                          {monthlyIncentivesTotal > 0 && (
                            <p className="text-[9px] text-lime-700 font-medium break-words">
                              Includes +{money(monthlyIncentivesTotal, sym)}
                            </p>
                          )}
                        </div>
                        <div className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-2.5 min-w-0">
                          <p className="text-[10px] text-gray-500">
                            Deducted (Minus)
                          </p>
                          <p className="text-xs sm:text-sm font-semibold text-red-600 mt-0.5 break-words">
                            -{money(deducted, sym)}
                          </p>
                        </div>
                        <div className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-2.5 min-w-0">
                          <p className="text-[10px] text-gray-500">
                            Remaining
                          </p>
                          <p
                            className={`text-xs sm:text-sm font-semibold mt-0.5 break-words ${
                              remainingSalary < 0
                                ? 'text-red-600'
                                : 'text-emerald-700'
                            }`}
                          >
                            {money(remainingSalary, sym)}
                          </p>
                        </div>
                      </div>
                      <div className="h-2 bg-[#f3f5f4] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            remainingSalary < 0 ? 'bg-red-500' : 'bg-[#a3e635]'
                          }`}
                          style={{ width: `${usedPct}%` }}
                        />
                      </div>
                    </>
                  )
                })()}
              </section>

              <section className="bg-[#133326] text-white rounded-3xl p-5 shadow-xs">
                <div className="flex justify-between items-center">
                  <p className="text-xs text-emerald-200/80">
                    Total Saved (Emergency + Goals)
                  </p>
                  <span className="bg-[#a3e635] text-[#133326] text-[10px] font-medium px-2.5 py-0.5 rounded-full">
                    {saveRate}% rate
                  </span>
                </div>
                <h2 className="text-3xl font-semibold text-white mt-2">
                  {money(totalSavedAllVaults, sym)}
                </h2>
                <div className="flex justify-between text-[11px] text-emerald-200/75 mt-1.5">
                  <span>🛡️ Emergency: {money(emergencySaved, sym)}</span>
                  <span>🪙 Goals: {money(regularGoalsSaved, sym)}</span>
                </div>
                <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] text-emerald-200/80">
                    {monthlyIncentivesTotal > 0
                      ? `Total ${monthLabel(currentMonth)} income: ${money(effectiveMonthlyIncome, sym)} (+${money(monthlyIncentivesTotal, sym)} bonus)`
                      : `Total ${monthLabel(currentMonth)} income: ${money(effectiveMonthlyIncome, sym)}`}
                  </span>
                  {pocketPoolStats.enabled && (
                    <span className="text-[10px] text-[#a3e635] font-medium">
                      Pool: {money(pocketPoolStats.balance, sym)} ({pocketPoolStats.daysLeft}d left)
                    </span>
                  )}
                </div>
              </section>

              <div className="bg-[#f3f5f4] p-1 rounded-2xl grid grid-cols-2 sm:grid-cols-4 gap-1 border border-gray-200/80">
                {[
                  'Loans',
                  'Cards & Bills',
                  'Friends',
                  'Close First',
                  'Goals',
                  'Analytics',
                  'Budgets',
                  'Net Worth',
                ].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setMonthlyTab(tab)}
                    className={`py-2 px-1 rounded-xl text-[10px] font-medium transition truncate ${
                      monthlyTab === tab
                        ? 'bg-[#133326] text-white'
                        : 'text-gray-500'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {monthlyTab === 'Loans' && (
                <div className="space-y-3">
                  <div className="bg-[#f3f5f4] border border-gray-200 rounded-2xl p-3.5 flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <p className="text-[11px] text-gray-500">
                        Total Debt Remaining
                      </p>
                      <p className="text-xl font-semibold text-[#1f2937]">
                        {money(loanDebt, sym)}
                      </p>
                      <p className="text-[11px] font-medium text-lime-700">
                        Monthly EMI: {money(totalMonthlyEmi, sym)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (showAddLoan && newLoanKind === 'loan') {
                            setShowAddLoan(false)
                          } else {
                            setNewLoanKind('loan')
                            setShowAddLoan(true)
                          }
                        }}
                        className="bg-[#133326] text-[#a3e635] text-xs font-medium px-3 py-2 rounded-xl flex items-center gap-1"
                      >
                        <Plus size={13} /> Add Loan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (showAddLoan && newLoanKind === 'emi') {
                            setShowAddLoan(false)
                          } else {
                            setNewLoanKind('emi')
                            setShowAddLoan(true)
                          }
                        }}
                        className="bg-[#a3e635] text-[#133326] text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1"
                      >
                        <Plus size={13} /> Add EMI
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#f3f5f4] p-1 rounded-full grid grid-cols-3 border border-gray-200/80">
                    {[
                      { id: 'all', label: `All (${loans.length})` },
                      {
                        id: 'loan',
                        label: `Loans (${loans.filter((l) => l.entryKind !== 'emi').length})`,
                      },
                      {
                        id: 'emi',
                        label: `EMIs (${loans.filter((l) => l.entryKind === 'emi').length})`,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLoanFilter(opt.id)}
                        className={`py-1.5 rounded-full text-[11px] font-medium transition ${
                          loanFilter === opt.id
                            ? 'bg-[#133326] text-[#a3e635]'
                            : 'text-gray-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {showAddLoan && renderAddLoanForm()}

                  {loans
                    .filter((l) =>
                      loanFilter === 'all'
                        ? true
                        : loanFilter === 'emi'
                          ? l.entryKind === 'emi'
                          : l.entryKind !== 'emi'
                    )
                    .map(renderLoanCard)}

                  <section className="bg-white border border-gray-200 rounded-2xl p-3.5 shadow-xs">
                    <div className="flex justify-between items-center mb-2">
                      <div>
                        <h3 className="text-xs font-medium uppercase tracking-wider text-gray-500">
                          Monthly Bills, EMIs &amp; Recharges
                        </h3>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          Unpaid: <span className="font-semibold text-[#1f2937]">{money(billsSummary.unpaidTotal, sym)}</span>
                          {billsSummary.emiTotal > 0 && (
                            <> · EMIs: <span className="font-semibold text-lime-700">{money(billsSummary.emiTotal, sym)}</span></>
                          )}
                          {billsSummary.nextDueDate
                            ? ` · Next due: ${billsSummary.nextDueDate}`
                            : bills.length > 0
                            ? ' · All caught up'
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAddBill(!showAddBill)}
                        className="text-xs font-medium text-lime-700 flex items-center gap-0.5 shrink-0"
                      >
                        <Plus size={14} /> Add Bill / Recharge
                      </button>
                    </div>

                    {showAddBill && (
                      <form
                        onSubmit={handleAddBill}
                        className="space-y-2 mb-3 bg-[#f3f5f4] p-2.5 rounded-xl"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={billType}
                            onChange={(e) => setBillType(e.target.value)}
                            className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                          >
                            <option value="bill">Utility / Wi-Fi Bill</option>
                            <option value="recharge">Mobile / DTH / Net Recharge</option>
                          </select>
                          <input
                            value={billServiceTag}
                            onChange={(e) => setBillServiceTag(e.target.value)}
                            placeholder={
                              billType === 'recharge'
                                ? 'Tag (Mobile, DTH, Wi-Fi)'
                                : 'Tag (Wi-Fi, Electricity)'
                            }
                            className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                          />
                        </div>
                        <input
                          value={billTitle}
                          onChange={(e) => setBillTitle(e.target.value)}
                          placeholder={
                            billType === 'recharge'
                              ? 'Name (optional, e.g., Mobile Recharge)'
                              : 'Name (optional, e.g., Wi-Fi Bill)'
                          }
                          className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0.01"
                            step="any"
                            value={billAmount}
                            onChange={(e) => setBillAmount(e.target.value)}
                            placeholder={`Amount (${sym})`}
                            required
                            className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                          />
                          <input
                            type="date"
                            value={billDueDate}
                            onChange={(e) => setBillDueDate(e.target.value)}
                            title="Due date (optional)"
                            className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                          />
                        </div>
                        <button className="w-full bg-[#133326] text-[#a3e635] rounded-lg py-2 text-xs font-medium">
                          {billType === 'recharge' ? 'Save recharge' : 'Save bill'}
                        </button>
                      </form>
                    )}

                    {bills.length === 0 ? (
                      <p className="text-xs text-gray-400 py-2">
                        No bills or EMIs scheduled yet.
                      </p>
                    ) : (
                      bills.map((bill) => {
                        const isLoanLinked = Boolean(
                          bill.loanId || bill.loanEmiId
                        )
                        const daysUntil =
                          !bill.paid && bill.dueDate
                            ? getDaysUntilDate(bill.dueDate, today)
                            : null
                        const dueInfo = getDueStatusInfo(daysUntil)
                        const hasSeparateEmi =
                          isLoanLinked &&
                          Number(bill.emiAmount || 0) > 0 &&
                          Math.abs(
                            Number(bill.emiAmount || 0) -
                              Number(bill.amount || 0)
                          ) > 0.005

                        return (
                          <div
                            key={bill.id}
                            className="py-2.5 border-b border-gray-100 last:border-0 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => toggleBillPaid(bill.id)}
                                className="flex items-center gap-2 text-left min-w-0 flex-1"
                              >
                                {bill.paid ? (
                                  <CheckCircle2
                                    className="text-lime-600 shrink-0"
                                    size={18}
                                  />
                                ) : (
                                  <Circle
                                    className="text-gray-400 shrink-0"
                                    size={18}
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <p
                                      className={`text-xs font-medium truncate ${
                                        bill.paid
                                          ? 'line-through text-gray-400'
                                          : 'text-[#1f2937]'
                                      }`}
                                    >
                                      {bill.title}
                                    </p>
                                    {bill.billType === 'recharge' && (
                                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700">
                                        {bill.serviceTag || 'Recharge'}
                                      </span>
                                    )}
                                    {bill.billType !== 'recharge' &&
                                      bill.serviceTag && (
                                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[#f3f5f4] text-gray-600">
                                          {bill.serviceTag}
                                        </span>
                                      )}
                                    {dueInfo && (
                                      <span
                                        className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${dueInfo.badgeClass}`}
                                      >
                                        {dueInfo.label}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[10px] text-gray-400">
                                    <span
                                      className={`font-medium ${
                                        bill.paid
                                          ? 'text-lime-700'
                                          : 'text-amber-700'
                                      }`}
                                    >
                                      {bill.paid ? 'Paid' : 'Due'}
                                    </span>
                                    {' · '}
                                    {bill.dueDate
                                      ? `Due: ${bill.dueDate}`
                                      : 'No due date'}
                                    {isLoanLinked && Number(bill.emiAmount || 0) > 0
                                      ? ` · EMI: ${money(bill.emiAmount, sym)}`
                                      : ''}
                                  </p>
                                </div>
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <div className="text-right">
                                  <span className="text-xs font-semibold text-[#1f2937] block">
                                    {money(bill.amount, sym)}
                                  </span>
                                  {hasSeparateEmi && (
                                    <span className="text-[10px] text-lime-700 block">
                                      EMI {money(bill.emiAmount, sym)}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleStartEditBill(bill)}
                                  aria-label={`Edit ${bill.title}`}
                                  className="text-gray-500 hover:text-[#1f2937] p-1"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingBill === bill.id) {
                                      setEditingBill(false)
                                    }
                                    deleteBill(bill.id)
                                  }}
                                  aria-label={`Delete ${bill.title}`}
                                  className="text-gray-400 hover:text-red-600 p-1"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>

                            {editingBill === bill.id && (
                              <form
                                onSubmit={handleSaveBill}
                                className="bg-[#f3f5f4] rounded-xl p-2.5 space-y-2"
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <select
                                    value={editBillType}
                                    onChange={(e) =>
                                      setEditBillType(e.target.value)
                                    }
                                    className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                                  >
                                    <option value="bill">
                                      {isLoanLinked ? 'Loan EMI' : 'Utility / Wi-Fi Bill'}
                                    </option>
                                    <option value="recharge">Recharge</option>
                                  </select>
                                  <input
                                    value={editBillServiceTag}
                                    onChange={(e) =>
                                      setEditBillServiceTag(e.target.value)
                                    }
                                    placeholder="Service tag (opt)"
                                    className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-gray-500 block mb-1">
                                    Name (optional)
                                  </label>
                                  <input
                                    value={editBillTitle}
                                    onChange={(e) =>
                                      setEditBillTitle(e.target.value)
                                    }
                                    placeholder="Bill or recharge name (optional)"
                                    className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                                  />
                                </div>
                                <div
                                  className={`grid ${
                                    isLoanLinked
                                      ? 'grid-cols-1 sm:grid-cols-3'
                                      : 'grid-cols-1 sm:grid-cols-2'
                                  } gap-2`}
                                >
                                  <div className="min-w-0">
                                    <label className="text-[10px] text-gray-500 block mb-1">
                                      Amount
                                    </label>
                                    <input
                                      type="number"
                                      inputMode="decimal"
                                      min="0.01"
                                      step="any"
                                      value={editBillAmount}
                                      onChange={(e) =>
                                        setEditBillAmount(e.target.value)
                                      }
                                      placeholder="Amount"
                                      className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                                    />
                                  </div>
                                  {isLoanLinked && (
                                    <div className="min-w-0">
                                      <label className="text-[10px] text-gray-500 block mb-1">
                                        EMI Amount
                                      </label>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="any"
                                        value={editBillEmiAmount}
                                        onChange={(e) =>
                                          setEditBillEmiAmount(e.target.value)
                                        }
                                        placeholder="Optional"
                                        className="w-full min-w-0 bg-white rounded-lg p-2 text-xs outline-none"
                                      />
                                    </div>
                                  )}
                                  <div>
                                    <label className="text-[10px] text-gray-500 block mb-1">
                                      Due Date (optional)
                                    </label>
                                    <input
                                      type="date"
                                      value={editBillDueDate}
                                      onChange={(e) =>
                                        setEditBillDueDate(e.target.value)
                                      }
                                      className="w-full bg-white rounded-lg p-2 text-xs outline-none"
                                    />
                                  </div>
                                </div>
                                <div className="flex gap-2">
                                  <button className="flex-1 bg-[#133326] text-[#a3e635] rounded-lg py-1.5 text-xs font-medium">
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingBill(false)}
                                    className="flex-1 bg-white rounded-lg py-1.5 text-xs"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        )
                      })
                    )}
                  </section>
                </div>
              )}

              {monthlyTab === 'Goals' && (
                <div className="space-y-4">
                  {emergencyGoal && (
                    <section className="bg-[#133326] text-white rounded-3xl p-5 space-y-3 shadow-xs">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-2xl bg-[#a3e635] text-[#133326] flex items-center justify-center text-lg">
                            🛡️
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-[#a3e635]">
                              Dedicated Safety Vault
                            </span>
                            <h3 className="text-base font-semibold text-white">
                              Emergency Fund
                            </h3>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEmergencyTargetInput(String(emergencyTarget))
                            setEditingEmergencyTarget(!editingEmergencyTarget)
                          }}
                          className="p-2 rounded-xl bg-white/10 text-[#a3e635]"
                          title="Edit Emergency Fund Target"
                        >
                          <Pencil size={14} />
                        </button>
                      </div>

                      <div>
                        <div className="flex items-baseline justify-between">
                          <p className="text-3xl font-semibold text-[#a3e635]">
                            {money(emergencySaved, sym)}
                          </p>
                          <p className="text-xs text-emerald-200/75">
                            Target: {money(emergencyTarget, sym)}
                          </p>
                        </div>

                        <div className="h-2 bg-white/15 rounded-full overflow-hidden mt-2.5">
                          <div
                            className="h-full bg-[#a3e635] rounded-full transition-all"
                            style={{
                              width: `${
                                emergencyTarget > 0
                                  ? Math.min(
                                      100,
                                      (emergencySaved / emergencyTarget) * 100
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>

                        <div className="flex justify-between text-[11px] text-emerald-200/75 mt-1.5">
                          <span>
                            {emergencyTarget > 0
                              ? Math.round(
                                  (emergencySaved / emergencyTarget) * 100
                                )
                              : 0}
                            % funded
                          </span>
                          <span>
                            Monthly plan: {money(emergencyMonthly, sym)}/mo
                          </span>
                        </div>
                      </div>

                      {editingEmergencyTarget && (
                        <div className="bg-white/10 rounded-2xl p-3 space-y-2">
                          <label className="text-[11px] text-emerald-100">
                            Update Emergency Fund Target ({sym})
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0.01"
                              step="any"
                              value={emergencyTargetInput}
                              onChange={(e) =>
                                setEmergencyTargetInput(e.target.value)
                              }
                              className="flex-1 bg-white text-[#1f2937] rounded-xl px-3 py-2 text-sm font-medium outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const val = roundCurrency(
                                  emergencyTargetInput,
                                  NaN
                                )
                                if (!Number.isFinite(val) || val <= 0) {
                                  showNotice(
                                    'Enter a valid positive target amount.'
                                  )
                                  return
                                }
                                updateSavingsGoal(emergencyGoal.id, {
                                  target: val,
                                })
                                setEditingEmergencyTarget(false)
                                showNotice('Emergency Fund target updated.')
                              }}
                              className="bg-[#a3e635] text-[#133326] px-4 rounded-xl text-xs font-semibold"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <label className="text-[11px] text-emerald-100">
                          Add money to Emergency Fund
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0.01"
                            step="any"
                            value={goalAddAmounts[emergencyGoal.id] || ''}
                            onChange={(e) =>
                              setGoalAddAmounts((prev) => ({
                                ...prev,
                                [emergencyGoal.id]: e.target.value,
                              }))
                            }
                            placeholder={`Deposit amount (${sym})`}
                            className="flex-1 min-w-0 bg-white text-[#1f2937] rounded-xl px-3.5 py-2.5 text-sm font-medium outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleContributeGoal(emergencyGoal)}
                            className="bg-[#a3e635] text-[#133326] px-4 py-2.5 rounded-xl text-xs font-semibold"
                          >
                            + Add
                          </button>
                        </div>
                      </div>
                    </section>
                  )}

                  <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
                    <div className="flex justify-between items-center">
                      <div>
                        <h3 className="font-semibold text-sm text-[#1f2937]">
                          Savings &amp; Gold Goals
                        </h3>
                        <p className="text-[11px] text-gray-500">
                          Add extra deposits to any goal anytime
                        </p>
                      </div>
                      <button
                        onClick={() => setShowAddGoal(!showAddGoal)}
                        className="w-9 h-9 rounded-full bg-[#133326] text-[#a3e635] flex items-center justify-center"
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    {showAddGoal && (
                      <form
                        onSubmit={handleAddGoal}
                        className="space-y-2 bg-[#f3f5f4] p-3 rounded-2xl"
                      >
                        <input
                          value={goalName}
                          onChange={(e) => setGoalName(e.target.value)}
                          placeholder="Goal name (e.g., Gold, New Laptop)"
                          className="w-full bg-white rounded-xl p-2.5 text-sm outline-none"
                        />
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0.01"
                          step="any"
                          value={goalTarget}
                          onChange={(e) => setGoalTarget(e.target.value)}
                          placeholder="Target amount"
                          className="w-full bg-white rounded-xl p-2.5 text-sm outline-none"
                        />
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          value={goalMonthly}
                          onChange={(e) => setGoalMonthly(e.target.value)}
                          placeholder="Monthly contribution"
                          className="w-full bg-white rounded-xl p-2.5 text-sm outline-none"
                        />
                        <button className="w-full bg-[#a3e635] text-[#133326] rounded-xl py-2.5 text-xs font-semibold">
                          Create goal
                        </button>
                      </form>
                    )}

                    {regularGoals.map((goal) => {
                      const saved = Number(goal.saved || 0)
                      const target = Number(goal.target || 0)
                      const progress =
                        target > 0 ? Math.min(100, (saved / target) * 100) : 0

                      return (
                        <div
                          key={goal.id}
                          className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-3.5 space-y-2.5"
                        >
                          <div className="flex justify-between">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-yellow-100 flex items-center justify-center text-base">
                                🪙
                              </div>
                              <div>
                                <p className="text-sm font-medium text-[#1f2937]">
                                  {goal.name}
                                </p>
                                <p className="text-[11px] text-gray-500">
                                  {money(saved, sym)} of {money(target, sym)} (
                                  {Math.round(progress)}%) · Monthly:{' '}
                                  {money(goal.monthly || 0, sym)}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => deleteSavingsGoal(goal.id)}
                              className="text-gray-400 hover:text-red-600"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#a3e635] rounded-full"
                              style={{ width: `${progress}%` }}
                            />
                          </div>

                          <div className="flex gap-2 pt-1">
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0.01"
                              step="any"
                              value={goalAddAmounts[goal.id] || ''}
                              onChange={(e) =>
                                setGoalAddAmounts((prev) => ({
                                  ...prev,
                                  [goal.id]: e.target.value,
                                }))
                              }
                              placeholder={`Add amount (${sym})`}
                              className="flex-1 min-w-0 bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleContributeGoal(goal)}
                              className="bg-[#133326] text-[#a3e635] px-4 py-2 rounded-xl text-xs font-medium"
                            >
                              + Add
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </section>
                </div>
              )}

              {monthlyTab === 'Analytics' && (
                <div className="space-y-4">
                  <section className="bg-white border border-gray-200 rounded-3xl p-4 shadow-xs">
                    <div className="flex items-center gap-2 mb-3">
                      <PieChart size={16} className="text-lime-600" />
                      <h3 className="text-sm font-medium text-[#1f2937]">
                        Category Spending Breakdown
                      </h3>
                    </div>
                    <div className="h-56">
                      <Doughnut
                        data={doughnutData}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          cutout: '65%',
                          plugins: {
                            legend: {
                              position: 'bottom',
                              labels: {
                                color: isDarkTheme ? '#d8e8df' : '#1f2937',
                                usePointStyle: true,
                                font: { size: 11, weight: '500' },
                              },
                            },
                          },
                        }}
                      />
                    </div>
                  </section>

                  <section className="bg-white border border-gray-200 rounded-3xl p-4 shadow-xs">
                    <div className="flex items-center gap-2 mb-3">
                      <BarChart3 size={16} className="text-lime-600" />
                      <h3 className="text-sm font-medium text-[#1f2937]">
                        Budget Limit vs Actual Spent
                      </h3>
                    </div>
                    <div className="h-52">
                      <Bar
                        data={budgetCompareData}
                        options={commonChartOptions}
                      />
                    </div>
                  </section>

                  <section className="bg-white border border-gray-200 rounded-3xl p-4 shadow-xs">
                    <div className="flex items-center gap-2 mb-3">
                      <LineChart size={16} className="text-lime-600" />
                      <h3 className="text-sm font-medium text-[#1f2937]">
                        6-Month Income &amp; Expense Trend
                      </h3>
                    </div>
                    <div className="h-52">
                      <Line
                        data={trendLineData}
                        options={commonChartOptions}
                      />
                    </div>
                  </section>
                </div>
              )}

              {monthlyTab === 'Budgets' && (
                <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="font-semibold text-sm text-[#1f2937]">
                        Category budgets
                      </h3>
                      <p className="text-[11px] text-gray-500">
                        Add or edit monthly limits — over-limit spending shows as minus
                      </p>
                    </div>
                    {overLimitBudgets.length > 0 && (
                      <span className="bg-red-50 text-red-600 border border-red-200 text-[10px] font-semibold px-2.5 py-1 rounded-full shrink-0">
                        {overLimitBudgets.length} over ·{' '}
                        {money(-totalOverLimitAmount, sym)}
                      </span>
                    )}
                  </div>

                  {/* Quick Add / Edit Budget Limit Form */}
                  <form
                    onSubmit={handleSaveBudgetLimitForm}
                    className="bg-[#f3f5f4] border border-gray-200/80 rounded-2xl p-3 space-y-2"
                  >
                    <p className="text-[11px] font-semibold text-[#1f2937]">
                      Add / Edit Budget Limit
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={budgetLimitCategory}
                        onChange={(e) => {
                          const cat = e.target.value
                          setBudgetLimitCategory(cat)
                          const existing = Number(categoryBudgets[cat] || 0)
                          setBudgetLimitAmount(existing > 0 ? String(existing) : '')
                        }}
                        aria-label="Budget category"
                        className="w-full min-w-0 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-[#1f2937] outline-none"
                      >
                        {Array.from(
                          new Set([...CATEGORIES, ...Object.keys(categoryBudgets)])
                        ).map((cat) => {
                          const meta = CATEGORY_META[cat] || CATEGORY_META.Other
                          return (
                            <option key={cat} value={cat}>
                              {meta.emoji} {cat}
                            </option>
                          )
                        })}
                      </select>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={budgetLimitAmount}
                        onChange={(e) => setBudgetLimitAmount(e.target.value)}
                        placeholder={`Budget limit (${sym})`}
                        aria-label="Budget limit amount"
                        className="w-full min-w-0 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-[#1f2937] outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        className="flex-1 bg-[#133326] text-[#a3e635] rounded-xl py-2 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <Save size={13} />{' '}
                        {Number(categoryBudgets[budgetLimitCategory] || 0) > 0
                          ? 'Update Limit'
                          : 'Set Limit'}
                      </button>
                      {Number(categoryBudgets[budgetLimitCategory] || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleClearSingleCategoryBudget(budgetLimitCategory)
                          }
                          className="bg-white border border-gray-200 text-red-600 rounded-xl py-2 px-3 text-xs font-medium whitespace-nowrap"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </form>

                  {Array.from(
                    new Set([...CATEGORIES, ...Object.keys(categoryBudgets)])
                  ).map((category) => {
                    const limit = toNonNegativeNumber(
                      roundCurrency(categoryBudgets[category] || 0, 0)
                    )
                    const spent = toNonNegativeNumber(
                      roundCurrency(categorySpending[category] || 0, 0)
                    )
                    const remaining = roundCurrency(limit - spent)
                    const overAmount = roundCurrency(spent - limit)
                    const isOver = limit > 0 && overAmount > 0
                    const rawPct =
                      limit > 0 ? Math.round((spent / limit) * 100) : 0
                    const barWidth =
                      limit > 0 ? Math.min(100, Math.max(0, (spent / limit) * 100)) : 0
                    const meta = CATEGORY_META[category] || CATEGORY_META.Other
                    const hasDraft = categoryBudgetDrafts[category] !== undefined

                    return (
                      <div key={category} className="space-y-1.5">
                        <div className="flex justify-between items-center gap-2 flex-wrap">
                          <span className="text-xs font-medium text-[#1f2937] flex items-center gap-1.5">
                            <span>{meta.emoji}</span>
                            <span>{category}</span>
                          </span>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] text-gray-600">
                              {limit > 0
                                ? `${money(spent, sym)} / ${money(limit, sym)} (${rawPct}%)`
                                : `${money(spent, sym)} spent · No limit`}
                            </span>
                            {limit > 0 && (
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  isOver
                                    ? 'bg-red-50 text-red-600'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {isOver
                                  ? `Over: ${money(remaining, sym)}`
                                  : `Left: ${money(remaining, sym)}`}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="h-2 rounded-full bg-[#f3f5f4] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isOver || rawPct >= 100 ? 'bg-red-500' : 'bg-[#a3e635]'
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="any"
                            value={
                              categoryBudgetDrafts[category] ??
                              (limit > 0 ? String(limit) : '')
                            }
                            onChange={(e) => {
                              const val = e.target.value
                              setCategoryBudgetDrafts((prev) => ({
                                ...prev,
                                [category]: val,
                              }))
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                handleSaveSingleCategoryBudget(category)
                              }
                            }}
                            placeholder={`Set monthly limit (${sym})`}
                            className="flex-1 min-w-[140px] bg-[#f3f5f4] rounded-xl px-3 py-2 text-sm outline-none"
                          />
                          {hasDraft && (
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveSingleCategoryBudget(category)
                              }
                              className="bg-[#133326] text-[#a3e635] px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                            >
                              Save
                            </button>
                          )}
                          {limit > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleClearSingleCategoryBudget(category)
                              }
                              className="bg-[#f3f5f4] hover:bg-red-50 text-red-600 px-2.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}

                  <div className="border-t border-gray-100 pt-3 flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <span className="text-xs font-medium text-[#1f2937] block">
                        Total monthly budget
                      </span>
                      <span className="text-sm font-semibold text-[#1f2937]">
                        {money(
                          Object.keys(categoryBudgetDrafts).length > 0
                            ? roundCurrency(
                                Array.from(
                                  new Set([
                                    ...CATEGORIES,
                                    ...Object.keys(categoryBudgets),
                                  ])
                                ).reduce((sum, cat) => {
                                  const raw =
                                    categoryBudgetDrafts[cat] ??
                                    categoryBudgets[cat] ??
                                    0
                                  return (
                                    sum +
                                    toNonNegativeNumber(roundCurrency(raw, 0))
                                  )
                                }, 0)
                              )
                            : totalBudget,
                          sym
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveCategoryBudgets}
                      disabled={Object.keys(categoryBudgetDrafts).length === 0}
                      className="bg-[#133326] text-[#a3e635] disabled:opacity-45 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Save size={13} /> Save Budgets
                    </button>
                  </div>
                </section>
              )}

              {monthlyTab === 'Net Worth' && (
                <section className="space-y-3">
                  <div className="bg-[#a3e635] text-[#133326] rounded-3xl p-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium">Estimated net worth</p>
                      <span className="bg-[#133326] text-[#a3e635] text-[10px] font-medium px-2.5 py-0.5 rounded-full">
                        EMIs: {money(totalMonthlyEmi, sym)}/mo
                      </span>
                    </div>
                    <h2 className="text-3xl font-semibold mt-1">
                      {money(netWorth, sym)}
                    </h2>
                    <div className="grid grid-cols-2 gap-2 mt-4">
                      <div className="bg-white/85 rounded-2xl p-3">
                        <p className="text-[10px] text-gray-600">
                          Assets + Vaults
                        </p>
                        <p className="font-semibold text-sm">
                          {money(totalAssets + totalSavedAllVaults, sym)}
                        </p>
                      </div>
                      <div className="bg-white/85 rounded-2xl p-3">
                        <p className="text-[10px] text-gray-600">
                          Loans &amp; EMIs
                        </p>
                        <p className="font-semibold text-sm">
                          {money(loanDebt, sym)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="bg-[#f3f5f4] border border-gray-200 rounded-2xl p-3.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-[#1f2937]">
                          Loans &amp; EMIs
                        </p>
                        <p className="text-[11px] text-gray-500">
                          Remaining: {money(loanDebt, sym)} · EMI:{' '}
                          {money(totalMonthlyEmi, sym)}/mo
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!showAddLoan) setNewLoanKind('loan')
                          setShowAddLoan(!showAddLoan)
                        }}
                        className="bg-[#133326] text-[#a3e635] text-xs font-medium px-3 py-1.5 rounded-xl flex items-center gap-1"
                      >
                        <Plus size={13} /> Add Loan
                      </button>
                    </div>
                    {showAddLoan && renderAddLoanForm()}
                    {loans.map(renderLoanCard)}
                  </div>

                  <FinancialItems
                    title="Assets"
                    items={data.assets || []}
                    symbol={sym}
                    onSave={(items) => setFinancialItems('assets', items)}
                    onInvalid={showNotice}
                  />
                </section>
              )}

              {monthlyTab === 'Cards & Bills' && (
                <div className="space-y-4">
                  <CreditCardsSection
                    sym={sym}
                    today={today}
                    creditCards={creditCards}
                    onAddCard={addCreditCard}
                    onUpdateCard={updateCreditCard}
                    onPayCard={payCreditCard}
                    onDeleteCard={deleteCreditCard}
                    onNotice={showNotice}
                  />
                  <div className="bg-[#f3f5f4] border border-gray-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#1f2937]">
                        Utility Bills, EMIs &amp; Recharges
                      </p>
                      <p className="text-[11px] text-gray-500">
                        Manage Mobile, DTH, Wi-Fi recharges &amp; utility bills under Loans
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMonthlyTab('Loans')}
                      className="bg-[#133326] text-[#a3e635] text-xs font-semibold px-3 py-1.5 rounded-xl shrink-0"
                    >
                      Open Bills
                    </button>
                  </div>
                </div>
              )}

              {monthlyTab === 'Friends' && (
                <FriendsAndInterestSection
                  sym={sym}
                  today={today}
                  friendDebts={friendDebts}
                  friendLoans={friendLoans}
                  interestLendings={interestLendings}
                  interestReceipts={interestReceipts}
                  onAddFriendDebt={addFriendDebt}
                  onUpdateFriendDebt={updateFriendDebt}
                  onPayFriendDebt={payFriendDebt}
                  onDeleteFriendDebt={deleteFriendDebt}
                  onAddFriendLoan={addFriendLoan}
                  onUpdateFriendLoan={updateFriendLoan}
                  onReceiveFriendLoan={receiveFriendLoan}
                  onDeleteFriendLoan={deleteFriendLoan}
                  onAddInterestLending={addInterestLending}
                  onSettleInterestPrincipal={settleInterestPrincipal}
                  onDeleteInterestLending={deleteInterestLending}
                  onAddInterestReceipt={addInterestReceipt}
                  onDeleteInterestReceipt={deleteInterestReceipt}
                  onNotice={showNotice}
                />
              )}

              {monthlyTab === 'Close First' && (
                <CloseFirstSection
                  sym={sym}
                  today={today}
                  creditCards={creditCards}
                  loans={loans}
                  onGoToCards={() => setMonthlyTab('Cards & Bills')}
                  onGoToLoans={() => setMonthlyTab('Loans')}
                />
              )}
            </main>
          )}

          {/* LOAN & DUE CALENDAR TAB */}
          {topTab === 'Calendar' && (
            <LoansCalendarSection
              sym={sym}
              today={today}
              loans={loans}
              bills={bills}
              creditCards={creditCards}
              friendDebts={friendDebts}
              friendLoans={friendLoans}
              onSelectLoanTab={() => {
                setTopTab('Monthly')
                setMonthlyTab('Loans')
              }}
            />
          )}

          {/* HISTORY FOLDER TAB */}
          {topTab === 'History' && (
            <main className="px-4 mt-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-[#1f2937]">
                    History Folder
                  </h2>
                  <p className="text-xs text-gray-500">
                    Daily wages, weekly/monthly salary, spends, vaults &amp;
                    EMIs
                  </p>
                </div>
                <span className="bg-[#133326] text-[#a3e635] text-[11px] font-medium px-3 py-1 rounded-full">
                  {filteredHistory.length} records
                </span>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {['All', 'Income', 'Expenses', 'Goals', 'Loans'].map(
                  (filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setHistoryFilter(filter)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium shrink-0 transition ${
                        historyFilter === filter
                          ? 'bg-[#a3e635] text-[#133326]'
                          : 'bg-[#f3f5f4] text-gray-600'
                      }`}
                    >
                      {filter}
                    </button>
                  )
                )}
              </div>

              <div className="space-y-2">
                {filteredHistory.length === 0 ? (
                  <div className="bg-[#f3f5f4] rounded-3xl p-8 text-center">
                    <FolderClock
                      size={28}
                      className="mx-auto text-gray-400 mb-2"
                    />
                    <p className="text-sm font-medium text-[#1f2937]">
                      No history records yet
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Apply your daily wage, weekly or monthly pay to see your
                      full timeline here.
                    </p>
                  </div>
                ) : (
                  filteredHistory.map((rec) => {
                    const meta =
                      CATEGORY_META[rec.category] || CATEGORY_META.Other
                    return (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between bg-[#f8faf9] border border-gray-100 px-3.5 py-3 rounded-2xl"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-2xl ${meta.bg} flex items-center justify-center text-base shrink-0`}
                          >
                            {meta.emoji}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#1f2937] truncate">
                              {rec.title}
                            </p>
                            <p className="text-[10px] text-gray-500">
                              {rec.subtitle} · {rec.date}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            rec.sign === '+'
                              ? 'text-lime-700'
                              : 'text-[#1f2937]'
                          }`}
                        >
                          {rec.sign}
                          {money(rec.amount, sym)}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            </main>
          )}

          {/* FINANCIAL & APP GUIDANCE TAB */}
          {topTab === 'Guide' && (
            <GuidanceSection onNavigateFeature={handleNavigateFromGuide} />
          )}
        </div>

        {/* FLOATING BOTTOM NAVIGATION (MOBILE ONLY) */}
        <BottomNavPill
          topTab={topTab}
          monthlyTab={monthlyTab}
          onSelectGoals={() => {
            setTopTab('Monthly')
            setMonthlyTab('Goals')
          }}
          onSelectLoans={() => {
            setTopTab('Monthly')
            setMonthlyTab('Loans')
          }}
          onSelectInsights={() => setTopTab('Weekly')}
          onSelectDaily={() => setTopTab('Daily')}
          onOpenCoach={() => setShowCoach(true)}
        />

        {/* TOP PROFILE SLIDE / PAGE */}
        {showProfileSlide && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-start md:items-center justify-center p-2">
            <div className="w-full max-w-[460px] bg-white border border-gray-200 rounded-b-3xl md:rounded-3xl p-5 shadow-2xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <User size={18} className="text-[#133326]" />
                  <h2 className="font-semibold text-base text-[#1f2937]">
                    Profile
                  </h2>
                </div>
                <button
                  onClick={() => setShowProfileSlide(false)}
                  className="w-8 h-8 rounded-full bg-[#f3f5f4] flex items-center justify-center text-[#1f2937]"
                >
                  <X size={17} />
                </button>
              </div>

              <p className="text-xs text-gray-500 bg-[#f8faf9] border border-gray-200/80 rounded-2xl p-3">
                Each user can set their own name and photo. All entries stay
                locally on this device.
              </p>

              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div className="flex flex-col items-center gap-3">
                  <div className="relative">
                    {profileAvatar ? (
                      <img
                        src={profileAvatar}
                        alt={profileNameInput}
                        className="w-24 h-24 rounded-full object-cover border-4 border-[#a3e635]"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-[#133326] text-[#a3e635] flex items-center justify-center text-3xl font-semibold">
                        {(profileNameInput || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#a3e635] text-[#133326] flex items-center justify-center shadow-md border-2 border-white"
                      title="Change profile image"
                    >
                      <Camera size={15} />
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="text-xs font-medium bg-[#f3f5f4] px-3.5 py-1.5 rounded-full text-[#1f2937]"
                    >
                      Upload Photo
                    </button>
                    {profileAvatar && (
                      <button
                        type="button"
                        onClick={() => updateSettings({ profileAvatar: '' })}
                        className="text-xs font-medium bg-red-50 px-3.5 py-1.5 rounded-full text-red-600"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={profileNameInput}
                    onChange={(e) => setProfileNameInput(e.target.value)}
                    placeholder="Enter your name"
                    required
                    className="w-full bg-[#f3f5f4] border border-gray-200 rounded-2xl px-4 py-3 text-sm font-medium text-[#1f2937] outline-none focus:border-[#133326]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#133326] text-[#a3e635] rounded-2xl py-3 text-xs font-semibold"
                >
                  Save Profile
                </button>
              </form>
            </div>
          </div>
        )}

        {/* BACKUP & DATA MODAL */}
        {showBackupModal && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end md:items-center justify-center p-2">
            <div className="w-full max-w-[460px] bg-white border border-gray-200 rounded-t-3xl md:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#a3e635] text-[#133326] flex items-center justify-center shrink-0">
                    <Shield size={19} />
                  </div>
                  <div>
                    <h2 className="font-semibold text-lg text-[#1f2937] leading-tight">
                      Backup &amp; data
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Everything stays on this device. Save a backup file now
                      and then.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowBackupModal(false)
                    setConfirmClearData(false)
                  }}
                  className="w-8 h-8 rounded-full bg-[#f3f5f4] flex items-center justify-center text-[#1f2937]"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="divide-y divide-gray-100 border border-gray-200 rounded-2xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={downloadJsonBackup}
                  className="w-full flex items-center justify-between p-3.5 hover:bg-[#f3f5f4] transition text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Download size={17} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#1f2937]">
                        Download backup
                      </p>
                      <p className="text-xs text-gray-500">
                        A .json file with all your data
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={17} className="text-gray-400" />
                </button>

                <button
                  type="button"
                  onClick={exportExcel}
                  className="w-full flex items-center justify-between p-3.5 hover:bg-[#f3f5f4] transition text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-lime-100 text-lime-700 flex items-center justify-center shrink-0">
                      <FileSpreadsheet size={17} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#1f2937]">
                        Export to Excel
                      </p>
                      <p className="text-xs text-gray-500">
                        A .xlsx file with every entry, totals and a monthly
                        summary
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={17} className="text-gray-400" />
                </button>

                <button
                  type="button"
                  onClick={exportCsv}
                  className="w-full flex items-center justify-between p-3.5 hover:bg-[#f3f5f4] transition text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                      <FileText size={17} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#1f2937]">
                        Export as CSV
                      </p>
                      <p className="text-xs text-gray-500">
                        Every income and spend line in one sheet, for tax or an
                        accountant
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={17} className="text-gray-400" />
                </button>

                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="w-full flex items-center justify-between p-3.5 hover:bg-[#f3f5f4] transition text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                      <Upload size={17} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#1f2937]">
                        Restore from backup
                      </p>
                      <p className="text-xs text-gray-500">
                        Replaces the data on this device
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={17} className="text-gray-400" />
                </button>

                <button
                  type="button"
                  onClick={handleLoadSampleData}
                  className="w-full flex items-center justify-between p-3.5 hover:bg-[#f3f5f4] transition text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                      <Sparkles size={17} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#1f2937]">
                        Load sample data
                      </p>
                      <p className="text-xs text-gray-500">
                        Try the app with two weeks of example numbers
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={17} className="text-gray-400" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowBackupModal(false)
                    setShowTourModal(true)
                  }}
                  className="w-full flex items-center justify-between p-3.5 hover:bg-[#f3f5f4] transition text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <RotateCcw size={17} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#1f2937]">
                        Replay tour
                      </p>
                      <p className="text-xs text-gray-500">
                        A quick walk through the app
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={17} className="text-gray-400" />
                </button>

                {!confirmClearData ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearData(true)}
                    className="w-full flex items-center justify-between p-3.5 hover:bg-red-50/60 transition text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                        <Trash2 size={17} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-red-600">
                          Clear all data
                        </p>
                        <p className="text-xs text-gray-500">
                          Start fresh. This can&apos;t be undone
                        </p>
                      </div>
                    </div>
                    <ChevronRight size={17} className="text-gray-400" />
                  </button>
                ) : (
                  <div className="p-3.5 bg-red-50 space-y-2.5">
                    <p className="text-xs font-medium text-red-700">
                      Are you sure? Download a JSON backup first if you want
                      to keep your records.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleClearAllData}
                        className="flex-1 bg-red-600 text-white py-2 rounded-xl text-xs font-medium"
                      >
                        Yes, clear everything
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearData(false)}
                        className="flex-1 bg-white text-[#1f2937] py-2 rounded-xl text-xs font-medium border border-gray-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <input
                ref={importRef}
                type="file"
                accept=".json,application/json"
                onChange={importBackup}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => {
                  setShowBackupModal(false)
                  setConfirmClearData(false)
                }}
                className="w-full bg-[#f3f5f4] text-[#1f2937] rounded-2xl py-3 text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* REPLAY TOUR MODAL */}
        {showTourModal && (
          <Modal title="Quick App Tour" onClose={() => setShowTourModal(false)}>
            <div className="space-y-3 text-xs text-gray-600">
              <div className="bg-[#f3f5f4] p-3.5 rounded-2xl">
                <p className="font-medium text-[#1f2937] mb-1">
                  1. Daily Wage, Weekly &amp; Monthly Payday Splitter
                </p>
                <p>
                  Tap Payday planner and switch between Daily (₹1,000), Weekly
                  (₹6,000), or Monthly (₹45,000) to divide your income into
                  Needs, Wants, and Savings automatically.
                </p>
              </div>
              <div className="bg-[#f3f5f4] p-3.5 rounded-2xl">
                <p className="font-medium text-[#1f2937] mb-1">
                  2. Weekly Insights &amp; Category Highlights
                </p>
                <p>
                  Open the Weekly / Insights tab and tap any category to see
                  every individual spend entry and sparkline wave.
                </p>
              </div>
              <div className="bg-[#f3f5f4] p-3.5 rounded-2xl">
                <p className="font-medium text-[#1f2937] mb-1">
                  3. History Folder &amp; Backups
                </p>
                <p>
                  Open the History tab anytime to see every transaction since
                  your pay was credited, or export Excel, CSV, and JSON backups.
                </p>
              </div>
              <button
                onClick={() => setShowTourModal(false)}
                className="w-full bg-[#133326] text-[#a3e635] py-3 rounded-xl font-medium"
              >
                Got it
              </button>
            </div>
          </Modal>
        )}

        {/* 3-IN-1 PAYDAY PLANNER MODAL */}
        {showPayday && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end md:items-center justify-center p-2">
            <div className="w-full max-w-[460px] bg-white border border-gray-200 rounded-t-3xl md:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[#a3e635] text-[#133326] flex items-center justify-center">
                    <Banknote size={18} />
                  </div>
                  <div>
                    <h2 className="font-semibold text-lg text-[#1f2937] leading-tight">
                      Payday ({modalPayFrequency})
                    </h2>
                    <p className="text-xs text-gray-500">
                      Split your {modalPayFrequency.toLowerCase()} income into Needs,
                      Wants &amp; Savings.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPayday(false)}
                  className="w-8 h-8 rounded-full bg-[#f3f5f4] flex items-center justify-center text-[#1f2937]"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="bg-[#f3f5f4] p-1 rounded-full grid grid-cols-3 border border-gray-200">
                {[
                  { id: 'Daily', label: 'Daily Wage' },
                  { id: 'Weekly', label: 'Weekly' },
                  { id: 'Monthly', label: 'Monthly' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSwitchModalFrequency(item.id)}
                    className={`py-2 rounded-full text-xs font-medium transition ${
                      modalPayFrequency === item.id
                        ? 'bg-[#133326] text-[#a3e635]'
                        : 'text-gray-600'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handlePayday} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#1f2937] mb-1.5">
                    {modalPayFrequency === 'Daily'
                      ? `Today's daily wage (${sym})`
                      : modalPayFrequency === 'Weekly'
                      ? `This week's salary (${sym})`
                      : `Monthly salary (${sym})`}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="any"
                    value={paydayAmount}
                    onChange={(e) => handlePaydayAmountChange(e.target.value)}
                    placeholder={`Enter amount (${sym})`}
                    className="w-full bg-[#f3f5f4] border-2 border-[#a3e635] rounded-2xl px-4 py-3 text-lg font-semibold text-[#1f2937] outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowPaySplit(!showPaySplit)}
                      className={`w-11 h-6 rounded-full p-0.5 transition ${
                        showPaySplit ? 'bg-[#133326]' : 'bg-gray-300'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full transition-transform ${
                          showPaySplit
                            ? 'translate-x-5 bg-[#a3e635]'
                            : 'translate-x-0 bg-white'
                        }`}
                      />
                    </button>
                    <div>
                      <p className="text-xs font-medium text-[#1f2937]">
                        Show my pay split
                      </p>
                      <p className="text-[10px] text-gray-500">
                        {ratios.needs}% needs · {ratios.wants}% wants ·{' '}
                        {ratios.savings}% savings
                        {(ratios.mom || 0) > 0 ? ` · ${ratios.mom}% mom` : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const nextOpen = !customizeSplit
                      setCustomizeSplit(nextOpen)
                      if (nextOpen && !showPaySplit) setShowPaySplit(true)
                    }}
                    className={`border px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1 transition ${
                      customizeSplit
                        ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                        : 'bg-[#f3f5f4] border-gray-200 text-[#1f2937]'
                    }`}
                  >
                    <SlidersHorizontal size={12} /> Customize
                  </button>
                </div>

                {showPaySplit && (
                  <>
                    {(() => {
                      const barScale = Math.max(100, ratiosTotal || 100)
                      const splitCards = [
                        {
                          key: 'needs',
                          title:
                            modalPayFrequency === 'Daily'
                              ? "Today's Spend Limit"
                              : 'Needs',
                          subtitle: 'Food, travel, bills, EMI',
                          value: needsValue,
                          iconBg: 'bg-[#a3e635] text-[#133326]',
                          Icon: Home,
                          isDarkCard: false,
                        },
                        {
                          key: 'wants',
                          title:
                            modalPayFrequency === 'Daily'
                              ? 'EMI & Bill Reserve'
                              : 'Wants',
                          subtitle:
                            modalPayFrequency === 'Daily'
                              ? `Keep aside for ${money(
                                  totalMonthlyEmi,
                                  sym
                                )}/mo EMI`
                              : 'Fun and lifestyle',
                          value: wantsValue,
                          iconBg: 'bg-amber-400 text-[#133326]',
                          Icon: Clapperboard,
                          isDarkCard: false,
                        },
                        {
                          key: 'savings',
                          title: 'Savings',
                          subtitle: 'Emergency fund, goals & gold',
                          value: savingsValue,
                          iconBg: 'bg-[#a3e635] text-[#133326]',
                          Icon: PiggyBank,
                          isDarkCard: true,
                        },
                        {
                          key: 'mom',
                          title: 'Mom (Home)',
                          subtitle: 'Send home / family support',
                          value: momValue,
                          iconBg: 'bg-rose-100 text-rose-700',
                          Icon: Heart,
                          isDarkCard: false,
                        },
                      ]

                      return (
                        <>
                          <div className="flex gap-1.5 h-2 w-full">
                            <div
                              className="bg-[#a3e635] rounded-full transition-all"
                              style={{
                                width: `${(ratios.needs / barScale) * 100}%`,
                              }}
                            />
                            <div
                              className="bg-amber-400 rounded-full transition-all"
                              style={{
                                width: `${(ratios.wants / barScale) * 100}%`,
                              }}
                            />
                            <div
                              className="bg-[#133326] rounded-full transition-all"
                              style={{
                                width: `${(ratios.savings / barScale) * 100}%`,
                              }}
                            />
                            {(ratios.mom || 0) > 0 && (
                              <div
                                className="bg-rose-400 rounded-full transition-all"
                                style={{
                                  width: `${((ratios.mom || 0) / barScale) * 100}%`,
                                }}
                              />
                            )}
                          </div>

                          {customizeSplit && (
                            <div className="bg-[#f3f5f4] rounded-2xl p-3 space-y-2.5 border border-gray-200">
                              {splitCards.map((item) => (
                                <div key={item.key} className="space-y-1">
                                  <div className="flex justify-between items-center text-xs font-medium">
                                    <span>{item.title} %</span>
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        max="100"
                                        step="any"
                                        value={ratioInputs[item.key]}
                                        onChange={(e) =>
                                          handleRatioSliderChange(
                                            item.key,
                                            e.target.value,
                                            true
                                          )
                                        }
                                        onBlur={() =>
                                          syncRatioStrings(ratios)
                                        }
                                        aria-label={`${item.title} percentage`}
                                        className="w-16 bg-white border border-gray-200 rounded-lg px-2 py-0.5 text-right text-xs font-semibold text-[#1f2937] outline-none focus:border-[#133326]"
                                      />
                                      <span>%</span>
                                    </div>
                                  </div>
                                  <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={ratios[item.key]}
                                    onChange={(e) =>
                                      handleRatioSliderChange(
                                        item.key,
                                        e.target.value
                                      )
                                    }
                                    className="w-full accent-[#133326]"
                                  />
                                </div>
                              ))}
                              <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                                <p
                                  className={`text-[11px] font-medium ${
                                    isSplitBalanced
                                      ? 'text-lime-700'
                                      : 'text-red-600'
                                  }`}
                                >
                                  Total: {ratiosTotal}% (
                                  {money(sumSplitValues, sym)} /{' '}
                                  {money(rawPayAmount, sym)})
                                </p>
                                {!isSplitBalanced && (
                                  <button
                                    type="button"
                                    onClick={handleBalanceTo100}
                                    className="text-[10px] font-semibold bg-[#133326] text-[#a3e635] px-2.5 py-1 rounded-full"
                                  >
                                    Balance to 100%
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="space-y-2.5 pt-1">
                            {splitCards.map((card) => {
                              const CardIcon = card.Icon
                              return (
                                <div
                                  key={card.key}
                                  className={`flex items-center justify-between gap-2.5 p-3.5 rounded-2xl ${
                                    card.isDarkCard
                                      ? 'bg-[#133326] text-white'
                                      : 'bg-[#f3f5f4]'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${card.iconBg}`}
                                    >
                                      <CardIcon size={17} />
                                    </div>
                                    <div className="min-w-0">
                                      <p
                                        className={`text-sm font-medium truncate ${
                                          card.isDarkCard
                                            ? 'text-white'
                                            : 'text-[#1f2937]'
                                        }`}
                                      >
                                        {card.title} · {ratios[card.key]}%
                                      </p>
                                      <p
                                        className={`text-[11px] truncate ${
                                          card.isDarkCard
                                            ? 'text-emerald-200/75'
                                            : 'text-gray-500'
                                        }`}
                                      >
                                        {card.subtitle}
                                      </p>
                                      <p
                                        className={`text-[10px] font-medium mt-0.5 truncate ${
                                          card.isDarkCard
                                            ? 'text-[#a3e635]'
                                            : 'text-emerald-700'
                                        }`}
                                      >
                                        Set: {money(card.value, sym)} · Deducted: -
                                        {money(
                                          modalSectionDeductions[card.key] || 0,
                                          sym
                                        )}{' '}
                                        · Left:{' '}
                                        {money(
                                          (Number(card.value) || 0) -
                                            (modalSectionDeductions[card.key] ||
                                              0),
                                          sym
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  {customizeSplit ? (
                                    <div className="flex items-center gap-1 shrink-0">
                                      <span
                                        className={`text-xs font-medium ${
                                          card.isDarkCard
                                            ? 'text-[#a3e635]'
                                            : 'text-gray-500'
                                        }`}
                                      >
                                        {sym}
                                      </span>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="any"
                                        value={splitInputs[card.key]}
                                        placeholder="0"
                                        onChange={(e) =>
                                          handleSplitAmountChange(
                                            card.key,
                                            e.target.value
                                          )
                                        }
                                        onBlur={() => {
                                          if (
                                            splitInputs[card.key].trim() ===
                                              '' ||
                                            (rawPayAmount > 0 &&
                                              Number(splitInputs[card.key]) >
                                                rawPayAmount)
                                          ) {
                                            setSplitInputs((prev) => ({
                                              ...prev,
                                              [card.key]:
                                                card.value > 0
                                                  ? String(card.value)
                                                  : '',
                                            }))
                                          }
                                        }}
                                        aria-label={`${card.title} amount`}
                                        className={`w-24 rounded-xl px-2.5 py-1.5 text-right text-sm font-semibold outline-none border ${
                                          card.isDarkCard
                                            ? 'bg-white/15 border-white/25 text-[#a3e635] focus:border-[#a3e635]'
                                            : 'bg-white border-gray-200 text-[#1f2937] focus:border-[#133326]'
                                        }`}
                                      />
                                    </div>
                                  ) : (
                                    <p
                                      className={`text-base font-semibold shrink-0 ${
                                        card.isDarkCard
                                          ? 'text-[#a3e635]'
                                          : 'text-[#1f2937]'
                                      }`}
                                    >
                                      {money(card.value, sym)}
                                    </p>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </>
                      )
                    })()}
                  </>
                )}

                {modalPayFrequency === 'Daily' && (
                  <label className="flex items-center justify-between text-[11px] font-medium text-[#1f2937] bg-[#a3e635]/25 border border-[#a3e635] px-3 py-2.5 rounded-xl cursor-pointer">
                    <span>
                      Set {money(needsValue, sym)} as today&apos;s Daily
                      Spending Limit
                    </span>
                    <input
                      type="checkbox"
                      checked={setNeedsAsDailyBudget}
                      onChange={(e) =>
                        setSetNeedsAsDailyBudget(e.target.checked)
                      }
                      className="accent-[#133326] w-4 h-4"
                    />
                  </label>
                )}

                <div className="pt-2 border-t border-gray-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-[#1f2937]">
                        {modalPayFrequency} Emergency Fund &amp; Goals split
                      </p>
                      <p className="text-[10px] text-gray-500">
                        {modalPayFrequency === 'Daily'
                          ? 'Auto-scaled daily portion (Monthly ÷ 30)'
                          : modalPayFrequency === 'Weekly'
                          ? 'Auto-scaled weekly portion (Monthly ÷ 4)'
                          : 'Edit monthly deposit amounts below'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPaydayGoalForm(!showPaydayGoalForm)}
                      className="text-[11px] font-medium text-lime-700 flex items-center gap-0.5"
                    >
                      <Plus size={13} /> Add Goal
                    </button>
                  </div>

                  {showPaydayGoalForm && (
                    <div className="bg-[#f3f5f4] p-2.5 rounded-2xl space-y-2">
                      <input
                        value={paydayGoalName}
                        onChange={(e) => setPaydayGoalName(e.target.value)}
                        placeholder="Goal name (e.g., Goa trip, Gold)"
                        className="w-full bg-white rounded-xl px-3 py-2 text-xs outline-none"
                      />
                      <div className="flex gap-2">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          value={paydayGoalMonthly}
                          onChange={(e) => setPaydayGoalMonthly(e.target.value)}
                          placeholder={`${modalPayFrequency} ${sym}`}
                          className="flex-1 bg-white rounded-xl px-3 py-2 text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddPaydayGoal}
                          className="bg-[#133326] text-[#a3e635] px-3.5 py-2 rounded-xl text-xs font-medium"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {allGoals.map((goal) => {
                      const isEmerg = goal.id === emergencyGoal?.id
                      const scaledVal = getScaledGoalContribution(
                        goal,
                        modalPayFrequency
                      )
                      return (
                        <div
                          key={goal.id}
                          className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl ${
                            isEmerg
                              ? 'bg-[#a3e635]/25 border border-[#a3e635]'
                              : 'bg-[#f3f5f4]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-sm shrink-0 shadow-2xs">
                              {isEmerg ? '🛡️' : '🪙'}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#1f2937] truncate">
                                {goal.name}
                              </p>
                              <p className="text-[10px] text-gray-500">
                                Balance: {money(goal.saved, sym)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-xs text-gray-500">{sym}</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              value={
                                paydayGoalDrafts[goal.id] ??
                                (scaledVal > 0 ? String(scaledVal) : '')
                              }
                              placeholder="0"
                              onChange={(e) => {
                                const rawVal = e.target.value
                                setPaydayGoalDrafts((prev) => ({
                                  ...prev,
                                  [goal.id]: rawVal,
                                }))
                              }}
                              className="w-20 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-right text-xs font-semibold text-[#1f2937] outline-none"
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex justify-between items-center text-[11px] px-2">
                    <span className="text-gray-500">
                      Total planned {modalPayFrequency.toLowerCase()} deposits:
                    </span>
                    <span
                      className={`font-medium ${
                        unallocatedSavings >= 0
                          ? 'text-lime-700'
                          : 'text-amber-600'
                      }`}
                    >
                      {money(totalScaledGoalsDeposit, sym)} /{' '}
                      {money(savingsValue, sym)}
                    </span>
                  </div>

                  <label className="flex items-center justify-between text-[11px] font-medium text-[#1f2937] bg-[#f3f5f4] px-3 py-2.5 rounded-xl cursor-pointer">
                    <span>
                      Deposit {money(totalScaledGoalsDeposit, sym)} into
                      Emergency Fund &amp; Goals now
                    </span>
                    <input
                      type="checkbox"
                      checked={applyGoalsOnPayday}
                      onChange={(e) => setApplyGoalsOnPayday(e.target.checked)}
                      className="accent-[#133326] w-4 h-4"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPayday(false)}
                    className="bg-[#f3f5f4] text-[#1f2937] rounded-2xl py-3 px-2 text-[11px] sm:text-xs font-medium whitespace-nowrap"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveSplitOnly}
                    className="bg-[#133326] text-[#a3e635] rounded-2xl py-3 px-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap"
                  >
                    Save Split
                  </button>
                  <button
                    type="submit"
                    className="bg-[#a3e635] active:bg-[#95d62b] text-[#133326] rounded-2xl py-3 px-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap flex items-center justify-center gap-1"
                  >
                    <Check size={14} /> Apply
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ADD INCENTIVE OR BONUS MODAL */}
        {showBonusModal && (() => {
          const parsedBonusAmt = toNonNegativeNumber(
            roundCurrency(bonusAmount || 0, 0)
          )
          const previewNeeds = roundCurrency(
            (parsedBonusAmt * bonusSplitRatios.needs) / 100
          )
          const previewWants = roundCurrency(
            (parsedBonusAmt * bonusSplitRatios.wants) / 100
          )
          const previewMom = roundCurrency(
            (parsedBonusAmt * (bonusSplitRatios.mom || 0)) / 100
          )
          const previewSavings = roundCurrency(
            Math.max(0, parsedBonusAmt - previewNeeds - previewWants - previewMom)
          )
          const bonusRatioSum = roundCurrency(
            bonusSplitRatios.needs +
              bonusSplitRatios.wants +
              bonusSplitRatios.savings +
              (bonusSplitRatios.mom || 0)
          )
          const isBonusRatioBalanced = Math.abs(bonusRatioSum - 100) <= 0.05

          return (
            <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end md:items-center justify-center p-2">
              <div className="w-full max-w-[460px] bg-white border border-gray-200 rounded-t-3xl md:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#a3e635] text-[#133326] flex items-center justify-center shrink-0">
                      <Sparkles size={18} />
                    </div>
                    <div>
                      <h2 className="font-semibold text-lg text-[#1f2937] leading-tight">
                        Add incentive or bonus
                      </h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Extra money on top of your pay. It&apos;s added to that
                        month&apos;s income.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBonusModal(false)}
                    aria-label="Close bonus modal"
                    className="w-8 h-8 rounded-full bg-[#f3f5f4] flex items-center justify-center text-[#1f2937] shrink-0"
                  >
                    <X size={17} />
                  </button>
                </div>

                <form onSubmit={handleSubmitBonus} className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-[#1f2937] mb-1.5">
                      What is it?
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {INCENTIVE_CATEGORIES.map((cat) => {
                        const active = bonusCategory === cat
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setBonusCategory(cat)}
                            className={`py-2 px-2 rounded-xl text-xs font-semibold border transition truncate ${
                              active
                                ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                                : 'bg-[#f3f5f4] text-[#1f2937] border-gray-200 hover:border-[#133326]/40'
                            }`}
                          >
                            {cat}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="bonus-amount-input"
                      className="block text-xs font-medium text-[#1f2937] mb-1.5"
                    >
                      Amount ({sym})
                    </label>
                    <input
                      id="bonus-amount-input"
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="any"
                      value={bonusAmount}
                      onChange={(e) => setBonusAmount(e.target.value)}
                      placeholder="0"
                      required
                      className="w-full bg-[#f3f5f4] border-2 border-[#a3e635] rounded-2xl px-4 py-3 text-lg font-semibold text-[#1f2937] outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="bonus-note-input"
                        className="block text-xs font-medium text-[#1f2937] mb-1"
                      >
                        Note (optional)
                      </label>
                      <input
                        id="bonus-note-input"
                        type="text"
                        value={bonusNote}
                        onChange={(e) => setBonusNote(e.target.value)}
                        placeholder="e.g., Target bonus, shift"
                        maxLength={200}
                        className="w-full bg-[#f3f5f4] border border-gray-200 rounded-xl px-3 py-2.5 text-xs text-[#1f2937] outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="bonus-date-input"
                        className="block text-xs font-medium text-[#1f2937] mb-1"
                      >
                        Date ({monthLabel(getMonth(bonusDate || today))})
                      </label>
                      <input
                        id="bonus-date-input"
                        type="date"
                        value={bonusDate}
                        onChange={(e) => setBonusDate(e.target.value)}
                        className="w-full bg-[#f3f5f4] border border-gray-200 rounded-xl px-3 py-2.5 text-xs text-[#1f2937] outline-none"
                      />
                    </div>
                  </div>

                  <div className="bg-[#f3f5f4] border border-gray-200 rounded-2xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#1f2937]">
                          Split it like my pay
                        </p>
                        <p className="text-[10px] text-gray-500">
                          {bonusSplitLikePay
                            ? `Splits across Needs (${bonusSplitRatios.needs}%), Wants (${bonusSplitRatios.wants}%), Savings (${bonusSplitRatios.savings}%)${
                                (bonusSplitRatios.mom || 0) > 0
                                  ? `, Mom (${bonusSplitRatios.mom}%)`
                                  : ''
                              }.`
                            : "Added directly to that month's income without changing buckets."}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={bonusSplitLikePay}
                        onClick={() => setBonusSplitLikePay(!bonusSplitLikePay)}
                        className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${
                          bonusSplitLikePay ? 'bg-[#133326]' : 'bg-gray-300'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full transition-transform ${
                            bonusSplitLikePay
                              ? 'translate-x-5 bg-[#a3e635]'
                              : 'translate-x-0 bg-white'
                          }`}
                        />
                      </button>
                    </div>

                    {bonusSplitLikePay && (
                      <div className="space-y-2.5 pt-2 border-t border-gray-200">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="bg-white p-0.5 rounded-xl grid grid-cols-3 border border-gray-200 text-[10px]">
                            {['Daily', 'Weekly', 'Monthly'].map((freq) => (
                              <button
                                key={freq}
                                type="button"
                                onClick={() => setBonusSplitFreq(freq)}
                                className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                                  bonusSplitFreq === freq
                                    ? 'bg-[#133326] text-[#a3e635]'
                                    : 'text-gray-600'
                                }`}
                              >
                                {freq}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setBonusCustomizeSplit(!bonusCustomizeSplit)
                            }
                            className={`text-[10px] font-semibold px-2.5 py-1 rounded-full border flex items-center gap-1 ${
                              bonusCustomizeSplit
                                ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                                : 'bg-white text-[#1f2937] border-gray-200'
                            }`}
                          >
                            <SlidersHorizontal size={11} /> Customize %
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
                          <div className="bg-white rounded-xl p-2 border border-gray-200">
                            <p className="text-[10px] text-gray-500">
                              Needs ({bonusSplitRatios.needs}%)
                            </p>
                            <p className="text-xs font-semibold text-[#1f2937]">
                              +{money(previewNeeds, sym)}
                            </p>
                          </div>
                          <div className="bg-white rounded-xl p-2 border border-gray-200">
                            <p className="text-[10px] text-gray-500">
                              Wants ({bonusSplitRatios.wants}%)
                            </p>
                            <p className="text-xs font-semibold text-[#1f2937]">
                              +{money(previewWants, sym)}
                            </p>
                          </div>
                          <div className="bg-[#133326] rounded-xl p-2 text-white">
                            <p className="text-[10px] text-emerald-200/80">
                              Savings ({bonusSplitRatios.savings}%)
                            </p>
                            <p className="text-xs font-semibold text-[#a3e635]">
                              +{money(previewSavings, sym)}
                            </p>
                          </div>
                          <div className="bg-rose-50 rounded-xl p-2 border border-rose-200">
                            <p className="text-[10px] text-rose-700">
                              Mom ({bonusSplitRatios.mom || 0}%)
                            </p>
                            <p className="text-xs font-semibold text-rose-700">
                              +{money(previewMom, sym)}
                            </p>
                          </div>
                        </div>

                        {bonusCustomizeSplit && (
                          <div className="bg-white rounded-xl p-2.5 space-y-2 border border-gray-200">
                            {[
                              { key: 'needs', label: 'Needs %' },
                              { key: 'wants', label: 'Wants %' },
                              { key: 'savings', label: 'Savings %' },
                              { key: 'mom', label: 'Mom (Home) %' },
                            ].map((item) => (
                              <div key={item.key} className="space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-medium">
                                  <span>{item.label}</span>
                                  <span>{bonusSplitRatios[item.key] || 0}%</span>
                                </div>
                                <input
                                  type="range"
                                  min="0"
                                  max="100"
                                  value={bonusSplitRatios[item.key] || 0}
                                  onChange={(e) =>
                                    handleBonusRatioChange(
                                      item.key,
                                      e.target.value
                                    )
                                  }
                                  className="w-full accent-[#133326]"
                                />
                              </div>
                            ))}
                            <div className="flex items-center justify-between text-[10px] pt-0.5">
                              <span
                                className={
                                  isBonusRatioBalanced
                                    ? 'text-lime-700 font-semibold'
                                    : 'text-red-600 font-semibold'
                                }
                              >
                                Total: {bonusRatioSum}%
                              </span>
                              {!isBonusRatioBalanced && (
                                <button
                                  type="button"
                                  onClick={handleBalanceBonusRatios}
                                  className="bg-[#133326] text-[#a3e635] px-2.5 py-0.5 rounded-full font-semibold"
                                >
                                  Balance to 100%
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {pocketPoolStats.enabled && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-200">
                        <div>
                          <p className="text-xs font-medium text-[#1f2937]">
                            Also add to Account Pool
                          </p>
                          <p className="text-[10px] text-gray-500">
                            Off by default; enable to increase Pool balance ({money(pocketPoolStats.balance, sym)})
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={bonusRouteToPool}
                          onClick={() => setBonusRouteToPool(!bonusRouteToPool)}
                          className={`w-11 h-6 rounded-full p-0.5 transition shrink-0 ${
                            bonusRouteToPool ? 'bg-[#133326]' : 'bg-gray-300'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full transition-transform ${
                              bonusRouteToPool
                                ? 'translate-x-5 bg-[#a3e635]'
                                : 'translate-x-0 bg-white'
                            }`}
                          />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowBonusModal(false)}
                      className="col-span-1 bg-[#f3f5f4] text-[#1f2937] rounded-2xl py-3 text-xs font-medium"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      className="col-span-2 bg-[#a3e635] active:bg-[#95d62b] text-[#133326] rounded-2xl py-3 text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Check size={14} /> Add {bonusCategory}
                    </button>
                  </div>
                </form>

                {(incentiveBonuses || []).length > 0 && (
                  <div className="pt-3 border-t border-gray-100 space-y-2">
                    <p className="text-[11px] font-semibold text-gray-500">
                      Logged Incentives &amp; Bonuses ({incentiveBonuses.length})
                    </p>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {incentiveBonuses.map((item) => (
                        <div
                          key={item.id}
                          className="bg-[#f8faf9] border border-gray-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1f2937] truncate">
                              {item.category}
                              {item.note ? ` · ${item.note}` : ''}
                            </p>
                            <p className="text-[10px] text-gray-500">
                              {formatDate(item.date)}
                              {item.splitLikePay
                                ? ` · Split (${item.splitFreq})`
                                : ' · Added to monthly income'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-xs font-semibold text-lime-700">
                              +{money(item.amount, sym)}
                            </span>
                            <button
                              type="button"
                              onClick={() => deleteIncentiveBonus(item.id)}
                              aria-label={`Delete ${item.category}`}
                              className="p-1 text-gray-400 hover:text-red-600"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        })()}

        {/* OFFLINE AI COACH MODAL */}
        {showCoach && (
          <Modal
            title="💡 Money Master AI Coach"
            onClose={() => setShowCoach(false)}
          >
            <div className="space-y-3">
              <div className="max-h-64 overflow-y-auto space-y-2.5">
                {chatLog.map((message, index) => (
                  <div
                    key={index}
                    className={`rounded-2xl p-3 text-xs leading-relaxed ${
                      message.from === 'user'
                        ? 'bg-[#133326] text-white ml-8'
                        : 'bg-[#f3f5f4] text-[#1f2937] mr-5'
                    }`}
                  >
                    {message.text}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'Daily wage split',
                  'Weekly insights',
                  'Emergency fund',
                  'Loan balance',
                  'Safe to spend',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => askCoach(prompt)}
                    className="bg-[#a3e635]/40 text-[#133326] font-medium rounded-full px-3 py-1.5 text-[10px]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  askCoach()
                }}
                className="flex gap-2"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask your offline coach..."
                  className="flex-1 min-w-0 bg-[#f3f5f4] border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none"
                />
                <button className="bg-[#133326] text-[#a3e635] rounded-xl px-4">
                  <Send size={15} />
                </button>
              </form>
            </div>
          </Modal>
        )}
      </div>
    </div>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end md:items-center justify-center p-2">
      <div className="w-full max-w-[460px] bg-white border border-gray-200 rounded-t-3xl md:rounded-3xl p-5 max-h-[88vh] overflow-y-auto shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-semibold text-base text-[#1f2937]">{title}</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#f3f5f4] flex items-center justify-center text-[#1f2937]"
          >
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function FinancialItems({
  title,
  items,
  symbol,
  onSave,
  onInvalid,
}) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')

  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editAmount, setEditAmount] = useState('')

  const addItem = (event) => {
    event.preventDefault()
    const parsedAmount = roundCurrency(amount, NaN)
    if (
      !name.trim() ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      onInvalid?.(`Enter a valid ${title.toLowerCase()} name and positive amount.`)
      return
    }
    onSave([
      ...items,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: name.trim(),
        amount: parsedAmount,
      },
    ])
    setName('')
    setAmount('')
  }

  const startEdit = (item) => {
    if (editingId === item.id) {
      setEditingId(null)
      return
    }
    setEditName(item.name || '')
    setEditAmount(String(item.amount ?? 0))
    setEditingId(item.id)
  }

  const saveEdit = (event) => {
    event.preventDefault()
    if (!editingId) return
    const nextAmount = roundCurrency(editAmount, NaN)
    if (
      !editName.trim() ||
      !Number.isFinite(nextAmount) ||
      nextAmount < 0
    ) {
      onInvalid?.('Enter valid details before saving.')
      return
    }
    onSave(
      items.map((item) =>
        item.id === editingId
          ? { ...item, name: editName.trim(), amount: nextAmount }
          : item
      )
    )
    setEditingId(null)
  }

  const removeItem = (id) => {
    if (editingId === id) setEditingId(null)
    onSave(items.filter((item) => item.id !== id))
  }

  return (
    <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-[#1f2937]">{title}</h3>
        <span className="text-xs font-semibold text-lime-700">
          {money(
            roundCurrency(
              items.reduce((sum, item) => sum + Number(item.amount || 0), 0)
            ),
            symbol
          )}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-gray-400">
          No {title.toLowerCase()} added yet.
        </p>
      ) : (
        items.map((item) => {
          const bal = roundCurrency(Number(item.amount || 0))

          return (
            <div
              key={item.id}
              className="py-2.5 border-b border-gray-100 last:border-0 space-y-2"
            >
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#1f2937] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs font-semibold text-lime-700">
                    {money(bal, symbol)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label={`Edit ${item.name}`}
                    className="p-1 text-gray-500 hover:text-[#1f2937]"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Delete ${item.name}`}
                    className="p-1 text-gray-400 hover:text-red-600"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {editingId === item.id && (
                <form
                  onSubmit={saveEdit}
                  className="bg-[#f3f5f4] rounded-xl p-2.5 space-y-2"
                >
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Name"
                    className="w-full bg-white rounded-lg p-2 text-xs outline-none"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    placeholder="Amount"
                    className="w-full bg-white rounded-lg p-2 text-xs outline-none"
                  />
                  <div className="flex gap-2">
                    <button className="flex-1 bg-[#133326] text-[#a3e635] rounded-lg py-1.5 text-xs font-medium">
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="flex-1 bg-white rounded-lg py-1.5 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )
        })
      )}

      <form onSubmit={addItem} className="space-y-2 pt-1">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`${title} name`}
          className="w-full bg-[#f3f5f4] rounded-xl p-2.5 text-sm outline-none"
        />
        <input
          type="number"
          inputMode="decimal"
          min="0.01"
          step="any"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount"
          className="w-full bg-[#f3f5f4] rounded-xl p-2.5 text-sm outline-none"
        />
        <button className="w-full bg-[#133326] text-[#a3e635] rounded-xl py-2.5 text-xs font-medium">
          + Add {title.toLowerCase()}
        </button>
      </form>
    </section>
  )
}
