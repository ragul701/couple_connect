import { useEffect, useState } from 'react'
import { FiHeart, FiGift, FiMapPin, FiStar, FiTrash2, FiPlus } from 'react-icons/fi'
import { api } from '../services/api'
import TabHeader from '../components/TabHeader'

const ICONS = {
  heart: { Icon: FiHeart, bg: 'bg-pink-100', fg: 'text-pink-600', label: 'Love' },
  gift: { Icon: FiGift, bg: 'bg-purple-100', fg: 'text-purple-700', label: 'Birthday' },
  trip: { Icon: FiMapPin, bg: 'bg-blue-100', fg: 'text-blue-700', label: 'Trip' },
  star: { Icon: FiStar, bg: 'bg-amber-100', fg: 'text-amber-700', label: 'Special' },
}

const DAY = 86400000
const MAX_ITEMS = 50

const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const today = () => {
  const n = new Date()
  return new Date(n.getFullYear(), n.getMonth(), n.getDate())
}
const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const pretty = (s) =>
  parse(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const newId = () =>
  crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// Adutha eppo varum
function nextDate(dateStr, repeat) {
  const base = parse(dateStr)
  if (repeat !== 'yearly') return base
  const t = today()
  let d = new Date(t.getFullYear(), base.getMonth(), base.getDate())
  if (d < t) d = new Date(t.getFullYear() + 1, base.getMonth(), base.getDate())
  return d
}

const leftLabel = (n) =>
  n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 0 ? 'Passed' : `${n} days`

const fieldClass =
  'w-full rounded-full border border-gray-200 px-5 py-3 text-sm outline-none focus:border-purple-500'

const primaryBtn =
  'w-full rounded-full bg-gradient-to-r from-[#7B3FF2] to-[#A66CFF] py-3 text-white font-semibold shadow-lg shadow-purple-300/50 active:scale-[0.98] transition disabled:opacity-60'

function Dates() {
  const [data, setData] = useState(undefined) // undefined = loading, null = innum set pannala
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const [startInput, setStartInput] = useState('')
  const [editingStart, setEditingStart] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [repeat, setRepeat] = useState('yearly')
  const [icon, setIcon] = useState('heart')

  const load = () =>
    api('/data/dates')
      .then((d) => setData(d.data))
      .catch((err) => {
        setData((prev) => (prev === undefined ? null : prev))
        setError(err.message)
      })

  useEffect(() => {
    load()
  }, [])

  // Partner maathinaalum theriya 20 second ku oru thadava refresh
  useEffect(() => {
    if (showForm || editingStart) return
    const timer = setInterval(load, 20000)
    return () => clearInterval(timer)
  }, [showForm, editingStart])

  const save = async (next) => {
    setData(next)
    setSaving(true)
    setError('')
    try {
      await api('/data/dates', { method: 'PUT', body: { data: next } })
    } catch (err) {
      setError(err.message)
      load()
    } finally {
      setSaving(false)
    }
  }

  const saveStart = async () => {
    if (!startInput) return setError('Please pick a date')
    await save({ startDate: startInput, items: data?.items || [] })
    setEditingStart(false)
  }

  const addItem = async () => {
    const name = title.trim()
    if (!name || !date) return setError('Enter a name and pick a date')
    if ((data?.items || []).length >= MAX_ITEMS) return setError('You reached the limit of 50 dates')

    await save({
      startDate: data.startDate,
      items: [...(data.items || []), { id: newId(), title: name.slice(0, 40), date, repeat, icon }],
    })
    setTitle('')
    setDate('')
    setRepeat('yearly')
    setIcon('heart')
    setShowForm(false)
  }

  const removeItem = (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return
    save({ startDate: data.startDate, items: data.items.filter((i) => i.id !== item.id) })
  }

  // Loading
  if (data === undefined) {
    return (
      <TabHeader title="Dates" subtitle="Loading...">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 border border-white/20 text-white">
          <FiHeart size={28} />
        </div>
      </TabHeader>
    )
  }

  // Mudhal thadava: start date set pannu
  if (!data?.startDate || editingStart) {
    return (
      <>
        <TabHeader
          title={editingStart ? 'Change our date' : 'Our story'}
          subtitle="When did you two get together?"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 border border-white/20 text-white">
            <FiHeart size={28} />
          </div>
        </TabHeader>

        <div className="-mt-6 relative rounded-t-[2rem] bg-white px-6 pt-8 pb-8">
          <label className="text-sm font-semibold text-gray-800">Our special day</label>
          <input
            type="date"
            value={startInput}
            max={toISO(today())}
            onChange={(e) => setStartInput(e.target.value)}
            className={`${fieldClass} mt-2`}
          />

          {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}

          <button onClick={saveStart} disabled={saving} className={`${primaryBtn} mt-5`}>
            {saving ? 'Saving...' : 'Save'}
          </button>

          {editingStart && (
            <button
              onClick={() => { setEditingStart(false); setError('') }}
              className="mt-3 w-full text-sm font-medium text-gray-500"
            >
              Cancel
            </button>
          )}
        </div>
      </>
    )
  }

  // Main screen
  const t = today()
  const start = parse(data.startDate)
  const days = Math.max(0, Math.floor((t - start) / DAY))

  const anniv = nextDate(data.startDate, 'yearly')
  const list = [
    {
      id: 'anniversary',
      title: 'Anniversary',
      date: data.startDate,
      icon: 'heart',
      derived: true,
      next: anniv,
      years: anniv.getFullYear() - start.getFullYear(),
    },
    ...(data.items || []).map((i) => ({ ...i, next: nextDate(i.date, i.repeat) })),
  ]
    .map((i) => ({ ...i, left: Math.round((i.next - t) / DAY) }))
    .sort((a, b) => {
      if (a.left < 0 !== b.left < 0) return a.left < 0 ? 1 : -1
      return a.left - b.left
    })

  return (
    <>
      <TabHeader
        title={`${days} ${days === 1 ? 'day' : 'days'}`}
        subtitle={`Together since ${pretty(data.startDate)}`}
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F06BA8] to-[#A66CFF] text-white shadow-xl rotate-6">
          <FiHeart size={28} />
        </div>
      </TabHeader>

      <div className="-mt-6 relative rounded-t-[2rem] bg-white px-6 pt-7 pb-8">
        <p className="mb-3 text-xs font-semibold text-gray-500">Coming up</p>

        <div className="space-y-2">
          {list.map((i) => {
            const { Icon, bg, fg } = ICONS[i.icon] || ICONS.star
            return (
              <div
                key={i.id}
                className={`flex items-center gap-3 rounded-2xl border border-gray-100 bg-white px-3 py-3 shadow-sm ${
                  i.left < 0 ? 'opacity-50' : ''
                }`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${bg} ${fg}`}>
                  <Icon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-900">{i.title}</p>
                  <p className="text-[11px] text-gray-500">
                    {i.derived ? `${i.years} ${i.years === 1 ? 'year' : 'years'} · ` : ''}
                    {pretty(toISO(i.next))}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    i.left === 0 ? 'bg-[#7B3FF2] text-white' : 'bg-purple-50 text-[#3C1F8F]'
                  }`}
                >
                  {leftLabel(i.left)}
                </span>
                {!i.derived && (
                  <button onClick={() => removeItem(i)} className="shrink-0 p-1 text-gray-400">
                    <FiTrash2 size={16} />
                  </button>
                )}
              </div>
            )
          })}
        </div>

        {showForm ? (
          <div className="mt-4 rounded-2xl border border-purple-200 bg-purple-50 p-4">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={40}
              placeholder="Name (e.g. Her birthday)"
              className={fieldClass}
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${fieldClass} mt-2`}
            />

            <div className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-white p-1">
              {[
                ['yearly', 'Every year'],
                ['once', 'Only once'],
              ].map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setRepeat(v)}
                  className={`rounded-full py-2 text-xs font-semibold transition ${
                    repeat === v ? 'bg-[#7B3FF2] text-white' : 'text-gray-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2">
              {Object.entries(ICONS).map(([key, { Icon, bg, fg, label }]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIcon(key)}
                  className={`flex flex-col items-center gap-1 rounded-xl border-2 py-2 transition ${
                    icon === key ? 'border-[#7B3FF2] bg-white' : 'border-transparent'
                  }`}
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full ${bg} ${fg}`}>
                    <Icon size={15} />
                  </span>
                  <span className="text-[10px] text-gray-600">{label}</span>
                </button>
              ))}
            </div>

            {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => { setShowForm(false); setError('') }}
                className="flex-1 rounded-full border border-gray-300 bg-white py-2.5 text-sm font-medium text-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={addItem}
                disabled={saving}
                className="flex-1 rounded-full bg-gradient-to-r from-[#7B3FF2] to-[#A66CFF] py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Add'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}
            <button
              onClick={() => { setShowForm(true); setError('') }}
              className={`${primaryBtn} mt-4 flex items-center justify-center gap-2`}
            >
              <FiPlus size={18} /> Add a date
            </button>
            <button
              onClick={() => { setStartInput(data.startDate); setEditingStart(true); setError('') }}
              className="mt-3 w-full text-xs font-medium text-purple-700"
            >
              Change our date
            </button>
          </>
        )}
      </div>
    </>
  )
}

export default Dates