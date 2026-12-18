import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    password: { type: String, required: true },
    gender: { type: String, enum: ['Male', 'Female'], required: true },
    dateOfBirth: { type: Date }, // pazhaya users-ku illa, adhanaala required illa
    contact: { type: String, trim: true },
    lastLoginAt: { type: Date, default: null },

    // Profile
    bio: { type: String, default: '', maxlength: 100 },
    mood: {
      emoji: { type: String, default: '' },
      text: { type: String, default: '' },
      at: { type: Date },
    },
    avatarPayload: { type: String, select: false }, // encrypted photo
  },
  { timestamps: true }
)

export default mongoose.model('User', userSchema)