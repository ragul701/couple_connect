import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { FiCheck, FiPlus, FiTrash2 } from 'react-icons/fi'
import { api } from '../services/api'
import TabHeader from '../components/TabHeader'

const getMe = () => {
  try {
    return JSON.parse(localStorage.getItem('cc_user')) || {}
  } catch {
    return {}
  }
}

const newId = () =>
  crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

const norm = (d) => ({
  bucket: Array.isArray(d?.bucket) ? d.bucket : [],
  notes: Array.isArray(d?.notes) ? d.notes : [],
})

const MAX_BUCKET = 100
const MAX_NOTES = 80

const when = (t) =>
  new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

function Notes() {
  const { partner } = useOutletContext()
  const myId = String(getMe().id || '')
  const partnerName = partner || 'Partner'

  const [data, setData] = useState(undefined) // undefined = loading
  const [tab, setTab] = useState('bucket') // bucket | notes
  const [wish, setWish] = useState('')
  const [noteText, setNoteText] = useState('')
  const [error, setError] = useState('')
  const busy = useRef(0)

  const load = () =>
    api('/data/notes')
      .then((d) => setData(norm(d.data)))
      .catch((err) => {
        setData((prev) => prev ?? norm(null))
        setError(err.message)
      })

  useEffect(() => {
    load()
  }, [])

  // Partner maathinaalum theriya 15 second ku oru thadava refresh
  useEffect(() => {
    const timer = setInterval(() => {
      if (!busy.current) load()
    }, 15000)
    return () => clearInterval(timer)
  }, [])

  // Maatram: mudhalla udane screen-la kaattum, appuram latest data mela apply panni save pannum
  const mutate = async (fn) => {
    setError('')
    busy.current += 1
    setData((prev) => fn(norm(prev)))
    try {
      const res = await api('/data/notes')
      const next = fn(norm(res.data))
      await api('/data/notes', { method: 'PUT', body: { data: next } })
      setData(next)
    } catch (err) {
      setError(err.message)
      load()
    } finally {
      busy.current -= 1
    }
  }

  const addWish = () => {
    const text = wish.trim()
    if (!text) return
    if ((data?.bucket.length || 0) >= MAX_BUCKET) return setError('Bucket list is full (100 wishes)')

    const item = { id: newId(), text: text.slice(0, 200), done: false, by: myId, at: Date.now() }
    setWish('')
    mutate((d) =>
      d.bucket.some((i) => i.id === item.id) ? d : { ...d, bucket: [...d.bucket, item] }
    )
  }

  const setDone = (id, done) =>
    mutate((d) => ({ ...d, bucket: d.bucket.map((i) => (i.id === id ? { ...i, done } : i)) }))

  const removeWish = (id) =>
    mutate((d) => ({ ...d, bucket: d.bucket.filter((i) => i.id !== id) }))

  const addNote = () => {
    const text = noteText.trim()
    if (!text) return
    if ((data?.notes.length || 0) >= MAX_NOTES) return setError('Notes are full (80 notes)')

    const note = { id: newId(), text: text.slice(0, 500), by: myId, at: Date.now() }
    setNoteText('')
    mutate((d) =>
      d.notes.some((n) => n.id === note.id) ? d : { ...d, notes: [note, ...d.notes] }
    )
  }

  const removeNote = (id) => {
    if (!window.confirm('Delete this note?')) return
    mutate((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) }))
  }

  const bucket = data?.bucket || []
  const notes = data?.notes || []
  const doneCount = bucket.filter((i) => i.done).length
  const sortedBucket = [...bucket].sort((a, b) => Number(a.done) - Number(b.done))

  const subtitle =
    data === undefined
      ? 'Loading...'
      : tab === 'bucket'
      ? bucket.length
        ? `${doneCount} of ${bucket.length} done`
        : 'Dreams you want to live together'
      : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`

  const by = (id) => (id === myId ? 'You' : partnerName)

  return (
    <>
      <TabHeader title="Our notes" subtitle={subtitle}>
        <div className="mx-auto flex max-w-[260px] rounded-full border border-white/20 bg-white/15 p-1 backdrop-blur-sm">
          {[
            ['bucket', 'Bucket list'],
            ['notes', 'Notes'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => { setTab(key); setError('') }}
              className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
                tab === key ? 'bg-white text-[#3C1F8F]' : 'text-purple-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </TabHeader>

      <div className="-mt-6 relative rounded-t-[2rem] bg-white px-6 pt-7 pb-8">
        {tab === 'bucket' ? (
          <>
            {data !== undefined && sortedBucket.length === 0 && (
              <p className="py-6 text-center text-sm text-gray-500">
                Nothing here yet. Add your first wish together.
              </p>
            )}

            <div className="space-y-2">
              {sortedBucket.map((i) => (
                <div
                  key={i.id}
                  className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white px-3 py-3 shadow-sm"
                >
                  <button
                    onClick={() => setDone(i.id, !i.done)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                      i.done ? 'border-[#7B3FF2] bg-[#7B3FF2] text-white' : 'border-purple-300 bg-white'
                    }`}
                  >
                    {i.done && <FiCheck size={14} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`break-words text-sm ${
                        i.done ? 'text-gray-400 line-through' : 'text-gray-900'
                      }`}
                    >
                      {i.text}
                    </p>
                    <p className="text-[10px] text-gray-400">Added by {by(i.by)}</p>
                  </div>
                  <button onClick={() => removeWish(i.id)} className="shrink-0 p-1 text-gray-400">
                    <FiTrash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              <input
                value={wish}
                onChange={(e) => setWish(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addWish()}
                maxLength={200}
                placeholder="Add a wish"
                className="min-w-0 flex-1 rounded-full border border-gray-200 px-5 py-3 text-sm outline-none focus:border-purple-500"
              />
              <button
                onClick={addWish}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#7B3FF2] to-[#A66CFF] text-white shadow-lg shadow-purple-300/50 active:scale-95 transition"
              >
                <FiPlus size={20} />
              </button>
            </div>
          </>
        ) : (
          <>
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Write a note for each other..."
              className="w-full resize-none rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-purple-500"
            />
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[10px] text-gray-400">{noteText.length}/500</span>
              <button
                onClick={addNote}
                className="rounded-full bg-gradient-to-r from-[#7B3FF2] to-[#A66CFF] px-5 py-2 text-sm font-semibold text-white shadow-md active:scale-95 transition"
              >
                Add note
              </button>
            </div>

            {data !== undefined && notes.length === 0 && (
              <p className="py-6 text-center text-sm text-gray-500">No notes yet.</p>
            )}

            <div className="mt-3 space-y-2">
              {notes.map((n) => {
                const mine = n.by === myId
                return (
                  <div
                    key={n.id}
                    className={`rounded-2xl border px-4 py-3 ${
                      mine ? 'border-purple-200 bg-purple-50' : 'border-pink-100 bg-pink-50'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words text-sm text-gray-900">{n.text}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-gray-500">
                      <span>
                        {by(n.by)} · {when(n.at)}
                      </span>
                      {mine && (
                        <button onClick={() => removeNote(n.id)} className="p-1 text-gray-400">
                          <FiTrash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}
      </div>
    </>
  )
}

export default Notes