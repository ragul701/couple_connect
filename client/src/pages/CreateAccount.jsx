import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiEye, FiEyeOff, FiCheck } from 'react-icons/fi'
import { api } from '../services/api'
import AuthLayout from '../components/AuthLayout'

const MIN_AGE = 18

const pad = (n) => String(n).padStart(2, '0')
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Indha date-ku 18 vayasu aagiducha nu paakkum
const isAdult = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return false
  const now = new Date()
  let age = now.getFullYear() - y
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1
  return age >= MIN_AGE
}

// Idhukku apram pirandha dates select panna mudiyaadhu
const maxDob = (() => {
  const t = new Date()
  return toISO(new Date(t.getFullYear() - MIN_AGE, t.getMonth(), t.getDate()))
})()

function MaleAvatar() {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full">
      <path d="M10 64c0-12 9-19 22-19s22 7 22 19z" fill="#5B8DEF" />
      <rect x="28" y="36" width="8" height="10" rx="3" fill="#F2BE98" />
      <circle cx="32" cy="27" r="11" fill="#F5C9A6" />
      <path d="M20.5 26c-1-9 5-15 11.5-15s12.5 6 11.5 15c-2.5-4.5-6.5-6.5-11.5-6.5S23 21.5 20.5 26z" fill="#2B2340" />
      <circle cx="28" cy="28" r="1.2" fill="#2B2340" />
      <circle cx="36" cy="28" r="1.2" fill="#2B2340" />
      <path d="M29 32.5c1.8 1.5 4.2 1.5 6 0" stroke="#C9825B" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function FemaleAvatar() {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full">
      <path d="M17 30c0-11 6-19 15-19s15 8 15 19v17c0 3-3 5-6 5H23c-3 0-6-2-6-5z" fill="#4A2A5E" />
      <path d="M10 64c0-12 9-19 22-19s22 7 22 19z" fill="#F06BA8" />
      <rect x="28" y="36" width="8" height="10" rx="3" fill="#F2BE98" />
      <circle cx="32" cy="27" r="11" fill="#F5C9A6" />
      <path d="M20.5 27c.5-9 5.5-14 11.5-14s11 5 11.5 14c-4-2-8-6-11.5-7.5C28.5 21 24.5 25 20.5 27z" fill="#4A2A5E" />
      <circle cx="28" cy="29" r="1.2" fill="#2B2340" />
      <circle cx="36" cy="29" r="1.2" fill="#2B2340" />
      <path d="M29 33c1.8 1.5 4.2 1.5 6 0" stroke="#C9825B" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function CreateAccount() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [dob, setDob] = useState('')
  const [gender, setGender] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleContinue = async () => {
    if (!username.trim() || !password || !dob || !gender) {
      setError('Please fill in all fields')
      return
    }
    if (username.trim().length < 3) {
      setError('Username must be at least 3 characters')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    if (!isAdult(dob)) {
      setError(`You must be ${MIN_AGE} or older to use Couple Connect`)
      return
    }

    setError('')
    setLoading(true)
    try {
      const data = await api('/auth/signup', {
        method: 'POST',
        body: { username: username.trim(), password, gender, dateOfBirth: dob },
      })

      localStorage.setItem('cc_token', data.token)
      localStorage.setItem('cc_user', JSON.stringify(data.user))

      // invite link la vandhu account create pannina, thirumba invite page ku anuppu
      const pending = localStorage.getItem('pendingInvite')
      if (pending) {
        localStorage.removeItem('pendingInvite')
        navigate(`/invite/${pending}`, { replace: true })
      } else {
        navigate('/app/profile', { replace: true })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'mt-2 mb-4 w-full rounded-full border border-gray-200 px-5 py-3 text-sm outline-none focus:border-purple-500'

  const genders = [
    { value: 'Male', Avatar: MaleAvatar },
    { value: 'Female', Avatar: FemaleAvatar },
  ]

  return (
    <AuthLayout
      title="Better together"
      subtitle="Create your account and start your private chat."
    >
      <label className="text-sm font-semibold text-gray-800">Username</label>
      <input
        type="text"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Your username"
        className={inputClass}
      />

      <label className="text-sm font-semibold text-gray-800">Password</label>
      <div className="relative mt-2 mb-4">
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
          className="w-full rounded-full border border-gray-200 px-5 py-3 pr-12 text-sm outline-none focus:border-purple-500"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
        >
          {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
        </button>
      </div>

      <label className="text-sm font-semibold text-gray-800">Date of birth</label>
      <input
        type="date"
        value={dob}
        max={maxDob}
        min="1900-01-01"
        onChange={(e) => setDob(e.target.value)}
        className={`${inputClass} mb-1`}
      />
      <p className="mb-4 ml-2 text-[11px] text-gray-500">You must be {MIN_AGE} or older.</p>

      <label className="text-sm font-semibold text-gray-800">Gender</label>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {genders.map(({ value, Avatar }) => {
          const selected = gender === value
          return (
            <button
              key={value}
              type="button"
              onClick={() => setGender(value)}
              className={`relative flex items-center justify-center gap-2 rounded-2xl border-2 px-2 py-2 transition ${
                selected
                  ? 'border-[#7B3FF2] bg-purple-50 shadow-md'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <span
                className={`w-9 h-9 shrink-0 rounded-full overflow-hidden bg-purple-100 transition ${
                  selected ? '' : 'grayscale opacity-60'
                }`}
              >
                <Avatar />
              </span>
              <span
                className={`text-sm font-semibold ${
                  selected ? 'text-[#7B3FF2]' : 'text-gray-700'
                }`}
              >
                {value}
              </span>

              {selected && (
                <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#7B3FF2] text-white ring-2 ring-white flex items-center justify-center">
                  <FiCheck size={11} />
                </span>
              )}
            </button>
          )
        })}
      </div>

      {error && <p className="mt-3 text-xs text-red-500 text-center">{error}</p>}

      <button
        onClick={handleContinue}
        disabled={loading}
        className="mt-5 w-full rounded-full bg-gradient-to-r from-[#7B3FF2] to-[#A66CFF] py-3 text-white font-semibold shadow-lg shadow-purple-300/50 active:scale-[0.98] transition disabled:opacity-60"
      >
        {loading ? 'Creating account...' : 'Continue Now'}
      </button>

      <p className="mt-auto pt-6 text-center text-xs text-gray-600">
        Already have an account?{' '}
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="font-bold text-black"
        >
          Sign In
        </button>
      </p>
    </AuthLayout>
  )
}

export default CreateAccount