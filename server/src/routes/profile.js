import express from 'express'
import User from '../models/User.js'
import auth from '../middleware/auth.js'
import { findMyConnection } from './chat.js'
import { encryptJson, decryptJson } from '../crypto.js'

const router = express.Router()

const PREFIX = 'data:image/jpeg;base64,'
const B64 = /^[A-Za-z0-9+/=]+$/

// Client anuppura photo sariyaana JPEG-ah nu check pannum
const validJpeg = (s, max) =>
  typeof s === 'string' &&
  s.length <= max &&
  s.startsWith(`${PREFIX}/9j/`) &&
  B64.test(s.slice(PREFIX.length))

const readAvatar = (user) => {
  if (!user?.avatarPayload) return null
  try {
    return decryptJson(user.avatarPayload).d
  } catch {
    return null
  }
}

const publicProfile = (user) => ({
  id: String(user._id),
  username: user.username,
  gender: user.gender,
  bio: user.bio || '',
  mood:
    user.mood?.emoji || user.mood?.text
      ? { emoji: user.mood.emoji || '', text: user.mood.text || '', at: user.mood.at || null }
      : null,
  avatar: readAvatar(user),
})

// Naan: profile
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password +avatarPayload')
    if (!user) return res.status(404).json({ message: 'User not found' })

    res.json({ user: { ...publicProfile(user), createdAt: user.createdAt } })
  } catch (err) {
    console.error('Profile error:', err.message)
    res.status(500).json({ message: 'Unable to load profile' })
  }
})

// Bio and mood maathu
router.put('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const { bio, mood } = req.body || {}

    if (bio !== undefined) {
      if (typeof bio !== 'string') return res.status(400).json({ message: 'Invalid bio' })
      user.bio = bio.trim().slice(0, 100)
    }

    if (mood !== undefined) {
      const emoji = String(mood?.emoji || '').slice(0, 8)
      const text = String(mood?.text || '').trim().slice(0, 40)
      if (!emoji && !text) {
        user.mood = { emoji: '', text: '', at: undefined }
      } else {
        user.mood = { emoji, text, at: new Date() }
      }
    }

    await user.save()
    res.json({ ok: true })
  } catch (err) {
    console.error('Profile update error:', err.message)
    res.status(500).json({ message: 'Unable to save profile' })
  }
})

// Profile photo maathu / neekku
router.put('/avatar', auth, async (req, res) => {
  try {
    const { avatar } = req.body || {}
    const user = await User.findById(req.user.id)
    if (!user) return res.status(404).json({ message: 'User not found' })

    if (avatar === null) {
      user.avatarPayload = undefined
    } else if (validJpeg(avatar, 40_000)) {
      user.avatarPayload = encryptJson({ d: avatar })
    } else {
      return res.status(400).json({ message: 'Invalid photo' })
    }

    await user.save()
    res.json({ ok: true })
  } catch (err) {
    console.error('Avatar error:', err.message)
    res.status(500).json({ message: 'Unable to save photo' })
  }
})

// Partner-oda profile
router.get('/partner', auth, async (req, res) => {
  try {
    const conn = await findMyConnection(req.user.id)
    if (!conn) return res.status(403).json({ message: 'Connect with your partner first' })

    const partnerId =
      String(conn.from._id) === String(req.user.id) ? conn.to._id : conn.from._id

    const partner = await User.findById(partnerId).select('-password +avatarPayload')
    if (!partner) return res.status(404).json({ message: 'Partner not found' })

    res.json({ partner: publicProfile(partner) })
  } catch (err) {
    console.error('Partner profile error:', err.message)
    res.status(500).json({ message: 'Unable to load partner profile' })
  }
})

export default router