import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'

const router = express.Router()

const MIN_AGE = 18

const makeToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' })

const userData = (user) => ({
  id: user._id,
  username: user.username,
  gender: user.gender,
})

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const findByUsername = (username) =>
  User.findOne({ username: new RegExp(`^${escapeRegex(username)}$`, 'i') })

// "YYYY-MM-DD" format sariya, nijamaana date-ah nu paakkum
const parseDob = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null
  }
  return { y, m, d, date }
}

const ageOf = ({ y, m, d }) => {
  const now = new Date()
  let age = now.getUTCFullYear() - y
  const month = now.getUTCMonth() + 1
  if (month < m || (month === m && now.getUTCDate() < d)) age -= 1
  return age
}

router.post('/signup', async (req, res) => {
  try {
    const { username, password, gender, dateOfBirth } = req.body

    if (!username || !password || !gender || !dateOfBirth) {
      return res.status(400).json({ message: 'Please fill in all fields' })
    }

    const name = String(username).trim()

    if (name.length < 3) {
      return res.status(400).json({ message: 'Username must be at least 3 characters' })
    }

    if (String(password).length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' })
    }

    if (!['Male', 'Female'].includes(gender)) {
      return res.status(400).json({ message: 'Please select a gender' })
    }

    // Age check (18+)
    const dob = parseDob(dateOfBirth)
    if (!dob || dob.y < 1900) {
      return res.status(400).json({ message: 'Please enter a valid date of birth' })
    }
    if (dob.date > new Date()) {
      return res.status(400).json({ message: 'Date of birth cannot be in the future' })
    }
    if (ageOf(dob) < MIN_AGE) {
      return res
        .status(403)
        .json({ message: `You must be ${MIN_AGE} or older to use Couple Connect` })
    }

    const exists = await findByUsername(name)

    if (exists) {
      return res.status(409).json({ message: 'This username is already taken' })
    }

    const hashed = await bcrypt.hash(String(password), 10)

    const user = await User.create({
      username: name,
      password: hashed,
      gender,
      dateOfBirth: dob.date,
    })

    res.status(201).json({
      token: makeToken(user._id),
      user: userData(user),
    })
  } catch (err) {
    console.error('Signup error:', err.message)
    res.status(500).json({ message: 'Something went wrong. Please try again.' })
  }
})

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body

    if (!username || !password) {
      return res.status(400).json({
        message: 'Please enter your username and password',
      })
    }

    const user = await findByUsername(String(username).trim())

    const ok = user
      ? await bcrypt.compare(String(password), user.password)
      : false

    if (!ok) {
      return res.status(401).json({
        message: 'Incorrect username or password',
      })
    }

    // Update last login time in MongoDB
    user.lastLoginAt = new Date()
    await user.save()

    res.json({
      token: makeToken(user._id),
      user: userData(user),
    })
  } catch (err) {
    console.error('Login error:', err.message)
    res.status(500).json({
      message: 'Something went wrong. Please try again.',
    })
  }
})

export default router