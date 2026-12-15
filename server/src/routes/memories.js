import express from 'express'
import mongoose from 'mongoose'
import rateLimit from 'express-rate-limit'
import auth from '../middleware/auth.js'
import Memory from '../models/Memory.js'
import { findMyConnection } from './chat.js'
import { encryptJson, decryptJson } from '../crypto.js'

const router = express.Router()

const PAGE = 48
const MAX_PER_COUPLE = 150
const PREFIX = 'data:image/jpeg;base64,'
const B64 = /^[A-Za-z0-9+/=]+$/

// Client anuppura photo sariyaana JPEG-ah nu check pannum
const validJpeg = (s, max) =>
  typeof s === 'string' &&
  s.length <= max &&
  s.startsWith(`${PREFIX}/9j/`) &&
  B64.test(s.slice(PREFIX.length))

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many uploads. Please try again later.' },
})

const connectionOf = async (req, res) => {
  const conn = await findMyConnection(req.user.id)
  if (!conn) res.status(403).json({ message: 'Connect with your partner first' })
  return conn
}

// Photos list (chinna photos). ?skip=48 pottaal adutha page
router.get('/', auth, async (req, res) => {
  try {
    const conn = await connectionOf(req, res)
    if (!conn) return

    const skip = Math.max(0, Number(req.query.skip) || 0)
    const [docs, total] = await Promise.all([
      Memory.find({ connection: conn._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(PAGE)
        .select('by thumbPayload createdAt'),
      Memory.countDocuments({ connection: conn._id }),
    ])

    const items = []
    for (const d of docs) {
      try {
        items.push({
          id: String(d._id),
          by: String(d.by),
          at: d.createdAt,
          thumb: decryptJson(d.thumbPayload).d,
        })
      } catch {
        /* padikka mudiyaadha photo-ah thavirkkum */
      }
    }

    res.json({ items, total, max: MAX_PER_COUPLE, hasMore: skip + docs.length < total })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// Oru photo-oda periya version
router.get('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' })
    const conn = await connectionOf(req, res)
    if (!conn) return

    const doc = await Memory.findOne({ _id: req.params.id, connection: conn._id })
    if (!doc) return res.status(404).json({ message: 'Not found' })

    res.json({ full: decryptJson(doc.fullPayload).d })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// Upload
router.post('/', auth, uploadLimiter, async (req, res) => {
  try {
    const conn = await connectionOf(req, res)
    if (!conn) return

    const { thumb, full } = req.body || {}
    if (!validJpeg(thumb, 80_000) || !validJpeg(full, 900_000)) {
      return res.status(400).json({ message: 'Invalid photo' })
    }

    const count = await Memory.countDocuments({ connection: conn._id })
    if (count >= MAX_PER_COUPLE) {
      return res.status(400).json({ message: `Album is full (${MAX_PER_COUPLE} photos)` })
    }

    const doc = await Memory.create({
      connection: conn._id,
      by: req.user.id,
      thumbPayload: encryptJson({ d: thumb }),
      fullPayload: encryptJson({ d: full }),
    })

    res.status(201).json({
      item: { id: String(doc._id), by: String(doc.by), at: doc.createdAt, thumb },
    })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// Neenga upload panna photo-vai neenga mattum delete pannalam
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' })
    const conn = await connectionOf(req, res)
    if (!conn) return

    const removed = await Memory.findOneAndDelete({
      _id: req.params.id,
      connection: conn._id,
      by: req.user.id,
    })
    if (!removed) return res.status(404).json({ message: 'Not found' })

    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

export default router