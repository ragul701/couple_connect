import mongoose from 'mongoose'

const coupleDataSchema = new mongoose.Schema(
  {
    connection: { type: mongoose.Schema.Types.ObjectId, ref: 'Connection', required: true },
    kind: { type: String, enum: ['dates', 'notes'], required: true },
    payload: { type: String, default: '' }, // encrypted
  },
  { timestamps: true }
)

coupleDataSchema.index({ connection: 1, kind: 1 }, { unique: true })

export default mongoose.model('CoupleData', coupleDataSchema)