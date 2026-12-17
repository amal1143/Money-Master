import { useRef, useState } from 'react'
import {
  CheckCircle2,
  CreditCard,
  History,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import {
  getDaysUntilDate,
  isSafeImageDataUrl,
  money,
  roundCurrency,
} from '../utils/financeHelpers'

const CARD_STYLES = {
  emerald: {
    label: 'Emerald',
    gradient: 'from-[#133326] via-[#1c4b38] to-[#0c2219]',
  },
  obsidian: {
    label: 'Obsidian',
    gradient: 'from-slate-900 via-slate-800 to-zinc-900',
  },
  cobalt: {
    label: 'Cobalt',
    gradient: 'from-blue-900 via-indigo-900 to-slate-900',
  },
  gold: {
    label: 'Gold',
    gradient: 'from-amber-800 via-yellow-800 to-stone-900',
  },
}

/**
 * Credit Card Bill Payment & Optional Card Image Setup section.
 */
export function CreditCardsSection({
  sym,
  today,
  creditCards,
  onAddCard,
  onUpdateCard,
  onPayCard,
  onDeleteCard,
  onNotice,
}) {
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [last4, setLast4] = useState('')
  const [billAmount, setBillAmount] = useState('')
  const [minDue, setMinDue] = useState('')
  const [apr, setApr] = useState('')
  const [dueDate, setDueDate] = useState(today)
  const [cardStyle, setCardStyle] = useState('emerald')
  const [cardImage, setCardImage] = useState('')

  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editLast4, setEditLast4] = useState('')
  const [editBillAmount, setEditBillAmount] = useState('')
  const [editRemaining, setEditRemaining] = useState('')
  const [editApr, setEditApr] = useState('')
  const [editDueDate, setEditDueDate] = useState(today)
  const [editStyle, setEditStyle] = useState('emerald')
  const [editImage, setEditImage] = useState('')

  const [payInputs, setPayInputs] = useState({})
  const [historyId, setHistoryId] = useState(null)

  const addFileRef = useRef(null)
  const editFileRef = useRef(null)

  const totalRemainingDue = roundCurrency(
    creditCards.reduce((sum, c) => sum + Number(c.remainingBill || 0), 0)
  )

  const handleImagePick = (event, setter) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const allowed = [
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
    ]
    if (!allowed.includes(file.type)) {
      onNotice('Choose a PNG, JPG, WebP, or GIF card image.')
      return
    }
    if (file.size > 1.5 * 1024 * 1024) {
      onNotice('Card image must be under 1.5 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      if (!isSafeImageDataUrl(result)) {
        onNotice('Unsupported card image format.')
        return
      }
      setter(result)
    }
    reader.onerror = () => {
      onNotice('Could not read the selected image.')
    }
    reader.readAsDataURL(file)
  }

  const handleCreateCard = (e) => {
    e.preventDefault()
    const bill = roundCurrency(billAmount, NaN)
    const minVal = minDue.trim() === '' ? 0 : roundCurrency(minDue, NaN)
    const aprVal = apr.trim() === '' ? 0 : roundCurrency(apr, NaN)
    if (
      !name.trim() ||
      !Number.isFinite(bill) ||
      bill < 0 ||
      !Number.isFinite(minVal) ||
      minVal < 0 ||
      !Number.isFinite(aprVal) ||
      aprVal < 0
    ) {
      onNotice('Enter valid card name, bill amount, and APR %.')
      return
    }
    onAddCard({
      name: name.trim(),
      last4,
      billAmount: bill,
      remainingBill: bill,
      minDue: minVal,
      apr: aprVal,
      dueDate,
      cardStyle,
      cardImage,
    })
    setName('')
    setLast4('')
    setBillAmount('')
    setMinDue('')
    setApr('')
    setCardImage('')
    setShowAdd(false)
    onNotice('Credit card added.')
  }

  const startEdit = (card) => {
    if (editingId === card.id) {
      setEditingId(null)
      return
    }
    setEditName(card.name || '')
    setEditLast4(card.last4 || '')
    setEditBillAmount(String(card.billAmount ?? 0))
    setEditRemaining(String(card.remainingBill ?? 0))
    setEditApr(card.apr ? String(card.apr) : '')
    setEditDueDate(card.dueDate || '')
    setEditStyle(card.cardStyle || 'emerald')
    setEditImage(card.cardImage || '')
    setEditingId(card.id)
  }

  const handleSaveEdit = (e) => {
    e.preventDefault()
    const bill = roundCurrency(editBillAmount, NaN)
    const rem = roundCurrency(editRemaining, NaN)
    const aprVal = editApr.trim() === '' ? 0 : roundCurrency(editApr, NaN)
    if (
      !editName.trim() ||
      !Number.isFinite(bill) ||
      bill < 0 ||
      !Number.isFinite(rem) ||
      rem < 0 ||
      !Number.isFinite(aprVal) ||
      aprVal < 0
    ) {
      onNotice('Enter valid card details.')
      return
    }
    onUpdateCard(editingId, {
      name: editName.trim(),
      last4: String(editLast4 || '').replace(/\D/g, '').slice(0, 4),
      billAmount: bill,
      remainingBill: rem,
      apr: aprVal,
      dueDate: editDueDate,
      cardStyle: editStyle,
      cardImage: isSafeImageDataUrl(editImage) ? editImage : '',
      paid: bill > 0 && rem <= 0,
    })
    setEditingId(null)
    onNotice('Credit card updated.')
  }

  return (
    <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#133326] text-[#a3e635] flex items-center justify-center shrink-0">
            <CreditCard size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#1f2937]">
              Credit Card Bills
            </h3>
            <p className="text-[11px] text-gray-500">
              Pay card bills, track APR, and set optional card images
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="bg-[#133326] text-[#a3e635] text-xs font-medium px-3 py-1.5 rounded-xl flex items-center gap-1 shrink-0"
        >
          <Plus size={13} /> Add Card
        </button>
      </div>

      <div className="bg-[#f3f5f4] rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
        <span className="text-xs text-gray-600">Total Card Bills Due</span>
        <span className="text-base font-semibold text-[#1f2937]">
          {money(totalRemainingDue, sym)}
        </span>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreateCard}
          className="bg-[#f3f5f4] rounded-2xl p-3 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Card name (e.g., HDFC Millennia)"
              className="sm:col-span-2 w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            />
            <input
              value={last4}
              maxLength={4}
              inputMode="numeric"
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Last 4 (opt)"
              className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={billAmount}
              onChange={(e) => setBillAmount(e.target.value)}
              placeholder={`Bill (${sym})`}
              className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            />
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={apr}
              onChange={(e) => setApr(e.target.value)}
              placeholder="APR % (opt)"
              className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={minDue}
              onChange={(e) => setMinDue(e.target.value)}
              placeholder={`Min due (${sym}, opt)`}
              className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            />
            <select
              value={cardStyle}
              onChange={(e) => setCardStyle(e.target.value)}
              className="w-full min-w-0 bg-white rounded-xl p-2 text-xs outline-none"
            >
              {Object.entries(CARD_STYLES).map(([k, v]) => (
                <option key={k} value={k}>
                  Theme: {v.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 bg-white rounded-xl p-2">
            <div className="flex items-center gap-2 min-w-0">
              <ImagePlus size={14} className="text-emerald-700 shrink-0" />
              <span className="text-[11px] text-gray-600 truncate">
                {cardImage ? 'Custom card image attached' : 'Optional card image'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => addFileRef.current?.click()}
                className="bg-[#f3f5f4] text-[#1f2937] px-2.5 py-1 rounded-lg text-[11px] font-medium"
              >
                {cardImage ? 'Change' : 'Upload'}
              </button>
              {cardImage && (
                <button
                  type="button"
                  onClick={() => setCardImage('')}
                  className="text-[11px] text-red-600 px-1.5"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              ref={addFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => handleImagePick(e, setCardImage)}
              className="hidden"
            />
          </div>

          <button className="w-full bg-[#133326] text-[#a3e635] rounded-xl py-2.5 text-xs font-semibold">
            Save Credit Card
          </button>
        </form>
      )}

      {creditCards.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-4">
          No credit cards added yet. Add a card to track bills, due dates &amp; custom card artwork.
        </p>
      ) : (
        <div className="space-y-3">
          {creditCards.map((card) => {
            const rem = roundCurrency(card.remainingBill || 0)
            const total = roundCurrency(card.billAmount || 0)
            const styleCfg = CARD_STYLES[card.cardStyle] || CARD_STYLES.emerald
            const daysUntil =
              rem > 0 && card.dueDate
                ? getDaysUntilDate(card.dueDate, today)
                : null
            const isHistOpen = historyId === card.id
            const logs = card.payments || []

            return (
              <div
                key={card.id}
                className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-3 space-y-2.5"
              >
                {/* Optional Card Image / Visual Card Banner */}
                <div
                  className={`relative rounded-2xl p-3.5 text-white overflow-hidden bg-gradient-to-br ${styleCfg.gradient}`}
                >
                  {card.cardImage && (
                    <img
                      src={card.cardImage}
                      alt={card.name}
                      className="absolute inset-0 w-full h-full object-cover opacity-40"
                    />
                  )}
                  <div className="relative z-10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tracking-wide truncate">
                        {card.name}
                        {card.last4 ? ` · •••• ${card.last4}` : ''}
                      </p>
                      <p className="text-xl font-bold text-[#a3e635] mt-1">
                        {money(rem, sym)}
                      </p>
                      <p className="text-[10px] text-white/80">
                        Bill: {money(total, sym)}
                        {Number(card.apr || 0) > 0 ? ` · APR ${card.apr}%` : ''}
                        {card.dueDate ? ` · Due ${card.dueDate}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {rem <= 0 && total > 0 ? (
                        <span className="bg-[#a3e635] text-[#133326] text-[10px] font-semibold px-2 py-0.5 rounded-full">
                          Paid
                        </span>
                      ) : daysUntil !== null && daysUntil <= 5 ? (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            daysUntil < 0
                              ? 'bg-red-500 text-white'
                              : 'bg-amber-300 text-[#133326]'
                          }`}
                        >
                          {daysUntil < 0
                            ? `Overdue ${Math.abs(daysUntil)}d`
                            : daysUntil === 0
                              ? 'Due Today'
                              : `Due in ${daysUntil}d`}
                        </span>
                      ) : null}
                      <div className="flex items-center gap-1 mt-1">
                        <button
                          type="button"
                          onClick={() => setHistoryId(isHistOpen ? null : card.id)}
                          className="p-1.5 rounded-lg bg-black/30 text-white hover:bg-black/45"
                          title="Payment history"
                        >
                          <History size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(card)}
                          className="p-1.5 rounded-lg bg-black/30 text-white hover:bg-black/45"
                          aria-label={`Edit ${card.name}`}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingId === card.id) setEditingId(null)
                            if (historyId === card.id) setHistoryId(null)
                            onDeleteCard(card.id)
                          }}
                          className="p-1.5 rounded-lg bg-black/30 text-red-200 hover:bg-black/45"
                          aria-label={`Delete ${card.name}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {editingId === card.id && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="bg-white border border-gray-200 rounded-xl p-2.5 space-y-2"
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Card name"
                        className="col-span-2 w-full bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                      <input
                        value={editLast4}
                        maxLength={4}
                        onChange={(e) =>
                          setEditLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="Last 4"
                        className="w-full bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={editBillAmount}
                        onChange={(e) => setEditBillAmount(e.target.value)}
                        placeholder="Bill"
                        className="w-full min-w-0 bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={editRemaining}
                        onChange={(e) => setEditRemaining(e.target.value)}
                        placeholder="Remaining"
                        className="w-full min-w-0 bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={editApr}
                        onChange={(e) => setEditApr(e.target.value)}
                        placeholder="APR %"
                        className="w-full min-w-0 bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="w-full min-w-0 bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      />
                      <select
                        value={editStyle}
                        onChange={(e) => setEditStyle(e.target.value)}
                        className="w-full min-w-0 bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                      >
                        {Object.entries(CARD_STYLES).map(([k, v]) => (
                          <option key={k} value={k}>
                            Theme: {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center justify-between bg-[#f3f5f4] rounded-lg p-2">
                      <span className="text-[11px] text-gray-600">
                        {editImage ? 'Card image attached' : 'No card image'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => editFileRef.current?.click()}
                          className="bg-white px-2 py-1 rounded text-[11px] font-medium"
                        >
                          Upload Image
                        </button>
                        {editImage && (
                          <button
                            type="button"
                            onClick={() => setEditImage('')}
                            className="text-[11px] text-red-600"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        ref={editFileRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => handleImagePick(e, setEditImage)}
                        className="hidden"
                      />
                    </div>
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
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      const val = roundCurrency(payInputs[card.id] || 0, NaN)
                      if (!Number.isFinite(val) || val <= 0) {
                        onNotice('Enter a valid positive payment amount.')
                        return
                      }
                      const nextRem = onPayCard(card.id, val, 'Bill Pay', today)
                      setPayInputs((prev) => ({ ...prev, [card.id]: '' }))
                      if (nextRem !== null) {
                        onNotice(
                          nextRem === 0
                            ? `${card.name} bill paid in full!`
                            : `Paid ${money(val, sym)} toward ${card.name}. ${money(nextRem, sym)} left.`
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
                      value={payInputs[card.id] || ''}
                      onChange={(e) =>
                        setPayInputs((prev) => ({
                          ...prev,
                          [card.id]: e.target.value,
                        }))
                      }
                      placeholder={`Pay bill (${sym})`}
                      className="flex-1 min-w-[130px] bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none"
                    />
                    <button className="flex-1 sm:flex-none bg-[#133326] text-[#a3e635] px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap">
                      + Pay
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onPayCard(card.id, rem, 'Full Bill Pay', today)
                        onNotice(`${card.name} card bill paid in full!`)
                      }}
                      className="flex-1 sm:flex-none bg-[#a3e635] text-[#133326] px-3 py-2 rounded-xl text-[11px] font-semibold whitespace-nowrap flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 size={12} /> Pay Full
                    </button>
                  </form>
                )}

                {isHistOpen && (
                  <div className="pt-1.5 border-t border-gray-200 space-y-1">
                    {logs.length === 0 ? (
                      <p className="text-[11px] text-gray-400">
                        No card payments logged yet.
                      </p>
                    ) : (
                      [...logs].reverse().map((p) => (
                        <div
                          key={p.id}
                          className="flex justify-between text-[11px] py-0.5"
                        >
                          <span className="text-gray-600">
                            {p.type} · {p.date}
                          </span>
                          <span className="font-medium text-lime-700">
                            {money(p.amount, sym)}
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
