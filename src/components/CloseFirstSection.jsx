import { useState } from 'react'
import { ArrowRight, CreditCard, Flame, Landmark, Trophy } from 'lucide-react'
import {
  extractDueDay,
  getDaysUntilDate,
  getMonthlyDueDate,
  money,
  roundCurrency,
} from '../utils/financeHelpers'

function getDueSortValue(dueDate, today) {
  if (!dueDate) return 99999
  const diff = getDaysUntilDate(dueDate, today)
  return diff === null ? 99999 : diff
}

/**
 * Dedicated decision helper showing which Credit Card Bill and which Loan to close first.
 */
export function CloseFirstSection({
  sym,
  today,
  creditCards,
  loans,
  onGoToCards,
  onGoToLoans,
}) {
  const [strategy, setStrategy] = useState('cost') // 'cost' | 'snowball' | 'due'
  const [year, month] = String(today).split('-').map(Number)
  const monthKey = String(today).slice(0, 7)

  const unpaidCards = (creditCards || []).filter(
    (c) => Number(c.remainingBill || 0) > 0
  )

  const rankedCards = [...unpaidCards].sort((a, b) => {
    if (strategy === 'snowball') {
      const diff = Number(a.remainingBill || 0) - Number(b.remainingBill || 0)
      if (diff !== 0) return diff
      return Number(b.apr || 0) - Number(a.apr || 0)
    }
    if (strategy === 'due') {
      const dueDiff =
        getDueSortValue(a.dueDate, today) - getDueSortValue(b.dueDate, today)
      if (dueDiff !== 0) return dueDiff
      return Number(b.apr || 0) - Number(a.apr || 0)
    }
    // 'cost': Highest APR first, then highest bill/earliest due
    const aprDiff = Number(b.apr || 0) - Number(a.apr || 0)
    if (aprDiff !== 0) return aprDiff
    const dueDiff =
      getDueSortValue(a.dueDate, today) - getDueSortValue(b.dueDate, today)
    if (dueDiff !== 0) return dueDiff
    return Number(a.remainingBill || 0) - Number(b.remainingBill || 0)
  })

  const activeLoans = (loans || []).filter(
    (loan) => loan.active !== false && Number(loan.remainingBalance || 0) > 0
  )

  const loansWithDue = activeLoans.map((loan) => {
    const dueDate =
      typeof loan.dueDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(loan.dueDate) &&
      loan.dueDate.slice(0, 7) >= monthKey
        ? loan.dueDate
        : year && month
        ? getMonthlyDueDate(year, month, loan.dueDay ?? extractDueDay(loan.dueDate, 5))
        : ''
    const emi = roundCurrency(loan.emiAmount || loan.monthlyEmi || 0)
    const remaining = roundCurrency(loan.remainingBalance || 0)
    return { loan, dueDate, emi, remaining }
  })

  const rankedLoans = [...loansWithDue].sort((a, b) => {
    if (strategy === 'snowball') {
      const diff = a.remaining - b.remaining
      if (diff !== 0) return diff
      return b.emi - a.emi
    }
    if (strategy === 'due') {
      const dueDiff =
        getDueSortValue(a.dueDate, today) - getDueSortValue(b.dueDate, today)
      if (dueDiff !== 0) return dueDiff
      return a.remaining - b.remaining
    }
    // 'cost': highest EMI-to-balance pressure or highest EMI outflow first to free cashflow faster
    const emiDiff = b.emi - a.emi
    if (emiDiff !== 0) return emiDiff
    return a.remaining - b.remaining
  })

  return (
    <div className="space-y-4">
      <section className="bg-[#133326] text-white rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#a3e635] text-[#133326] flex items-center justify-center shrink-0">
            <Trophy size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Which Card Bill / Loan to Close First
            </h3>
            <p className="text-[11px] text-emerald-100/80">
              Smart payoff priority to save interest &amp; free up monthly cashflow
            </p>
          </div>
        </div>

        <div className="bg-white/10 p-1 rounded-full grid grid-cols-3 text-[11px]">
          {[
            { id: 'cost', label: 'Rate / EMI Cost' },
            { id: 'snowball', label: 'Smallest Balance' },
            { id: 'due', label: 'Earliest Due' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStrategy(opt.id)}
              className={`py-1.5 rounded-full font-medium transition ${
                strategy === opt.id
                  ? 'bg-[#a3e635] text-[#133326]'
                  : 'text-emerald-100 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* WHICH CARD BILL TO CLOSE FIRST */}
      <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard size={16} className="text-emerald-700" />
            <h4 className="text-sm font-semibold text-[#1f2937]">
              Credit Card Bill Priority
            </h4>
          </div>
          <button
            type="button"
            onClick={onGoToCards}
            className="text-[11px] font-semibold text-lime-700 flex items-center gap-1"
          >
            Pay Cards <ArrowRight size={12} />
          </button>
        </div>

        {rankedCards.length === 0 ? (
          <p className="text-xs text-gray-500 bg-[#f8faf9] rounded-2xl p-3">
            No unpaid credit card bills right now. Add a card under Cards &amp; Bills to rank it here.
          </p>
        ) : (
          <div className="space-y-2">
            {rankedCards.map((card, index) => {
              const isTop = index === 0
              const days = card.dueDate
                ? getDaysUntilDate(card.dueDate, today)
                : null
              return (
                <div
                  key={card.id}
                  className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${
                    isTop
                      ? 'bg-[#a3e635]/20 border-[#a3e635]'
                      : 'bg-[#f8faf9] border-gray-100'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                          isTop
                            ? 'bg-[#133326] text-[#a3e635]'
                            : 'bg-white text-gray-600 border border-gray-200'
                        }`}
                      >
                        {isTop && <Flame size={10} />} #{index + 1}{' '}
                        {isTop ? 'Close First' : 'Next'}
                      </span>
                      <p className="text-xs font-semibold text-[#1f2937] truncate">
                        {card.name}
                      </p>
                    </div>
                    <p className="text-[11px] text-gray-600 mt-1">
                      {Number(card.apr || 0) > 0
                        ? `APR ${card.apr}%`
                        : '0% APR recorded'}
                      {card.dueDate ? ` · Due ${card.dueDate}` : ''}
                      {days !== null
                        ? days < 0
                          ? ` (Overdue ${Math.abs(days)}d)`
                          : days === 0
                            ? ' (Due Today)'
                            : ` (${days}d left)`
                        : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-[#1f2937]">
                      {money(card.remainingBill, sym)}
                    </p>
                    {isTop && (
                      <button
                        type="button"
                        onClick={onGoToCards}
                        className="mt-1 bg-[#133326] text-[#a3e635] text-[10px] font-semibold px-2.5 py-1 rounded-lg"
                      >
                        Pay Now
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* WHICH LOAN TO CLOSE FIRST */}
      <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Landmark size={16} className="text-emerald-700" />
            <h4 className="text-sm font-semibold text-[#1f2937]">
              Loan Close-First Priority
            </h4>
          </div>
          <button
            type="button"
            onClick={onGoToLoans}
            className="text-[11px] font-semibold text-lime-700 flex items-center gap-1"
          >
            Open Loans <ArrowRight size={12} />
          </button>
        </div>

        {rankedLoans.length === 0 ? (
          <p className="text-xs text-gray-500 bg-[#f8faf9] rounded-2xl p-3">
            All loans are closed! Zero active loan balance remaining.
          </p>
        ) : (
          <div className="space-y-2">
            {rankedLoans.map(({ loan, dueDate, emi, remaining }, index) => {
              const isTop = index === 0
              const days = dueDate ? getDaysUntilDate(dueDate, today) : null
              return (
                <div
                  key={loan.id}
                  className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${
                    isTop
                      ? 'bg-[#a3e635]/20 border-[#a3e635]'
                      : 'bg-[#f8faf9] border-gray-100'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                          isTop
                            ? 'bg-[#133326] text-[#a3e635]'
                            : 'bg-white text-gray-600 border border-gray-200'
                        }`}
                      >
                        {isTop && <Flame size={10} />} #{index + 1}{' '}
                        {isTop ? 'Close First' : 'Next'}
                      </span>
                      <p className="text-xs font-semibold text-[#1f2937] truncate">
                        {loan.name}
                      </p>
                    </div>
                    <p className="text-[11px] text-gray-600 mt-1">
                      EMI {money(emi, sym)}/mo
                      {dueDate ? ` · Due ${dueDate}` : ''}
                      {days !== null && days <= 5
                        ? days < 0
                          ? ` · Overdue ${Math.abs(days)}d`
                          : days === 0
                            ? ' · Due Today'
                            : ` · ${days}d left`
                        : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-[#1f2937]">
                      {money(remaining, sym)}
                    </p>
                    {isTop && (
                      <button
                        type="button"
                        onClick={onGoToLoans}
                        className="mt-1 bg-[#133326] text-[#a3e635] text-[10px] font-semibold px-2.5 py-1 rounded-lg"
                      >
                        View Loan
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
