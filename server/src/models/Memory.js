import mongoose from 'mongoose'

const memorySchema = new mongoose.Schema(
  {
    connection: { type: mongoose.Schema.Types.ObjectId, ref: 'Connection', required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    thumbPayload: { type: String, required: true }, // encrypted chinna photo
    fullPayload: { type: String, required: true }, // encrypted periya photo
  },
  { timestamps: true }
)

memorySchema.index({ connection: 1, createdAt: -1 })

export default mongoose.model('Memory', memorySchema)