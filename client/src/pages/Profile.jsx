import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FiUser, FiHeart, FiMessageCircle, FiCalendar, FiSettings, FiCamera, FiEdit2,
} from 'react-icons/fi'
import { api } from '../services/api'
import TabHeader from '../components/TabHeader'
import { MaleAvatar, FemaleAvatar } from '../components/Avatars'

const MOODS = ['😊', '🥰', '😍', '😴', '😢', '😡', '🤒', '🔥']
const DAY = 86400000

const getSaved = () => {
  try {
    return JSON.parse(localStorage.getItem('cc_user')) || {}
  } catch {
    return {}
  }
}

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

// Photo-vai nadula crop panni, chinna vattam JPEG-ah maathum
const toAvatar = async (file) => {
  const img = await loadImage(file)
  const side = Math.min(img.width, img.height)
  const sx = (img.width - side) / 2
  const sy = (img.height - side) / 2

  for (const [px, q] of [[256, 0.75], [256, 0.6], [200, 0.6], [160, 0.5]]) {
    const canvas = document.createElement('canvas')
    canvas.width = px
    canvas.height = px
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, px, px)
    ctx.drawImage(img, sx, sy, side, side, 0, 0, px, px)
    const url = canvas.toDataURL('image/jpeg', q)
    if (url.length <= 38_000) return url
  }
  throw new Error('Photo is too big')
}

const ago = (t) => {
  if (!t) return ''
  const m = Math.floor((Date.now() - new Date(t).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hr ago`
  return `${Math.floor(h / 24)} d ago`
}

const parseDay = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function Avatar({ src, gender, className }) {
  const Fallback = gender === 'Female' ? FemaleAvatar : MaleAvatar
  return (
    <div className={`overflow-hidden rounded-full bg-[#E6DBFF] ${className}`}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <Fallback />}
    </div>
  )
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-purple-50 text-[#7B3FF2]">
        <Icon size={17} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] text-gray-400">{label}</p>
        <p className="truncate text-sm font-semibold text-gray-900">{value}</p>
      </div>
    </div>
  )
}

function Profile() {
  const navigate = useNavigate()
  const fileRef = useRef(null)

  const [me, setMe] = useState(getSaved())
  const [partner, setPartner] = useState(undefined) // undefined = loading, null = not connected
  const [days, setDays] = useState(null) // null = date innum set pannala

  const [editBio, setEditBio] = useState(false)
  const [bioInput, setBioInput] = useState('')
  const [editMood, setEditMood] = useState(false)
  const [moodEmoji, setMoodEmoji] = useState('')
  const [moodText, setMoodText] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/profile')
      .then((d) => setMe(d.user))
      .catch(() => {})

    api('/profile/partner')
      .then((d) => setPartner(d.partner))
      .catch(() => setPartner(null))

    api('/data/dates')
      .then((d) => {
        if (!d.data?.startDate) return
        const diff = Math.floor((Date.now() - parseDay(d.data.startDate).getTime()) / DAY)
        setDays(Math.max(0, diff))
      })
      .catch(() => {})
  }, [])

  const pickPhoto = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setBusy(true)
    try {
      const avatar = await toAvatar(file)
      await api('/profile/avatar', { method: 'PUT', body: { avatar } })
      setMe((m) => ({ ...m, avatar }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const removePhoto = async () => {
    if (!window.confirm('Remove your profile photo?')) return
    setError('')
    setBusy(true)
    try {
      await api('/profile/avatar', { method: 'PUT', body: { avatar: null } })
      setMe((m) => ({ ...m, avatar: null }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const saveBio = async () => {
    setError('')
    setBusy(true)
    try {
      const bio = bioInput.trim()
      await api('/profile', { method: 'PUT', body: { bio } })
      setMe((m) => ({ ...m, bio }))
      setEditBio(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const saveMood = async (clear = false) => {
    setError('')
    setBusy(true)
    try {
      const emoji = clear ? '' : moodEmoji
      const text = clear ? '' : moodText.trim()
      await api('/profile', { method: 'PUT', body: { mood: { emoji, text } } })
      setMe((m) => ({
        ...m,
        mood: emoji || text ? { emoji, text, at: new Date().toISOString() } : null,
      }))
      setEditMood(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const since = me.createdAt
    ? new Date(me.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : '-'

  return (
    <>
      <TabHeader
        title={me.username || 'Your profile'}
        subtitle={me.bio || 'Your Couple Connect profile'}
        right={
          <button
            onClick={() => navigate('/app/settings')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 border border-white/20 text-white backdrop-blur-sm"
          >
            <FiSettings size={18} />
          </button>
        }
      >
        <div className="relative mx-auto h-24 w-24">
          <Avatar
            src={me.avatar}
            gender={me.gender}
            className="h-24 w-24 ring-4 ring-white/90 shadow-xl"
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-[#7B3FF2] text-white ring-2 ring-white disabled:opacity-60"
          >
            <FiCamera size={15} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={pickPhoto}
          />
        </div>
      </TabHeader>

      <div className="-mt-6 relative rounded-t-[2rem] bg-white px-6 pt-7 pb-8 space-y-3">
        {error && <p className="text-center text-xs text-red-500">{error}</p>}
        {busy && <p className="text-center text-xs text-gray-400">Saving...</p>}

        {/* Couple card */}
        {partner && (
          <div className="rounded-2xl border border-purple-100 bg-purple-50 px-4 py-4 text-center">
            <div className="flex items-center justify-center">
              <div className="flex flex-col items-center">
                <Avatar src={me.avatar} gender={me.gender} className="h-14 w-14 ring-2 ring-white" />
                <p className="mt-1 max-w-[90px] truncate text-xs font-semibold text-gray-800">
                  {me.username}
                </p>
              </div>
              <span className="-mx-1 mb-5 flex h-7 w-7 items-center justify-center rounded-full bg-[#F06BA8] text-white ring-2 ring-white">
                <FiHeart size={13} />
              </span>
              <div className="flex flex-col items-center">
                <Avatar src={partner.avatar} gender={partner.gender} className="h-14 w-14 ring-2 ring-white" />
                <p className="mt-1 max-w-[90px] truncate text-xs font-semibold text-gray-800">
                  {partner.username}
                </p>
              </div>
            </div>

            <p className="mt-3 text-sm font-semibold text-[#7B3FF2]">
              {days === null ? (
                <button onClick={() => navigate('/app/dates')} className="underline">
                  Add your special day in Dates
                </button>
              ) : (
                `${days} ${days === 1 ? 'day' : 'days'} together`
              )}
            </p>

            {partner.mood && (
              <p className="mt-2 text-xs text-gray-600">
                {partner.username} feels {partner.mood.emoji} {partner.mood.text}
                <span className="text-gray-400"> · {ago(partner.mood.at)}</span>
              </p>
            )}
            {partner.bio && <p className="mt-1 text-[11px] italic text-gray-500">"{partner.bio}"</p>}
          </div>
        )}

        {/* Bio */}
        <div className="rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-gray-400">About me</p>
            {!editBio && (
              <button
                onClick={() => { setBioInput(me.bio || ''); setEditBio(true) }}
                className="flex items-center gap-1 text-xs font-medium text-[#7B3FF2]"
              >
                <FiEdit2 size={12} /> Edit
              </button>
            )}
          </div>

          {editBio ? (
            <>
              <input
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                maxLength={100}
                placeholder="Write something about you"
                className="mt-2 w-full rounded-full border border-gray-200 px-4 py-2 text-sm outline-none focus:border-purple-500"
              />
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[10px] text-gray-400">{bioInput.length}/100</span>
                <div className="flex gap-2">
                  <button onClick={() => setEditBio(false)} className="text-xs text-gray-500">
                    Cancel
                  </button>
                  <button
                    onClick={saveBio}
                    disabled={busy}
                    className="rounded-full bg-[#7B3FF2] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    Save
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm text-gray-900">{me.bio || 'Nothing here yet'}</p>
          )}
        </div>

        {/* Mood */}
        <div className="rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-gray-400">My mood</p>
            {!editMood && (
              <button
                onClick={() => {
                  setMoodEmoji(me.mood?.emoji || '')
                  setMoodText(me.mood?.text || '')
                  setEditMood(true)
                }}
                className="flex items-center gap-1 text-xs font-medium text-[#7B3FF2]"
              >
                <FiEdit2 size={12} /> {me.mood ? 'Change' : 'Set'}
              </button>
            )}
          </div>

          {editMood ? (
            <>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MOODS.map((e) => (
                  <button
                    key={e}
                    onClick={() => setMoodEmoji(e)}
                    className={`h-9 w-9 rounded-full text-lg transition ${
                      moodEmoji === e ? 'bg-purple-100 ring-2 ring-[#7B3FF2]' : 'bg-gray-50'
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
              <input
                value={moodText}
                onChange={(e) => setMoodText(e.target.value)}
                maxLength={40}
                placeholder="Missing you, busy today..."
                className="mt-2 w-full rounded-full border border-gray-200 px-4 py-2 text-sm outline-none focus:border-purple-500"
              />
              <div className="mt-2 flex items-center justify-between">
                <button onClick={() => saveMood(true)} disabled={busy} className="text-xs text-red-500">
                  Clear
                </button>
                <div className="flex gap-2">
                  <button onClick={() => setEditMood(false)} className="text-xs text-gray-500">
                    Cancel
                  </button>
                  <button
                    onClick={() => saveMood(false)}
                    disabled={busy || (!moodEmoji && !moodText.trim())}
                    className="rounded-full bg-[#7B3FF2] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    Save
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm text-gray-900">
              {me.mood ? (
                <>
                  {me.mood.emoji} {me.mood.text}
                  <span className="text-xs text-gray-400"> · {ago(me.mood.at)}</span>
                </>
              ) : (
                'Not set'
              )}
            </p>
          )}
        </div>

        <Row icon={FiUser} label="Username" value={me.username || '-'} />
        <Row icon={FiUser} label="Gender" value={me.gender || '-'} />
        <Row icon={FiCalendar} label="Member since" value={since} />
        <Row
          icon={FiHeart}
          label="Partner"
          value={partner === undefined ? 'Loading...' : partner ? partner.username : 'Not connected yet'}
        />

        {partner ? (
          <button
            onClick={() => navigate('/chat')}
            className="mt-2 w-full flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#7B3FF2] to-[#A66CFF] py-3 text-white font-semibold shadow-lg shadow-purple-300/50 active:scale-[0.98] transition"
          >
            <FiMessageCircle size={18} />
            Open chat
          </button>
        ) : (
          partner === null && (
            <button
              onClick={() => navigate('/app/connect')}
              className="mt-2 w-full rounded-full bg-gradient-to-r from-[#7B3FF2] to-[#A66CFF] py-3 text-white font-semibold shadow-lg shadow-purple-300/50 active:scale-[0.98] transition"
            >
              Connect with your partner
            </button>
          )
        )}

        {me.avatar && (
          <button onClick={removePhoto} className="w-full text-xs font-medium text-red-500">
            Remove profile photo
          </button>
        )}
      </div>
    </>
  )
}

export default Profile