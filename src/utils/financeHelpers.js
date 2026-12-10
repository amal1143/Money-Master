export const DEFAULT_DAILY_BUDGET = 1000

const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i

const MAX_AVATAR_DATA_URL_LENGTH = 2 * 1024 * 1024

/**
 * Coerce unknown numeric input to a finite number (or fallback).
 */
export const toSafeNumber = (value, fallback = 0) => {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

/**
 * Coerce unknown numeric input to a finite non-negative number.
 */
export const toNonNegativeNumber = (value, fallback = 0) =>
  Math.max(0, toSafeNumber(value, fallback))

/**
 * Round a currency amount to at most 2 decimal places to prevent binary float drift.
 */
export const roundCurrency = (value, fallback = 0) =>
  Math.round((toSafeNumber(value, fallback) + Number.EPSILON) * 100) / 100

/**
 * Validate that a profile avatar is either empty or a safe raster image data URI.
 */
export const isSafeImageDataUrl = (value) => {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (trimmed === '') return true
  return (
    trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH &&
    SAFE_IMAGE_DATA_URL_RE.test(trimmed)
  )
}

/**
 * Neutralize spreadsheet formula injection characters (=, +, -, @, tab, CR)
 * when exporting user-entered text to CSV or Excel.
 */
export const sanitizeSpreadsheetCell = (value) => {
  const str = String(value ?? '')
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
}

/**
 * Strip prototype-pollution keys from parsed JSON payloads recursively.
 */
export const stripDangerousKeys = (input) => {
  if (Array.isArray(input)) {
    return input.map(stripDangerousKeys)
  }
  if (input !== null && typeof input === 'object') {
    const clean = {}
    for (const [key, val] of Object.entries(input)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue
      }
      clean[key] = stripDangerousKeys(val)
    }
    return clean
  }
  return input
}

export const money = (amount, symbol) => {
  const num = toSafeNumber(amount, 0)
  const abs = Math.abs(num)
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 1e-6
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })
  return `${num < 0 ? '-' : ''}${symbol}${formatted}`
}

export const splitMoneyParts = (amount, symbol) => {
  const num = toSafeNumber(amount, 0)
  const absFormatted = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const [intStr, decStr] = absFormatted.split('.')
  return {
    intPart: `${num < 0 ? '-' : ''}${symbol}${intStr}`,
    decPart: `.${decStr || '00'}`,
  }
}

export const getMonth = (date) => String(date || '').slice(0, 7)

/**
 * Build a clamped YYYY-MM-DD date string for a given year, 1-based month, and day-of-month.
 */
export const getMonthlyDueDate = (year, month, dueDay = 5) => {
  const lastDay = new Date(year, month, 0).getDate()
  const day = Math.min(Math.max(Math.trunc(toSafeNumber(dueDay, 5)) || 1, 1), lastDay)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Extract a valid day-of-month (1-31) from a YYYY-MM-DD date string.
 */
export const extractDueDay = (dateStr, fallback = 5) => {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const parsedDay = Number(dateStr.slice(8, 10))
    if (parsedDay >= 1 && parsedDay <= 31) return parsedDay
  }
  return Math.min(Math.max(Math.trunc(toSafeNumber(fallback, 5)) || 1, 1), 31)
}

/**
 * Compute whole-day difference between two YYYY-MM-DD dates (target - from).
 */
export const getDaysUntilDate = (targetDate, fromDate) => {
  if (!targetDate || !fromDate) return null
  const from = new Date(`${fromDate}T12:00:00`)
  const target = new Date(`${targetDate}T12:00:00`)
  if (Number.isNaN(from.getTime()) || Number.isNaN(target.getTime())) return null
  return Math.round((target.getTime() - from.getTime()) / (1000 * 60 * 60 * 24))
}

/**
 * Add whole calendar days to a YYYY-MM-DD date string safely.
 */
export const addDaysToDate = (dateStr, days) => {
  const parsed = new Date(`${dateStr}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(dateStr || '')
  parsed.setDate(parsed.getDate() + Math.trunc(toSafeNumber(days, 0)))
  const y = parsed.getFullYear()
  const m = String(parsed.getMonth() + 1).padStart(2, '0')
  const d = String(parsed.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const formatDate = (date) => {
  const parsed = new Date(`${date}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(date || '')
  return parsed.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export const monthLabel = (date) => {
  const parsed = new Date(`${date}-01T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(date || '')
  return parsed.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })
}

export const isVaultTransfer = (tx) =>
  Boolean(
    tx?.goalAllocated ||
      tx?.category === 'Emergency Fund' ||
      tx?.category === 'Gold / Savings'
  )
