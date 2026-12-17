import { useState } from 'react'
import {
  CheckCircle2,
  Coins,
  HandCoins,
  History,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react'
import {
  getDaysUntilDate,
  money,
  roundCurrency,
} from '../utils/financeHelpers'

function getDueBadge(dueDate, remaining, today) {
  if (!dueDate || remaining <= 0) return null
  const diff = getDaysUntilDate(dueDate, today)
  if (diff === null) return null
  if (diff < 0) {
    return {
      label: `Overdue ${Math.abs(diff)}d`,
      cls: 'bg-red-100 text-red-700',
    }
  }
  if (diff === 0) {
    return { label: 'Due Today', cls: 'bg-amber-100 text-amber-700' }
  }
  if (diff <= 5) {
    return { label: `Due in ${diff}d`, cls: 'bg-emerald-50 text-emerald-700' }
  }
  return null
}

/**
 * Reusable ledger card for Borrowed from Friends and Lent to Others.
 */
function FriendLedgerBlock({
  title,
  subtitle,
  emptyLabel,
  summaryLabel,
  actionLabel,
  settleLabel,
  isOwedByMe,
  items,
  sym,
  today,
  onAdd,
  onUpdate,
  onApplyAmount,
  onDelete,
  onNotice,
}) {
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [note, setNote] = useState('')

  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editTotal, setEditTotal] = useState('')
  const [editRemaining, setEditRemaining] = useState('')
  const [editDueDate, setEditDueDate] = useState('')
  const [editNote, setEditNote] = useState('')

  const [payInputs, setPayInputs] = useState({})
  const [historyId, setHistoryId] = useState(null)

  const totalRemaining = roundCurrency(
    items.reduce((sum, item) => sum + Number(item.remainingBalance || 0), 0)
  )

  const handleAddSubmit = (e) => {
    e.preventDefault()
    const val = roundCurrency(amount, NaN)
    if (!name.trim() || !Number.isFinite(val) || val <= 0) {
      onNotice('Enter a valid name and positive amount.')
      return
    }
    onAdd({
      name: name.trim(),
      totalAmount: val,
      dueDate,
      note: note.trim(),
    })
    setName('')
    setAmount('')
    setDueDate('')
    setNote('')
    setShowAdd(false)
    onNotice(`${title} entry added.`)
  }

  const startEdit = (item) => {
    if (editingId === item.id) {
      setEditingId(null)
      return
    }
    setEditName(item.name || '')
    setEditTotal(String(item.totalAmount ?? 0))
    setEditRemaining(String(item.remainingBalance ?? 0))
    setEditDueDate(item.dueDate || '')
    setEditNote(item.note || '')
    setEditingId(item.id)
  }

  const handleSaveEdit = (e) => {
    e.preventDefault()
    const total = roundCurrency(editTotal, NaN)
    const rem = roundCurrency(editRemaining, NaN)
    if (
      !editName.trim() ||
      !Number.isFinite(total) ||
      total <= 0 ||
      !Number.isFinite(rem) ||
      rem < 0
    ) {
      onNotice('Enter valid details before saving.')
      return
    }
    const doneVal = Math.max(0, roundCurrency(total - rem))
    onUpdate(editingId, {
      name: editName.trim(),
      totalAmount: total,
      remainingBalance: rem,
      ...(isOwedByMe ? { paidAmount: doneVal } : { receivedAmount: doneVal }),
      dueDate: editDueDate,
      note: editNote.trim(),
      settled: rem <= 0,
    })
    setEditingId(null)
    onNotice('Updated successfully.')
  }

  const handleApply = (e, item) => {
    e.preventDefault()
    const val = roundCurrency(payInputs[item.id] || 0, NaN)
    if (!Number.isFinite(val) || val <= 0) {
      onNotice('Enter a valid positive amount.')
      return
    }
    const nextRem = onApplyAmount(item.id, val, undefined, today)
    setPayInputs((prev) => ({ ...prev, [item.id]: '' }))
    if (nextRem !== null) {
      onNotice(
        nextRem === 0
          ? `${item.name} settled at ${money(0, sym)}!`
          : `Updated ${item.name} — ${money(nextRem, sym)} remaining.`
      )
    }
  }

  return (
    <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
              isOwedByMe
                ? 'bg-amber-100 text-amber-700'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {isOwedByMe ? <Users size={17} /> : <HandCoins size={17} />}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#1f2937]">{title}</h3>
            <p className="text-[11px] text-gray-500">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="bg-[#133326] text-[#a3e635] text-xs font-medium px-3 py-1.5 rounded-xl flex items-center gap-1 shrink-0"
        >
          <Plus size={13} /> Add
        </button>
      </div>

      <div className="bg-[#f3f5f4] rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
        <span className="text-xs text-gray-600">{summaryLabel}</span>
        <span
          className={`text-base font-semibold ${
            isOwedByMe ? 'text-amber-700' : 'text-emerald-700'
          }`}
        >
          {money(totalRemaining, sym)}
        </span>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-[#f3f5f4] rounded-2xl p-3 space-y-2"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isOwedByMe ? 'Friend name' : 'Person name'}
              className="w-full bg-white rounded-xl p-2 text-xs outline-none"
            />
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Amount (${sym})`}
              className="w-full bg-white rounded-xl p-2 text-xs outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            />
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            />
          </div>
          <button className="w-full bg-[#133326] text-[#a3e635] rounded-xl py-2 text-xs font-semibold">
            Save Entry
          </button>
        </form>
      )}

      {items.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-3">{emptyLabel}</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const total = roundCurrency(item.totalAmount || 0)
            const rem = roundCurrency(item.remainingBalance || 0)
            const done = isOwedByMe
              ? roundCurrency(item.paidAmount || 0)
              : roundCurrency(item.receivedAmount || 0)
            const logs = (isOwedByMe ? item.payments : item.receipts) || []
            const pct =
              total > 0
                ? Math.min(100, Math.max(0, Math.round(((total - rem) / total) * 100)))
                : 100
            const dueBadge = getDueBadge(item.dueDate, rem, today)
            const isHistOpen = historyId === item.id

            return (
              <div
                key={item.id}
                className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-medium text-[#1f2937] truncate">
                        {item.name}
                      </p>
                      {rem <= 0 && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                          Settled
                        </span>
                      )}
                      {dueBadge && (
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${dueBadge.cls}`}
                        >
                          {dueBadge.label}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                      Remaining: {money(rem, sym)}{' '}
                      <span className="text-[10px] font-normal text-gray-500">
                        of {money(total, sym)} · {isOwedByMe ? 'Repaid' : 'Received'}:{' '}
                        {money(done, sym)} ({pct}%)
                      </span>
                    </p>
                    {(item.dueDate || item.note) && (
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        {item.dueDate ? `Due: ${item.dueDate}` : ''}
                        {item.dueDate && item.note ? ' · ' : ''}
                        {item.note || ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setHistoryId(isHistOpen ? null : item.id)}
                      className="px-1.5 py-1 rounded-lg bg-white border border-gray-200 text-[10px] font-medium text-[#1f2937] flex items-center gap-1"
                    >
                      <History size={11} /> {logs.length}
                    </button>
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
                      onClick={() => {
                        if (editingId === item.id) setEditingId(null)
                        if (historyId === item.id) setHistoryId(null)
                        onDelete(item.id)
                      }}
                      aria-label={`Delete ${item.name}`}
                      className="p-1 text-gray-400 hover:text-red-600"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#a3e635] rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {editingId === item.id && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="bg-white border border-gray-200 rounded-xl p-2.5 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Name"
                        className="w-full min-w-0 bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                      <input
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="w-full min-w-0 bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0.01"
                        step="any"
                        value={editTotal}
                        onChange={(e) => setEditTotal(e.target.value)}
                        placeholder="Total"
                        className="w-full bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={editRemaining}
                        onChange={(e) => setEditRemaining(e.target.value)}
                        placeholder="Remaining"
                        className="w-full bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                    </div>
                    <input
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="Notes"
                      className="w-full bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                    />
                    <div className="flex gap-2">
                      <button className="flex-1 bg-[#133326] text-[#a3e635] rounded-lg py-1.5 text-xs font-medium">
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="flex-1 bg-[#f3f5f4] rounded-lg py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {rem > 0 && (
                  <div className="space-y-1.5">
                    <form
                      onSubmit={(e) => handleApply(e, item)}
                      className="flex flex-wrap gap-1.5"
                    >
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0.01"
                        step="any"
                        value={payInputs[item.id] || ''}
                        onChange={(e) =>
                          setPayInputs((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        placeholder={`${actionLabel} (${sym})`}
                        className="flex-1 min-w-[130px] bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none"
                      />
                      <button className="flex-1 sm:flex-none bg-[#133326] text-[#a3e635] px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap">
                        {actionLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyAmount(item.id, rem, settleLabel, today)
                          onNotice(`${item.name} settled!`)
                        }}
                        className="flex-1 sm:flex-none bg-[#a3e635] text-[#133326] px-3 py-2 rounded-xl text-[11px] font-semibold whitespace-nowrap flex items-center justify-center gap-1"
                      >
                        <CheckCircle2 size={12} /> {settleLabel}
                      </button>
                    </form>
                  </div>
                )}

                {isHistOpen && (
                  <div className="pt-1.5 border-t border-gray-200 space-y-1">
                    {logs.length === 0 ? (
                      <p className="text-[11px] text-gray-400">No entries yet.</p>
                    ) : (
                      [...logs].reverse().map((log) => (
                        <div
                          key={log.id}
                          className="flex justify-between text-[11px] py-0.5"
                        >
                          <span className="text-gray-600">
                            {log.note} · {log.date}
                          </span>
                          <span className="font-medium text-lime-700">
                            {money(log.amount, sym)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

/**
 * Friends Borrowed/Lent, Given on Interest, and Dedicated Interest Received Only Section.
 */
export function FriendsAndInterestSection({
  sym,
  today,
  friendDebts,
  friendLoans,
  interestLendings,
  interestReceipts,
  onAddFriendDebt,
  onUpdateFriendDebt,
  onPayFriendDebt,
  onDeleteFriendDebt,
  onAddFriendLoan,
  onUpdateFriendLoan,
  onReceiveFriendLoan,
  onDeleteFriendLoan,
  onAddInterestLending,
  onSettleInterestPrincipal,
  onDeleteInterestLending,
  onAddInterestReceipt,
  onDeleteInterestReceipt,
  onNotice,
}) {
  const [showAddInterest, setShowAddInterest] = useState(false)
  const [borrowerName, setBorrowerName] = useState('')
  const [principalAmount, setPrincipalAmount] = useState('')
  const [interestPerThousand, setInterestPerThousand] = useState('100')
  const [interestDate, setInterestDate] = useState(today)
  const [interestNote, setInterestNote] = useState('')
  const [settleModes, setSettleModes] = useState({})
  const [settleInterestInputs, setSettleInterestInputs] = useState({})
  const [principalInputs, setPrincipalInputs] = useState({})

  // Dedicated Interest Received Only form state
  const [selectedLendingId, setSelectedLendingId] = useState('')
  const [interestOnlyName, setInterestOnlyName] = useState('')
  const [interestOnlyAmount, setInterestOnlyAmount] = useState('')
  const [interestOnlyDate, setInterestOnlyDate] = useState(today)
  const [interestOnlyNote, setInterestOnlyNote] = useState('')

  const totalPrincipalActive = roundCurrency(
    interestLendings.reduce(
      (sum, item) => sum + Number(item.remainingPrincipal || 0),
      0
    )
  )
  const totalInterestReceived = roundCurrency(
    interestReceipts.reduce((sum, r) => sum + Number(r.amount || 0), 0)
  )

  const handleCreateInterestLending = (e) => {
    e.preventDefault()
    const principal = roundCurrency(principalAmount, NaN)
    const perThousand =
      interestPerThousand.trim() === ''
        ? 100
        : roundCurrency(interestPerThousand, NaN)
    if (
      !borrowerName.trim() ||
      !Number.isFinite(principal) ||
      principal <= 0 ||
      !Number.isFinite(perThousand) ||
      perThousand < 0
    ) {
      onNotice('Enter borrower name, valid principal amount, and interest per 1,000.')
      return
    }
    onAddInterestLending({
      borrowerName: borrowerName.trim(),
      principalAmount: principal,
      interestPerThousand: perThousand,
      date: interestDate || today,
      note: interestNote.trim(),
    })
    setBorrowerName('')
    setPrincipalAmount('')
    setInterestPerThousand('100')
    setInterestDate(today)
    setInterestNote('')
    setShowAddInterest(false)
    onNotice('Given on interest entry added.')
  }

  const handleLogInterestOnly = (e) => {
    e.preventDefault()
    const amt = roundCurrency(interestOnlyAmount, NaN)
    const linked = interestLendings.find((l) => l.id === selectedLendingId)
    const resolvedName = linked ? linked.borrowerName : interestOnlyName.trim()
    if (!resolvedName || !Number.isFinite(amt) || amt <= 0) {
      onNotice('Select or enter a borrower and valid interest amount.')
      return
    }
    onAddInterestReceipt({
      lendingId: linked?.id || '',
      borrowerName: resolvedName,
      amount: amt,
      date: interestOnlyDate || today,
      note: interestOnlyNote.trim() || 'Interest received only',
    })
    setInterestOnlyAmount('')
    setInterestOnlyName('')
    setInterestOnlyNote('')
    onNotice(`Logged ${money(amt, sym)} interest received from ${resolvedName}.`)
  }

  return (
    <div className="space-y-4">
      <FriendLedgerBlock
        title="Borrowed from Friends"
        subtitle="Money you owe to friends"
        emptyLabel="No borrowed money recorded."
        summaryLabel="Total to Pay Back"
        actionLabel="Pay"
        settleLabel="Settled"
        isOwedByMe
        items={friendDebts}
        sym={sym}
        today={today}
        onAdd={onAddFriendDebt}
        onUpdate={onUpdateFriendDebt}
        onApplyAmount={onPayFriendDebt}
        onDelete={onDeleteFriendDebt}
        onNotice={onNotice}
      />

      <FriendLedgerBlock
        title="Lent to Others"
        subtitle="Money others owe back to you"
        emptyLabel="No lent money recorded."
        summaryLabel="Total Receivable"
        actionLabel="Receive"
        settleLabel="Received"
        isOwedByMe={false}
        items={friendLoans}
        sym={sym}
        today={today}
        onAdd={onAddFriendLoan}
        onUpdate={onUpdateFriendLoan}
        onApplyAmount={onReceiveFriendLoan}
        onDelete={onDeleteFriendLoan}
        onNotice={onNotice}
      />

      {/* GIVEN ON INTEREST */}
      <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
              <UserCheck size={17} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#1f2937]">
                Given on Interest
              </h3>
              <p className="text-[11px] text-gray-500">
                Amount-based terms ({sym}100 interest per {sym}1,000) · settle Interest Only or Principal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddInterest(!showAddInterest)}
            className="bg-[#133326] text-[#a3e635] text-xs font-medium px-3 py-1.5 rounded-xl flex items-center gap-1 shrink-0"
          >
            <Plus size={13} /> Add
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="bg-[#f3f5f4] rounded-2xl px-3.5 py-2.5">
            <span className="text-[11px] text-gray-600 block">
              Active Principal Out
            </span>
            <span className="text-base font-semibold text-[#1f2937]">
              {money(totalPrincipalActive, sym)}
            </span>
          </div>
          <div className="bg-emerald-50 border border-emerald-100 rounded-2xl px-3.5 py-2.5">
            <span className="text-[11px] text-emerald-700 font-medium block">
              Total Interest / Returns Received
            </span>
            <span className="text-base font-semibold text-emerald-700">
              {money(totalInterestReceived, sym)}
            </span>
            <span className="text-[10px] text-gray-500 block">
              {interestReceipts.length} receipt
              {interestReceipts.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {showAddInterest && (
          <form
            onSubmit={handleCreateInterestLending}
            className="bg-[#f3f5f4] rounded-2xl p-3 space-y-2"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                value={borrowerName}
                onChange={(e) => setBorrowerName(e.target.value)}
                placeholder="Borrower name"
                className="w-full bg-white rounded-xl p-2 text-xs outline-none"
              />
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                placeholder={`Principal (${sym})`}
                className="w-full bg-white rounded-xl p-2 text-xs outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="text-[10px] text-gray-500 block mb-1">
                  Terms ({sym} per {sym}1,000)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={interestPerThousand}
                  onChange={(e) => setInterestPerThousand(e.target.value)}
                  placeholder="100"
                  className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
                />
              </div>
              <div className="min-w-0">
                <label className="text-[10px] text-gray-500 block mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={interestDate}
                  onChange={(e) => setInterestDate(e.target.value)}
                  className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
                />
              </div>
            </div>
            {Number(principalAmount) > 0 && Number(interestPerThousand || 0) >= 0 && (
              <p className="text-[10px] font-medium text-emerald-700 px-1">
                Terms: {money(interestPerThousand || 0, sym)} interest per{' '}
                {money(1000, sym)} →{' '}
                {money(
                  roundCurrency(
                    (Number(principalAmount) / 1000) *
                      Number(interestPerThousand || 0)
                  ),
                  sym
                )}{' '}
                interest
              </p>
            )}
            <input
              value={interestNote}
              onChange={(e) => setInterestNote(e.target.value)}
              placeholder="Notes (optional)"
              className="w-full bg-white rounded-xl p-2 text-xs outline-none"
            />
            <button className="w-full bg-[#133326] text-[#a3e635] rounded-xl py-2 text-xs font-semibold">
              Save Principal Lending
            </button>
          </form>
        )}

        {interestLendings.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-3">
            No money given on interest yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {interestLendings.map((item) => {
              const remPrincipal = roundCurrency(item.remainingPrincipal || 0)
              const perThousand = roundCurrency(
                item.interestPerThousand !== undefined
                  ? item.interestPerThousand
                  : 100
              )
              const expectedInterest = roundCurrency(
                (remPrincipal / 1000) * perThousand
              )
              const intEarned = roundCurrency(
                interestReceipts
                  .filter((r) => r.lendingId === item.id)
                  .reduce((s, r) => s + Number(r.amount || 0), 0)
              )
              const activeSettleMode = settleModes[item.id] || 'interest'
              const itemDate = item.date || item.startDate || item.dueDate

              return (
                <div
                  key={item.id}
                  className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-medium text-[#1f2937]">
                          {item.borrowerName}
                        </p>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700">
                          {money(perThousand, sym)} per {money(1000, sym)}
                        </span>
                        {remPrincipal <= 0 && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            Principal Settled
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#1f2937] mt-0.5">
                        Principal left: {money(remPrincipal, sym)}{' '}
                        <span className="text-[10px] font-normal text-gray-500">
                          of {money(item.principalAmount, sym)} · Interest earned:{' '}
                          <span className="text-lime-700 font-semibold">
                            {money(intEarned, sym)}
                          </span>
                        </span>
                      </p>
                      {(itemDate || item.note) && (
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          {itemDate ? `Date: ${itemDate}` : ''}
                          {itemDate && item.note ? ' · ' : ''}
                          {item.note || ''}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedLendingId === item.id) {
                          setSelectedLendingId('')
                        }
                        onDeleteInterestLending(item.id)
                      }}
                      aria-label={`Delete ${item.borrowerName}`}
                      className="p-1 text-gray-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {remPrincipal > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="bg-white border border-gray-200 p-0.5 rounded-xl grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setSettleModes((prev) => ({
                              ...prev,
                              [item.id]: 'interest',
                            }))
                          }
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold leading-tight transition ${
                            activeSettleMode === 'interest'
                              ? 'bg-[#133326] text-[#a3e635]'
                              : 'text-gray-600'
                          }`}
                        >
                          Interest Only
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSettleModes((prev) => ({
                              ...prev,
                              [item.id]: 'principal',
                            }))
                          }
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold leading-tight transition ${
                            activeSettleMode === 'principal'
                              ? 'bg-[#133326] text-[#a3e635]'
                              : 'text-gray-600'
                          }`}
                        >
                          Principal
                        </button>
                      </div>

                      {activeSettleMode === 'interest' ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault()
                            const rawInput = settleInterestInputs[item.id]
                            const val =
                              rawInput !== undefined && rawInput.trim() !== ''
                                ? roundCurrency(rawInput, NaN)
                                : expectedInterest
                            if (!Number.isFinite(val) || val <= 0) {
                              onNotice('Enter a valid positive interest amount.')
                              return
                            }
                            onAddInterestReceipt({
                              lendingId: item.id,
                              borrowerName: item.borrowerName,
                              amount: val,
                              date: today,
                              note: `Interest Only (${money(perThousand, sym)}/${money(1000, sym)})`,
                            })
                            setSettleInterestInputs((prev) => ({
                              ...prev,
                              [item.id]: '',
                            }))
                            onNotice(
                              `Settled ${money(val, sym)} Interest Only for ${item.borrowerName} (principal unchanged).`
                            )
                          }}
                          className="flex flex-wrap gap-1.5"
                        >
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0.01"
                            step="any"
                            value={settleInterestInputs[item.id] || ''}
                            onChange={(e) =>
                              setSettleInterestInputs((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder={`Interest Only (default ${money(expectedInterest, sym)})`}
                            className="flex-1 min-w-[140px] bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none"
                          />
                          <button className="flex-1 sm:flex-none bg-[#a3e635] text-[#133326] px-3 py-2 rounded-xl text-[11px] font-semibold whitespace-nowrap">
                            Settle Interest
                          </button>
                        </form>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault()
                            const val = roundCurrency(
                              principalInputs[item.id] || 0,
                              NaN
                            )
                            if (!Number.isFinite(val) || val <= 0) {
                              onNotice('Enter a valid principal amount returned.')
                              return
                            }
                            const left = onSettleInterestPrincipal(
                              item.id,
                              val,
                              'Principal returned',
                              today
                            )
                            setPrincipalInputs((prev) => ({
                              ...prev,
                              [item.id]: '',
                            }))
                            if (left !== null) {
                              onNotice(
                                left === 0
                                  ? `${item.borrowerName} principal settled!`
                                  : `Principal left: ${money(left, sym)}`
                              )
                            }
                          }}
                          className="flex flex-wrap gap-1.5"
                        >
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0.01"
                            step="any"
                            value={principalInputs[item.id] || ''}
                            onChange={(e) =>
                              setPrincipalInputs((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder={`Principal (${sym})`}
                            className="w-full sm:flex-1 sm:min-w-[130px] bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none"
                          />
                          <button className="flex-1 sm:flex-none bg-[#133326] text-[#a3e635] px-3 py-2 rounded-xl text-[11px] font-semibold whitespace-nowrap">
                            Reduce Principal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSettleInterestPrincipal(
                                item.id,
                                remPrincipal,
                                'Principal settled',
                                today
                              )
                              onNotice(`${item.borrowerName} principal settled!`)
                            }}
                            className="flex-1 sm:flex-none bg-[#a3e635] text-[#133326] px-3 py-2 rounded-xl text-[11px] font-semibold whitespace-nowrap"
                          >
                            Settle Full
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* DEDICATED INTEREST RECEIVED ONLY SECTION */}
      <section className="bg-[#133326] text-white rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#a3e635] text-[#133326] flex items-center justify-center shrink-0">
              <Coins size={18} />
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-[#a3e635] font-semibold">
                Interest Received Only
              </span>
              <h3 className="text-sm font-semibold text-white">
                Interest-Only Receipts Log
              </h3>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-emerald-200/80">Total Earned</p>
            <p className="text-lg font-bold text-[#a3e635]">
              {money(totalInterestReceived, sym)}
            </p>
          </div>
        </div>

        <p className="text-[11px] text-emerald-100/80">
          Log standalone interest received without subtracting from the borrower&apos;s
          principal balance.
        </p>

        <form
          onSubmit={handleLogInterestOnly}
          className="bg-white/10 rounded-2xl p-3 space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {interestLendings.length > 0 && (
              <select
                value={selectedLendingId}
                onChange={(e) => setSelectedLendingId(e.target.value)}
                className="w-full bg-white text-[#1f2937] rounded-xl p-2 text-xs outline-none"
              >
                <option value="">Custom borrower name...</option>
                {interestLendings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.borrowerName} ({money(l.remainingPrincipal, sym)} principal)
                  </option>
                ))}
              </select>
            )}
            {!selectedLendingId && (
              <input
                value={interestOnlyName}
                onChange={(e) => setInterestOnlyName(e.target.value)}
                placeholder="Received from (person name)"
                className="w-full bg-white text-[#1f2937] rounded-xl p-2 text-xs outline-none"
              />
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              value={interestOnlyAmount}
              onChange={(e) => setInterestOnlyAmount(e.target.value)}
              placeholder={`Interest (${sym})`}
              className="w-full min-w-0 bg-white text-[#1f2937] rounded-xl p-2 text-xs outline-none"
            />
            <input
              type="date"
              value={interestOnlyDate}
              onChange={(e) => setInterestOnlyDate(e.target.value)}
              className="w-full min-w-0 bg-white text-[#1f2937] rounded-xl p-2 text-xs outline-none"
            />
            <input
              value={interestOnlyNote}
              onChange={(e) => setInterestOnlyNote(e.target.value)}
              placeholder="Month / note"
              className="w-full min-w-0 bg-white text-[#1f2937] rounded-xl p-2 text-xs outline-none"
            />
          </div>
          <button className="w-full bg-[#a3e635] hover:bg-[#95d62b] text-[#133326] rounded-xl py-2 text-xs font-semibold transition">
            + Log Interest Received Only
          </button>
        </form>

        <div className="space-y-1.5 max-h-56 overflow-y-auto">
          {interestReceipts.length === 0 ? (
            <p className="text-xs text-emerald-200/70 text-center py-2">
              No interest-only payments logged yet.
            </p>
          ) : (
            interestReceipts.map((rec) => (
              <div
                key={rec.id}
                className="bg-white/10 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">
                    {rec.borrowerName}
                  </p>
                  <p className="text-[10px] text-emerald-200/75">
                    {rec.note} · {rec.date}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-[#a3e635]">
                    +{money(rec.amount, sym)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteInterestReceipt(rec.id)}
                    aria-label="Delete interest receipt"
                    className="text-emerald-200/70 hover:text-red-300 p-1"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
