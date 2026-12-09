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

export const money = (amount, symbol) =>
  `${symbol}${toSafeNumber(amount, 0).toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  })}`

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
