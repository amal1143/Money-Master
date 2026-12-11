import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  extractDueDay,
  getMonthlyDueDate,
  money,
  roundCurrency,
} from '../utils/financeHelpers'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/**
 * Monthly Calendar view writing Loan names (and due items) directly underneath each date number.
 */
export function LoansCalendarSection({
  sym,
  today,
  loans,
  bills,
  creditCards,
  friendDebts,
  friendLoans,
  onSelectLoanTab,
}) {
  const [viewMonthKey, setViewMonthKey] = useState(() => String(today).slice(0, 7))
  const [selectedDay, setSelectedDay] = useState(today)

  const [yearNum, monthNum] = viewMonthKey.split('-').map(Number)
  const validYear = yearNum || Number(String(today).slice(0, 4))
  const validMonth = monthNum || Number(String(today).slice(5, 7))

  const firstDayWeekday = new Date(validYear, validMonth - 1, 1).getDay()
  const daysInMonth = new Date(validYear, validMonth, 0).getDate()
  const monthTitle = new Date(validYear, validMonth - 1, 15).toLocaleDateString(
    'en-IN',
    { month: 'long', year: 'numeric' }
  )

  const shiftMonth = (delta) => {
    const d = new Date(validYear, validMonth - 1 + delta, 15)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    setViewMonthKey(`${y}-${m}`)
  }

  // Build map of dateKey -> array of events, prioritizing Loans written right below the date
  const dayEventsMap = {}
  const pushEvent = (dateKey, evt) => {
    if (!dateKey || dateKey.slice(0, 7) !== viewMonthKey) return
    if (!dayEventsMap[dateKey]) dayEventsMap[dateKey] = []
    dayEventsMap[dateKey].push(evt)
  }

  ;(loans || []).forEach((loan) => {
    if (loan.active === false) return
    const emiVal = roundCurrency(loan.emiAmount || loan.monthlyEmi || 0)
    const isRecurringEmi = loan.entryKind === 'emi' || emiVal > 0
    const hasExactDueDate =
      typeof loan.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(loan.dueDate)
    const dueDate = hasExactDueDate
      ? loan.dueDate.slice(0, 7) === viewMonthKey || !isRecurringEmi
        ? loan.dueDate
        : getMonthlyDueDate(
            validYear,
            validMonth,
            loan.dueDay ?? extractDueDay(loan.dueDate, 5)
          )
      : getMonthlyDueDate(validYear, validMonth, loan.dueDay ?? 5)

    if (Number(loan.remainingBalance || 0) > 0) {
      pushEvent(dueDate, {
        id: `loan-due-${loan.id}`,
        kind: 'loan',
        label: loan.name,
        hasEmi: emiVal > 0,
        sub:
          emiVal > 0
            ? `EMI ${money(emiVal, sym)}`
            : money(loan.remainingBalance || 0, sym),
        paid: (loan.paidMonths || []).includes(viewMonthKey),
      })
    }

    ;(loan.payments || []).forEach((payment) => {
      if (payment.date && payment.date.slice(0, 7) === viewMonthKey) {
        pushEvent(payment.date, {
          id: `loan-pay-${loan.id}-${payment.id}`,
          kind: 'loan-paid',
          label: `${loan.name} (${payment.type})`,
          sub: money(payment.amount, sym),
          paid: true,
        })
      }
    })
  })

  ;(creditCards || []).forEach((card) => {
    if (card.dueDate && card.dueDate.slice(0, 7) === viewMonthKey) {
      pushEvent(card.dueDate, {
        id: `card-${card.id}`,
        kind: 'card',
        label: `${card.name} Card`,
        sub: money(card.remainingBill || 0, sym),
        paid: Number(card.remainingBill || 0) <= 0,
      })
    }
  })

  ;(bills || []).forEach((bill) => {
    if (bill.loanId || bill.loanEmiId) return
    if (bill.dueDate && bill.dueDate.slice(0, 7) === viewMonthKey) {
      pushEvent(bill.dueDate, {
        id: `bill-${bill.id}`,
        kind: 'bill',
        label: bill.title,
        sub: money(bill.amount || 0, sym),
        paid: Boolean(bill.paid),
      })
    }
  })

  ;(friendDebts || []).forEach((item) => {
    if (item.dueDate && item.dueDate.slice(0, 7) === viewMonthKey && Number(item.remainingBalance || 0) > 0) {
      pushEvent(item.dueDate, {
        id: `fd-${item.id}`,
        kind: 'friend',
        label: `Pay ${item.name}`,
        sub: money(item.remainingBalance, sym),
        paid: false,
      })
    }
  })

  ;(friendLoans || []).forEach((item) => {
    if (item.dueDate && item.dueDate.slice(0, 7) === viewMonthKey && Number(item.remainingBalance || 0) > 0) {
      pushEvent(item.dueDate, {
        id: `fl-${item.id}`,
        kind: 'friend',
        label: `Get ${item.name}`,
        sub: money(item.remainingBalance, sym),
        paid: false,
      })
    }
  })

  const cells = []
  for (let i = 0; i < firstDayWeekday; i += 1) {
    cells.push(null)
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${viewMonthKey}-${String(day).padStart(2, '0')}`
    cells.push({ day, dateKey, events: dayEventsMap[dateKey] || [] })
  }

  const selectedEvents = dayEventsMap[selectedDay] || []
  const monthTotalLoanEmi = roundCurrency(
    (loans || [])
      .filter((l) => l.active !== false && Number(l.remainingBalance || 0) > 0)
      .reduce((s, l) => s + Number(l.emiAmount || l.monthlyEmi || 0), 0)
  )

  return (
    <main className="px-4 mt-4 space-y-4">
      <section className="bg-[#133326] text-white rounded-3xl p-4 flex items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#a3e635] text-[#133326] flex items-center justify-center shrink-0">
            <CalendarDays size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">
              Loan &amp; Due Calendar
            </h2>
            <p className="text-[11px] text-emerald-100/80">
              Loans falling on each date appear directly below the date
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] text-emerald-200/80">Monthly EMIs</p>
          <p className="text-sm font-semibold text-[#a3e635]">
            {money(monthTotalLoanEmi, sym)}
          </p>
        </div>
      </section>

      <section className="bg-white border border-gray-200 rounded-3xl p-3.5 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="w-8 h-8 rounded-xl bg-[#f3f5f4] text-[#1f2937] flex items-center justify-center"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="text-center">
            <p className="text-sm font-semibold text-[#1f2937]">{monthTitle}</p>
            <button
              type="button"
              onClick={() => {
                setViewMonthKey(String(today).slice(0, 7))
                setSelectedDay(today)
              }}
              className="text-[10px] font-medium text-lime-700"
            >
              Jump to today
            </button>
          </div>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="w-8 h-8 rounded-xl bg-[#f3f5f4] text-[#1f2937] flex items-center justify-center"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 py-1"
            >
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="min-h-[68px]" />
            }
            const isToday = cell.dateKey === today
            const isSelected = cell.dateKey === selectedDay
            const hasLoans = cell.events.some(
              (e) => e.kind === 'loan' || e.kind === 'loan-paid'
            )

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDay(cell.dateKey)}
                className={`min-h-[72px] p-1 rounded-xl border text-left flex flex-col justify-start transition overflow-hidden ${
                  isSelected
                    ? 'bg-[#133326] text-white border-[#133326]'
                    : isToday
                      ? 'bg-[#a3e635]/20 border-[#a3e635] text-[#1f2937]'
                      : hasLoans
                        ? 'bg-[#f8faf9] border-emerald-200 text-[#1f2937]'
                        : 'bg-[#f8faf9] border-gray-100 text-[#1f2937]'
                }`}
              >
                <span
                  className={`text-[11px] font-bold leading-none ${
                    isSelected
                      ? 'text-[#a3e635]'
                      : isToday
                        ? 'text-emerald-700'
                        : ''
                  }`}
                >
                  {cell.day}
                </span>

                {/* Loan names / due items written directly below the date */}
                <div className="mt-1 space-y-0.5 w-full">
                  {cell.events.slice(0, 2).map((evt) => (
                    <span
                      key={evt.id}
                      className={`block w-full truncate rounded px-1 py-0.5 text-[9px] font-medium leading-tight ${
                        evt.kind === 'loan' || evt.kind === 'loan-paid'
                          ? isSelected
                            ? 'bg-[#a3e635] text-[#133326]'
                            : 'bg-[#133326] text-[#a3e635]'
                          : evt.kind === 'card'
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {evt.label}
                    </span>
                  ))}
                  {cell.events.length > 2 && (
                    <span
                      className={`block text-[8px] font-semibold px-0.5 ${
                        isSelected ? 'text-[#a3e635]' : 'text-gray-500'
                      }`}
                    >
                      +{cell.events.length - 2} more
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* SELECTED DATE DETAILS */}
      <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#1f2937]">
              Schedule on {selectedDay}
            </h3>
            <p className="text-[11px] text-gray-500">
              {selectedEvents.length} item{selectedEvents.length === 1 ? '' : 's'} on this date
            </p>
          </div>
          <button
            type="button"
            onClick={onSelectLoanTab}
            className="text-xs font-semibold text-lime-700"
          >
            Go to Loans →
          </button>
        </div>

        {selectedEvents.length === 0 ? (
          <p className="text-xs text-gray-400 py-2">
            No loan EMIs, card bills, or scheduled dues on {selectedDay}.
          </p>
        ) : (
          <div className="space-y-2">
            {selectedEvents.map((evt) => (
              <div
                key={evt.id}
                className="bg-[#f8faf9] border border-gray-100 rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1f2937] truncate">
                    {evt.label}
                  </p>
                  <p className="text-[10px] text-gray-500">
                    {evt.kind === 'loan'
                      ? evt.paid
                        ? `${evt.hasEmi ? 'Loan EMI' : 'Loan'} · Paid this month`
                        : evt.hasEmi
                          ? 'Loan EMI Due'
                          : 'Loan Due'
                      : evt.kind === 'loan-paid'
                        ? 'Recorded Loan Payment'
                        : evt.kind === 'card'
                          ? 'Credit Card Bill'
                          : evt.kind === 'friend'
                            ? 'Friend Due'
                            : 'Bill / Recharge'}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#1f2937] shrink-0">
                  {evt.sub}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
