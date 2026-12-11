import { useState } from 'react'
import * as XLSX from 'xlsx'
import {
  Briefcase,
  FileSpreadsheet,
  Home,
  NotebookPen,
  Pencil,
  Plus,
  Store,
  Trash2,
} from 'lucide-react'
import {
  money,
  roundCurrency,
  sanitizeSpreadsheetCell,
} from '../utils/financeHelpers'

const PLACES = [
  { id: 'Home', label: 'Home', Icon: Home },
  { id: 'Work Site', label: 'Work Site', Icon: Briefcase },
  { id: 'Shop', label: 'Shop', Icon: Store },
]

const WORK_CATEGORIES = [
  'Work / Labor',
  'Salary / Wages Paid',
  'Materials',
  'Food Expense',
  'Transport',
  'Other',
]

/**
 * Daily Work / Site / Shop Log with Notepad-style quick typing,
 * Home / Work Site / Shop selector, date-wise totals, and Excel (.xlsx) export.
 */
export function WorkLogSection({
  sym,
  selectedDate,
  workLogs,
  onAddWorkLog,
  onUpdateWorkLog,
  onDeleteWorkLog,
  onNotice,
}) {
  const [place, setPlace] = useState('Work Site')
  const [category, setCategory] = useState('Work / Labor')
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  const [customDate, setCustomDate] = useState('')

  const [placeFilter, setPlaceFilter] = useState('All')
  const [scopeMode, setScopeMode] = useState('date') // 'date' | 'all'

  const [editingId, setEditingId] = useState(null)
  const [editPlace, setEditPlace] = useState('Work Site')
  const [editCategory, setEditCategory] = useState('Work / Labor')
  const [editNote, setEditNote] = useState('')
  const [editAmount, setEditAmount] = useState('')
  const [editDate, setEditDate] = useState(selectedDate)

  const entryDate = customDate || selectedDate

  const handleCreate = (e) => {
    e.preventDefault()
    const cleanAmt = amount.trim() === '' ? 0 : roundCurrency(amount, NaN)
    const cleanNote = note.trim()
    if (!Number.isFinite(cleanAmt) || cleanAmt < 0) {
      onNotice('Enter a valid non-negative amount.')
      return
    }
    if (!cleanNote && cleanAmt <= 0) {
      onNotice('Write a notepad note or enter an amount.')
      return
    }
    onAddWorkLog({
      date: entryDate,
      place,
      category,
      note: cleanNote || category,
      amount: cleanAmt,
    })
    setNote('')
    setAmount('')
    onNotice(`Saved to ${place} log (${entryDate}).`)
  }

  const startEdit = (log) => {
    if (editingId === log.id) {
      setEditingId(null)
      return
    }
    setEditPlace(log.place || 'Work Site')
    setEditCategory(log.category || 'Work / Labor')
    setEditNote(log.note || '')
    setEditAmount(String(log.amount ?? 0))
    setEditDate(log.date || selectedDate)
    setEditingId(log.id)
  }

  const handleSaveEdit = (e) => {
    e.preventDefault()
    if (!editingId) return
    const cleanAmt =
      editAmount.trim() === '' ? 0 : roundCurrency(editAmount, NaN)
    const cleanNote = editNote.trim()
    if (!Number.isFinite(cleanAmt) || cleanAmt < 0) {
      onNotice('Enter a valid amount.')
      return
    }
    if (!cleanNote && cleanAmt <= 0) {
      onNotice('Enter details or an amount.')
      return
    }
    onUpdateWorkLog(editingId, {
      date: editDate || selectedDate,
      place: editPlace,
      category: editCategory,
      note: cleanNote || editCategory,
      amount: cleanAmt,
    })
    setEditingId(null)
    onNotice('Work log entry updated.')
  }

  const allLogsSorted = [...(workLogs || [])].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  )

  const scopedLogs = allLogsSorted.filter((log) => {
    const matchScope = scopeMode === 'all' ? true : log.date === selectedDate
    const matchPlace = placeFilter === 'All' ? true : log.place === placeFilter
    return matchScope && matchPlace
  })

  // Compute date-wise totals across filtered scope
  const dateTotalsMap = {}
  scopedLogs.forEach((log) => {
    const d = log.date || selectedDate
    if (!dateTotalsMap[d]) {
      dateTotalsMap[d] = {
        date: d,
        Home: 0,
        'Work Site': 0,
        Shop: 0,
        total: 0,
        count: 0,
      }
    }
    const amt = Number(log.amount || 0)
    const tag = ['Home', 'Work Site', 'Shop'].includes(log.place)
      ? log.place
      : 'Work Site'
    dateTotalsMap[d][tag] = roundCurrency(dateTotalsMap[d][tag] + amt)
    dateTotalsMap[d].total = roundCurrency(dateTotalsMap[d].total + amt)
    dateTotalsMap[d].count += 1
  })
  const dateSummaries = Object.values(dateTotalsMap).sort((a, b) =>
    b.date.localeCompare(a.date)
  )

  const selectedDateTotal = roundCurrency(
    allLogsSorted
      .filter((l) => l.date === selectedDate)
      .reduce((s, l) => s + Number(l.amount || 0), 0)
  )

  const placeTotalsSelectedDate = {
    Home: roundCurrency(
      allLogsSorted
        .filter((l) => l.date === selectedDate && l.place === 'Home')
        .reduce((s, l) => s + Number(l.amount || 0), 0)
    ),
    'Work Site': roundCurrency(
      allLogsSorted
        .filter((l) => l.date === selectedDate && l.place === 'Work Site')
        .reduce((s, l) => s + Number(l.amount || 0), 0)
    ),
    Shop: roundCurrency(
      allLogsSorted
        .filter((l) => l.date === selectedDate && l.place === 'Shop')
        .reduce((s, l) => s + Number(l.amount || 0), 0)
    ),
  }

  const handleDownloadExcel = () => {
    const exportSource = scopedLogs.length > 0 ? scopedLogs : allLogsSorted
    if (exportSource.length === 0) {
      onNotice('Add at least one Work / Site / Shop entry before exporting.')
      return
    }

    const detailRows = exportSource.map((log) => ({
      Date: sanitizeSpreadsheetCell(log.date),
      Place: sanitizeSpreadsheetCell(log.place),
      Category: sanitizeSpreadsheetCell(log.category),
      NotepadDetails: sanitizeSpreadsheetCell(log.note || ''),
      Amount: Number(log.amount || 0),
    }))

    const exportDateMap = {}
    exportSource.forEach((log) => {
      const d = log.date || selectedDate
      if (!exportDateMap[d]) {
        exportDateMap[d] = {
          Date: sanitizeSpreadsheetCell(d),
          Home: 0,
          WorkSite: 0,
          Shop: 0,
          Entries: 0,
          DateTotal: 0,
        }
      }
      const amt = Number(log.amount || 0)
      if (log.place === 'Home') {
        exportDateMap[d].Home = roundCurrency(exportDateMap[d].Home + amt)
      } else if (log.place === 'Shop') {
        exportDateMap[d].Shop = roundCurrency(exportDateMap[d].Shop + amt)
      } else {
        exportDateMap[d].WorkSite = roundCurrency(
          exportDateMap[d].WorkSite + amt
        )
      }
      exportDateMap[d].Entries += 1
      exportDateMap[d].DateTotal = roundCurrency(
        exportDateMap[d].DateTotal + amt
      )
    })

    const summaryRows = Object.values(exportDateMap).sort((a, b) =>
      String(b.Date).localeCompare(String(a.Date))
    )

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(detailRows),
      'Work_Site_Shop_Log'
    )
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(summaryRows),
      'Date_Wise_Totals'
    )
    const usedFallback = scopedLogs.length === 0
    const fileLabel =
      scopeMode === 'date' && !usedFallback ? selectedDate : 'All_Dates'
    XLSX.writeFile(workbook, `MoneyMaster_WorkLog_${fileLabel}.xlsx`)
    onNotice('Work / Site / Shop Excel exported!')
  }

  return (
    <div className="space-y-3.5">
      {/* Header + Download Excel */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#133326] text-[#a3e635] flex items-center justify-center shrink-0">
            <NotebookPen size={16} />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#1f2937]">
              Daily Work / Site / Shop Log
            </h3>
            <p className="text-[10px] text-gray-500">
              {selectedDate} Total: {money(selectedDateTotal, sym)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadExcel}
          className="bg-[#a3e635] hover:bg-[#95d62b] text-[#133326] text-[11px] font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition shrink-0"
        >
          <FileSpreadsheet size={13} /> Download Excel
        </button>
      </div>

      {/* Home / Work Site / Shop quick selector */}
      <form
        onSubmit={handleCreate}
        className="bg-[#f3f5f4] border border-gray-200 rounded-2xl p-3 space-y-2.5"
      >
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 block mb-1.5">
            Select Location
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {PLACES.map((item) => {
              const PlaceIcon = item.Icon
              const isSelected = place === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPlace(item.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition ${
                    isSelected
                      ? 'bg-[#133326] text-[#a3e635] border-[#133326]'
                      : 'bg-white text-[#1f2937] border-gray-200'
                  }`}
                >
                  <PlaceIcon size={13} />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-gray-500 block mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs text-[#1f2937] outline-none"
            >
              {WORK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] text-gray-500 block mb-1">
              Date
            </label>
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs text-[#1f2937] outline-none"
            />
          </div>
        </div>

        {/* Notepad-Style Quick Typing Area */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-amber-700">
            <span>Quick Notepad ({place} · {category})</span>
            <span>{note.length}/1000</span>
          </div>
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={`Type ${place.toLowerCase()} work, item details, labor names, materials, food, etc...`}
            className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-[#1f2937] leading-relaxed outline-none resize-y"
          />
        </div>

        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={`Amount (${sym}, optional)`}
            className="flex-1 min-w-0 bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-medium text-[#1f2937] outline-none"
          />
          <button
            type="submit"
            className="bg-[#133326] text-[#a3e635] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0"
          >
            <Plus size={14} /> Save Entry
          </button>
        </div>
      </form>

      {/* Date-wise Place Totals Strip */}
      <div className="grid grid-cols-3 gap-2">
        {PLACES.map((item) => (
          <div
            key={item.id}
            className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-2.5 text-center"
          >
            <p className="text-[10px] text-gray-500 truncate">{item.label}</p>
            <p className="text-xs font-semibold text-[#1f2937] mt-0.5">
              {money(placeTotalsSelectedDate[item.id] || 0, sym)}
            </p>
          </div>
        ))}
      </div>

      {/* Filters & Scope */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 flex-wrap">
          {['All', 'Home', 'Work Site', 'Shop'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setPlaceFilter(f)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition ${
                placeFilter === f
                  ? 'bg-[#133326] text-[#a3e635]'
                  : 'bg-[#f3f5f4] text-gray-600'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="bg-[#f3f5f4] p-0.5 rounded-full grid grid-cols-2 text-[10px]">
          <button
            type="button"
            onClick={() => setScopeMode('date')}
            className={`px-2.5 py-1 rounded-full font-medium ${
              scopeMode === 'date'
                ? 'bg-[#133326] text-white'
                : 'text-gray-600'
            }`}
          >
            Selected Date
          </button>
          <button
            type="button"
            onClick={() => setScopeMode('all')}
            className={`px-2.5 py-1 rounded-full font-medium ${
              scopeMode === 'all'
                ? 'bg-[#133326] text-white'
                : 'text-gray-600'
            }`}
          >
            All Dates
          </button>
        </div>
      </div>

      {/* Date-Wise Totals Summary when viewing All Dates or > 0 entries */}
      {dateSummaries.length > 0 && (
        <div className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-2.5 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
            Date-Wise Totals
          </p>
          <div className="space-y-1 max-h-28 overflow-y-auto">
            {dateSummaries.map((ds) => (
              <div
                key={ds.date}
                className="flex items-center justify-between text-[11px] bg-white rounded-xl px-2.5 py-1.5 border border-gray-100"
              >
                <span className="font-medium text-[#1f2937]">
                  {ds.date} ({ds.count})
                </span>
                <span className="font-semibold text-emerald-700">
                  {money(ds.total, sym)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Entries List */}
      <div className="space-y-2 max-h-72 overflow-y-auto">
        {scopedLogs.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-5">
            No {placeFilter === 'All' ? 'Work / Site / Shop' : placeFilter}{' '}
            entries for {scopeMode === 'date' ? selectedDate : 'any date'}.
          </p>
        ) : (
          scopedLogs.map((log) => (
            <div
              key={log.id}
              className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#133326] text-[#a3e635]">
                      {log.place}
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600">
                      {log.category}
                    </span>
                    <span className="text-[10px] text-gray-400">{log.date}</span>
                  </div>
                  <p className="text-xs text-[#1f2937] mt-1.5 whitespace-pre-wrap break-words leading-relaxed">
                    {log.note}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-xs font-semibold text-[#1f2937] mr-1">
                    {money(log.amount, sym)}
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(log)}
                    aria-label="Edit log entry"
                    className="p-1 text-gray-500 hover:text-[#1f2937]"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingId === log.id) setEditingId(null)
                      onDeleteWorkLog(log.id)
                    }}
                    aria-label="Delete log entry"
                    className="p-1 text-gray-400 hover:text-red-600"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {editingId === log.id && (
                <form
                  onSubmit={handleSaveEdit}
                  className="bg-white border border-gray-200 rounded-xl p-2.5 space-y-2"
                >
                  <div className="grid grid-cols-3 gap-1.5">
                    {PLACES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setEditPlace(item.id)}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                          editPlace === item.id
                            ? 'bg-[#133326] text-[#a3e635]'
                            : 'bg-[#f3f5f4] text-gray-600'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="w-full bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                    >
                      {WORK_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Details..."
                    className="w-full bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none resize-y"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      placeholder="Amount"
                      className="flex-1 min-w-0 bg-[#f3f5f4] rounded-lg p-2 text-xs outline-none"
                    />
                    <button className="bg-[#133326] text-[#a3e635] px-3 rounded-lg text-xs font-medium">
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="bg-[#f3f5f4] px-3 rounded-lg text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
