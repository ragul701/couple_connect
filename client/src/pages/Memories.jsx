import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { FiPlus, FiTrash2, FiX, FiImage } from 'react-icons/fi'
import { api } from '../services/api'
import TabHeader from '../components/TabHeader'

const getMe = () => {
  try {
    return JSON.parse(localStorage.getItem('cc_user')) || {}
  } catch {
    return {}
  }
}

const MAX_AT_ONCE = 10

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read this photo'))
    }
    img.src = url
  })

// Photo-vai chinnadhaa aakki JPEG-ah maathum
const toJpeg = (img, max, quality) => {
  const scale = Math.min(1, max / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.width * scale))
  canvas.height = Math.max(1, Math.round(img.height * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

const prepare = async (file) => {
  const img = await loadImage(file)
  const thumb = toJpeg(img, 320, 0.7)

  let full = ''
  for (const [size, q] of [[1280, 0.75], [1280, 0.6], [1024, 0.6], [800, 0.5]]) {
    full = toJpeg(img, size, q)
    if (full.length <= 700_000) break
  }
  return { thumb, full }
}

const when = (t) =>
  new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

function Memories() {
  const { partner } = useOutletContext()
  const myId = String(getMe().id || '')
  const partnerName = partner || 'Partner'

  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [max, setMax] = useState(150)
  const [hasMore, setHasMore] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const [viewing, setViewing] = useState(null) // { item, full }
  const [fullLoading, setFullLoading] = useState(false)
  const fileRef = useRef(null)

  const loadFirst = () =>
    api('/memories')
      .then((d) => {
        setItems(d.items)
        setTotal(d.total)
        setMax(d.max)
        setHasMore(d.hasMore)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoaded(true))

  useEffect(() => {
    loadFirst()
  }, [])

  const loadMore = async () => {
    try {
      const d = await api(`/memories?skip=${items.length}`)
      setItems((prev) => [...prev, ...d.items.filter((n) => !prev.some((p) => p.id === n.id))])
      setHasMore(d.hasMore)
      setTotal(d.total)
    } catch (err) {
      setError(err.message)
    }
  }

  const onPick = async (e) => {
    const files = [...e.target.files].slice(0, MAX_AT_ONCE)
    e.target.value = ''
    if (!files.length) return

    setError('')
    let done = 0
    for (let i = 0; i < files.length; i++) {
      setProgress(`Uploading ${i + 1} of ${files.length}...`)
      try {
        const body = await prepare(files[i])
        const res = await api('/memories', { method: 'POST', body })
        setItems((prev) => [res.item, ...prev])
        setTotal((t) => t + 1)
        done++
      } catch (err) {
        setError(err.message)
        break
      }
    }
    setProgress('')
    if (done && done < files.length) setError(`${done} of ${files.length} photos uploaded`)
  }

  const open = async (item) => {
    setViewing({ item, full: null })
    setFullLoading(true)
    try {
      const d = await api(`/memories/${item.id}`)
      setViewing({ item, full: d.full })
    } catch (err) {
      setViewing(null)
      setError(err.message)
    } finally {
      setFullLoading(false)
    }
  }

  const remove = async () => {
    if (!viewing || !window.confirm('Delete this photo for both of you?')) return
    const id = viewing.item.id
    try {
      await api(`/memories/${id}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((i) => i.id !== id))
      setTotal((t) => Math.max(0, t - 1))
      setViewing(null)
    } catch (err) {
      setError(err.message)
    }
  }

  const subtitle = !loaded
    ? 'Loading...'
    : total
    ? `${total} ${total === 1 ? 'photo' : 'photos'}`
    : 'Keep your moments together'

  return (
    <>
      <TabHeader title="Memories" subtitle={subtitle}>
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 border border-white/20 text-white backdrop-blur-sm">
          <FiImage size={28} />
        </div>
      </TabHeader>

      <div className="-mt-6 relative rounded-t-[2rem] bg-white px-4 pt-7 pb-8">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={onPick}
        />

        <button
          onClick={() => fileRef.current?.click()}
          disabled={!!progress || total >= max}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#7B3FF2] to-[#A66CFF] py-3 text-white font-semibold shadow-lg shadow-purple-300/50 active:scale-[0.98] transition disabled:opacity-60"
        >
          <FiPlus size={18} />
          {progress || 'Add photos'}
        </button>

        {total >= max && (
          <p className="mt-2 text-center text-xs text-gray-500">Your album is full ({max} photos).</p>
        )}
        {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}

        {loaded && items.length === 0 && (
          <p className="py-10 text-center text-sm text-gray-500">
            No photos yet. Add your first memory together.
          </p>
        )}

        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {items.map((i) => (
            <button
              key={i.id}
              onClick={() => open(i)}
              className="aspect-square overflow-hidden rounded-xl bg-purple-50"
            >
              <img src={i.thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>

        {hasMore && (
          <button onClick={loadMore} className="mt-4 w-full text-sm font-medium text-purple-700">
            Load more
          </button>
        )}
      </div>

      {/* Full-screen viewer */}
      {viewing && (
        <div className="absolute inset-0 z-40 flex flex-col bg-black">
          <div className="flex items-center justify-between px-4 pt-6 pb-3 text-white">
            <button
              onClick={() => setViewing(null)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"
            >
              <FiX size={20} />
            </button>
            <div className="text-center text-xs">
              <p className="font-semibold">
                {viewing.item.by === myId ? 'You' : partnerName}
              </p>
              <p className="text-white/70">{when(viewing.item.at)}</p>
            </div>
            {viewing.item.by === myId ? (
              <button
                onClick={remove}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"
              >
                <FiTrash2 size={17} />
              </button>
            ) : (
              <span className="h-9 w-9" />
            )}
          </div>

          <div className="relative min-h-0 flex-1">
            <img
              src={viewing.full || viewing.item.thumb}
              alt=""
              className={`h-full w-full object-contain ${viewing.full ? '' : 'blur-sm'}`}
            />
            {fullLoading && (
              <p className="absolute bottom-6 left-0 right-0 text-center text-xs text-white/80">
                Loading...
              </p>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export default Memories