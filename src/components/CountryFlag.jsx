/**
 * Offline-safe inline SVG country/currency flags (zero external network requests).
 */
export function CountryFlag({ iso, className = 'w-6 h-4 rounded-xs object-cover' }) {
  const code = String(iso || '').toLowerCase()

  const flagContent = (() => {
    switch (code) {
      case 'in':
        return (
          <>
            <rect width="24" height="5.34" y="0" fill="#FF9933" />
            <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
            <rect width="24" height="5.34" y="10.66" fill="#138808" />
            <circle cx="12" cy="8" r="1.9" fill="none" stroke="#000080" strokeWidth="0.7" />
          </>
        )
      case 'us':
        return (
          <>
            <rect width="24" height="16" fill="#FFFFFF" />
            <rect width="24" height="2" y="0" fill="#B22234" />
            <rect width="24" height="2" y="4" fill="#B22234" />
            <rect width="24" height="2" y="8" fill="#B22234" />
            <rect width="24" height="2" y="12" fill="#B22234" />
            <rect width="24" height="2" y="14" fill="#B22234" />
            <rect width="10.5" height="8.5" fill="#3C3B6E" />
          </>
        )
      case 'eu':
        return (
          <>
            <rect width="24" height="16" fill="#003399" />
            <circle
              cx="12"
              cy="8"
              r="4.2"
              fill="none"
              stroke="#FFCC00"
              strokeWidth="1.2"
              strokeDasharray="1.1 1.55"
            />
          </>
        )
      case 'gb':
        return (
          <>
            <rect width="24" height="16" fill="#012169" />
            <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="2.8" />
            <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.3" />
            <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="4.2" />
            <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="2.4" />
          </>
        )
      case 'ca':
        return (
          <>
            <rect width="24" height="16" fill="#FFFFFF" />
            <rect width="6" height="16" x="0" fill="#D80621" />
            <rect width="6" height="16" x="18" fill="#D80621" />
            <path
              d="M12 3.5L13 6.2L15.4 5.6L14.2 8.2L15.8 9.2L13 9.7L12.6 12.2H11.4L11 9.7L8.2 9.2L9.8 8.2L8.6 5.6L11 6.2Z"
              fill="#D80621"
            />
          </>
        )
      case 'au':
        return (
          <>
            <rect width="24" height="16" fill="#00008B" />
            <rect width="10" height="7" fill="#012169" />
            <path d="M5 0V7M0 3.5H10" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M5 0V7M0 3.5H10" stroke="#C8102E" strokeWidth="1" />
            <circle cx="17.5" cy="5.5" r="1" fill="#FFFFFF" />
            <circle cx="19.5" cy="9.5" r="0.9" fill="#FFFFFF" />
            <circle cx="15.5" cy="11.5" r="0.9" fill="#FFFFFF" />
            <circle cx="5" cy="12" r="1.4" fill="#FFFFFF" />
          </>
        )
      case 'jp':
        return (
          <>
            <rect width="24" height="16" fill="#FFFFFF" />
            <circle cx="12" cy="8" r="4.3" fill="#BC002D" />
          </>
        )
      case 'ch':
        return (
          <>
            <rect width="24" height="16" fill="#D52B1E" />
            <rect x="10.2" y="3.5" width="3.6" height="9" fill="#FFFFFF" />
            <rect x="7.5" y="6.2" width="9" height="3.6" fill="#FFFFFF" />
          </>
        )
      case 'ae':
        return (
          <>
            <rect width="24" height="5.34" y="0" fill="#00732F" />
            <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
            <rect width="24" height="5.34" y="10.66" fill="#000000" />
            <rect width="6.5" height="16" x="0" fill="#FF0000" />
          </>
        )
      default:
        return <rect width="24" height="16" fill="#133326" />
    }
  })()

  return (
    <svg
      viewBox="0 0 24 16"
      className={className}
      role="img"
      aria-label={code.toUpperCase()}
    >
      {flagContent}
    </svg>
  )
}
