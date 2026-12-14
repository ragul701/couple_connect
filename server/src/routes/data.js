import express from 'express'
import auth from '../middleware/auth.js'
import CoupleData from '../models/CoupleData.js'
import { findMyConnection } from './chat.js'
import { encryptJson, decryptJson } from '../crypto.js'

const router = express.Router()

const KINDS = ['dates', 'notes']
const MAX_BYTES = 90 * 1024

// Rendu partner-um paakkura shared data-vai edukkum
router.get('/:kind', auth, async (req, res) => {
  try {
    const { kind } = req.params
    if (!KINDS.includes(kind)) return res.status(404).json({ message: 'Not found' })

    const conn = await findMyConnection(req.user.id)
    if (!conn) return res.status(403).json({ message: 'Connect with your partner first' })

    const doc = await CoupleData.findOne({ connection: conn._id, kind })

    let data = null
    if (doc?.payload) {
      try {
        data = decryptJson(doc.payload)
      } catch {
        data = null
      }
    }
    res.json({ data })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// Save pannum (encrypt aagi)
router.put('/:kind', auth, async (req, res) => {
  try {
    const { kind } = req.params
    if (!KINDS.includes(kind)) return res.status(404).json({ message: 'Not found' })

    const conn = await findMyConnection(req.user.id)
    if (!conn) return res.status(403).json({ message: 'Connect with your partner first' })

    const data = req.body?.data
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ message: 'Invalid data' })
    }
    if (Buffer.byteLength(JSON.stringify(data)) > MAX_BYTES) {
      return res.status(413).json({ message: 'Too much data' })
    }

    await CoupleData.findOneAndUpdate(
      { connection: conn._id, kind },
      { payload: encryptJson(data) },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    )
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

export default router