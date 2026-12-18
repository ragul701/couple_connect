import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Message from './models/Message.js'
import { findMyConnection, serialize } from './routes/chat.js'
import { encryptJson, decryptJson } from './crypto.js'
import { sendPush } from './push.js'

// false pannina popup-la message text theriyaadhu, "New message" nu mattum varum
const SHOW_PREVIEW = true

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: true },
    transports: ['websocket', 'polling'],
  })

  // Login token check
  io.use((socket, next) => {
    try {
      const decoded = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET)
      socket.userId = String(decoded.id)
      next()
    } catch {
      next(new Error('Unauthorized'))
    }
  })

  const sendPresence = async (room) => {
    const sockets = await io.in(room).fetchSockets()
    io.to(room).emit('presence', [...new Set(sockets.map((s) => s.userId))])
  }

  io.on('connection', async (socket) => {
    const conn = await findMyConnection(socket.userId)
    if (!conn) {
      socket.emit('chat:error', 'You are not connected yet')
      socket.disconnect()
      return
    }

    const room = String(conn._id)
    const iAmFrom = String(conn.from._id) === socket.userId
    const myName = iAmFrom ? conn.from.username : conn.to.username
    const partnerId = String(iAmFrom ? conn.to._id : conn.from._id)

    socket.join(room)
    sendPresence(room)

    // Message anuppu: udane anuppum, DB save background-la, appuram popup
    socket.on('message:send', (data, ack) => {
      try {
        const type = data?.type === 'location' ? 'location' : 'text'
        const body = { text: '', lat: undefined, lng: undefined, replyText: '' }

        if (type === 'text') {
          body.text = String(data?.text || '').trim().slice(0, 2000)
          if (!body.text) return
        } else {
          const lat = Number(data?.lat)
          const lng = Number(data?.lng)
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
          body.lat = lat
          body.lng = lng
        }

        let replyFrom
        if (data?.replyTo?.text) {
          body.replyText = String(data.replyTo.text).slice(0, 200)
          if (mongoose.isValidObjectId(data.replyTo.from)) replyFrom = data.replyTo.from
        }

        const msg = new Message({
          connection: conn._id,
          from: socket.userId,
          type,
          payload: encryptJson(body),
          replyFrom,
          createdAt: new Date(),
        })

        io.to(room).emit('message:new', serialize(msg))
        ack?.({ ok: true })

        msg
          .save()
          .then(() => {
            // Partner-ku popup (app paathundu irundha, phone-ae anuppaadhu)
            const preview =
              !SHOW_PREVIEW
                ? 'New message'
                : type === 'location'
                ? 'Shared a location'
                : body.text.length > 80
                ? `${body.text.slice(0, 80)}...`
                : body.text

            return sendPush(partnerId, {
              kind: 'message',
              title: myName,
              body: preview,
              url: '/chat',
              tag: 'chat',
            })
          })
          .catch((err) => {
            console.error('Message save / push failed:', err.message)
            socket.emit('chat:notice', 'A message could not be saved')
          })
      } catch {
        ack?.({ ok: false })
      }
    })

    // Save aagura varaikkum konjam wait pannum (seen / reaction udane vandha)
    const findMessage = async (id) => {
      for (let i = 0; i < 4; i++) {
        const m = await Message.findOne({ _id: id, connection: conn._id })
        if (m) return m
        await sleep(400)
      }
      return null
    }

    // Edit, delete, react, seen
    const update = async (id, change) => {
      try {
        const msg = await findMessage(id)
        if (!msg) return
        if (change(msg) === false) return
        await msg.save()
        io.to(room).emit('message:update', serialize(msg))
      } catch {
        /* ignore */
      }
    }

    socket.on('message:edit', ({ id, text }) =>
      update(id, (m) => {
        const value = String(text || '').trim().slice(0, 2000)
        if (String(m.from) !== socket.userId || m.deleted || m.type !== 'text' || !value) return false
        const body = decryptJson(m.payload)
        body.text = value
        m.payload = encryptJson(body)
        m.edited = true
      })
    )

    socket.on('message:delete', ({ id }) =>
      update(id, (m) => {
        if (String(m.from) !== socket.userId) return false
        m.deleted = true
        m.payload = ''
        m.reaction = null
      })
    )

    socket.on('message:react', ({ id, emoji }) =>
      update(id, (m) => {
        m.reaction = m.reaction === emoji ? null : String(emoji).slice(0, 8)
      })
    )

    socket.on('message:seen', ({ id }) =>
      update(id, (m) => {
        if (String(m.from) === socket.userId || m.status === 'seen') return false
        m.status = 'seen'
      })
    )

    socket.on('typing', (isTyping) => {
      socket.to(room).emit('typing', { userId: socket.userId, isTyping: !!isTyping })
    })

    socket.on('disconnect', () => sendPresence(room))
  })

  return io
}