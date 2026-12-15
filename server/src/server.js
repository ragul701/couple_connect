import 'dotenv/config'
import dns from 'node:dns'
dns.setServers(['8.8.8.8', '1.1.1.1'])
import http from 'node:http'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import mongoose from 'mongoose'
import authRoutes from './routes/auth.js'
import connectRoutes from './routes/connect.js'
import chatRoutes from './routes/chat.js'
import pushRoutes from './routes/push.js'
import profileRoutes from './routes/profile.js'
import dataRoutes from './routes/data.js'
import memoriesRoutes from './routes/memories.js'
import { initSocket } from './socket.js'
import { initPush } from './push.js'
import { assertKey } from './crypto.js'
import { encryptOldMessages } from './migrateMessages.js'
import User from './models/User.js'

assertKey() // MESSAGE_KEY illana inge nillum
initPush()

const app = express()
app.set('trust proxy', 1)

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors())

// Photos-ku mattum 1 MB (idhu 100kb limit-ku MELA irukkanum)
app.use('/api/memories', express.json({ limit: '1mb' }), memoriesRoutes)

app.use(express.json({ limit: '100kb' }))

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' },
})

app.get('/', (req, res) => {
  res.send('Couple Connect API is running')
})

app.use('/api/auth', authLimiter, authRoutes)
app.use('/api/connect', connectRoutes)
app.use('/api/chat', chatRoutes)
app.use('/api/push', pushRoutes)
app.use('/api/profile', profileRoutes)
app.use('/api/data', dataRoutes)

const server = http.createServer(app)
initSocket(server)

const PORT = process.env.PORT || 5000

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('MongoDB connected to database:', mongoose.connection.name)

    try {
      await User.syncIndexes()
    } catch (err) {
      console.log('Index sync skipped:', err.message)
    }

    try {
      await encryptOldMessages()
    } catch (err) {
      console.log('Message encryption skipped:', err.message)
    }

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`)
    })
  })
  .catch((err) => console.error('MongoDB connection failed:', err.message))