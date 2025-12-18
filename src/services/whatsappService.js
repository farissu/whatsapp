const makeWASocket = require('@whiskeysockets/baileys').default;
const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');
const { pool } = require('../config/database');
const redisClient = require('../config/redis');

// Store active connections per user
const activeConnections = new Map();

// Initialize WhatsApp connection for a user
async function initWhatsAppConnection(userId) {
  try {
    // Create auth directory
    const authDir = path.join(__dirname, '../../auth_info_baileys', `user_${userId}`);
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: false,
      browser: ['Faris Dashboard', 'Chrome', '1.0.0']
    });

    let qrCode = null;

    // Handle QR code generation
    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        // Generate QR code as data URL
        qrCode = await QRCode.toDataURL(qr);
        
        // Store QR in Redis with 60s expiry
        await redisClient.setEx(`wa_qr:${userId}`, 60, qrCode);
        
        // Store in database
        await pool.query(
          'INSERT INTO whatsapp_sessions (user_id, qr_code, is_connected) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET qr_code = $2, updated_at = CURRENT_TIMESTAMP',
          [userId, qrCode, false]
        );

        console.log(`✅ QR Code generated for user ${userId}`);
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        
        console.log('Connection closed. Status:', statusCode, 'Reconnect:', shouldReconnect);

        // Update database
        await pool.query(
          'UPDATE whatsapp_sessions SET is_connected = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2',
          [false, userId]
        );

        // Remove from active connections
        activeConnections.delete(userId);

        // If logged out from phone, cleanup and prepare for new QR
        if (statusCode === DisconnectReason.loggedOut) {
          console.log(`🚨 User ${userId} logged out from phone, cleaning up...`);
          
          // Delete auth directory to force new QR generation
          const authDir = path.join(__dirname, '../../auth_info_baileys', `user_${userId}`);
          if (fs.existsSync(authDir)) {
            fs.rmSync(authDir, { recursive: true });
            console.log(`✅ Auth directory deleted for user ${userId}`);
          }

          // Clear database session
          await pool.query(
            'UPDATE whatsapp_sessions SET is_connected = $1, phone_number = NULL, qr_code = NULL WHERE user_id = $2',
            [false, userId]
          );

          // Clear Redis
          await redisClient.del(`wa_status:${userId}`);
          await redisClient.del(`wa_qr:${userId}`);

          console.log(`✅ Session cleaned. User ${userId} can now scan new QR code.`);
        } else if (shouldReconnect) {
          // Reconnect after 3 seconds for other disconnections
          setTimeout(() => initWhatsAppConnection(userId), 3000);
        }
      } else if (connection === 'open') {
        console.log(`✅ WhatsApp connected for user ${userId}`);

        // Get phone number
        const phoneNumber = sock.user?.id?.split(':')[0] || 'Unknown';

        // Insert or update database
        await pool.query(
          `INSERT INTO whatsapp_sessions (user_id, is_connected, phone_number, last_connected) 
           VALUES ($1, $2, $3, CURRENT_TIMESTAMP) 
           ON CONFLICT (user_id) 
           DO UPDATE SET 
             is_connected = $2, 
             phone_number = $3, 
             last_connected = CURRENT_TIMESTAMP, 
             qr_code = NULL,
             updated_at = CURRENT_TIMESTAMP`,
          [userId, true, phoneNumber]
        );

        // Store in Redis
        await redisClient.set(`wa_status:${userId}`, 'connected');
        await redisClient.del(`wa_qr:${userId}`);

        // Store connection
        activeConnections.set(userId, sock);
      }
    });

    // Handle credentials update
    sock.ev.on('creds.update', saveCreds);

    // Handle incoming messages (untuk STEP 5)
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      console.log(`\n🔔 Event: ${type} | Count: ${messages.length}`);
      
      if (type === 'notify') {
        for (const msg of messages) {
          const chatId = msg.key.remoteJid;
          const sender = msg.pushName || chatId;
          const messageText = msg.message?.conversation || 
                             msg.message?.extendedTextMessage?.text || 
                             'Media/Other';
          
          console.log('🔍 MESSAGE DETAIL:', {
            fromMe: msg.key.fromMe,
            chatId,
            sender,
            messageText,
            messageType: Object.keys(msg.message || {}).join(', '),
            isGroup: chatId.endsWith('@g.us')
          });

          // Skip grup chat (hanya simpan personal chat)
          if (chatId.endsWith('@g.us')) {
            console.log('⏩ Skipped (group chat)\n');
            continue;
          }

          if (!msg.key.fromMe && msg.message) {
            // Convert timestamp to number (Baileys uses Long object)
            const timestamp = typeof msg.messageTimestamp === 'object' 
              ? parseInt(msg.messageTimestamp.toString()) 
              : msg.messageTimestamp;

            console.log('💾 Saving:', { userId, chatId, sender, messageText, timestamp });

            try {
              // Save to database
              const result = await pool.query(
                'INSERT INTO messages (user_id, chat_id, sender, message, timestamp) VALUES ($1, $2, $3, $4, $5) RETURNING id',
                [userId, chatId, sender, messageText, timestamp]
              );

              console.log(`✅ DB ID: ${result.rows[0].id} | 📩 ${sender}: ${messageText}`);

              // Send to webhook if enabled
              await sendToWebhook(userId, {
                chatId,
                sender,
                message: messageText,
                timestamp
              });
            } catch (error) {
              console.error('❌ Save Error:', error.message);
            }
          } else {
            console.log('⏩ Skipped (fromMe or no message)\n');
          }
        }
      }
    });

    return sock;
  } catch (error) {
    console.error('Error initializing WhatsApp:', error);
    throw error;
  }
}

// Get WhatsApp connection for user
function getConnection(userId) {
  return activeConnections.get(userId);
}

// Disconnect WhatsApp for user
async function disconnectWhatsApp(userId) {
  const sock = activeConnections.get(userId);
  
  if (sock) {
    await sock.logout();
    activeConnections.delete(userId);
    
    // Update database
    await pool.query(
      'UPDATE whatsapp_sessions SET is_connected = $1, phone_number = NULL, qr_code = NULL WHERE user_id = $2',
      [false, userId]
    );

    // Clear Redis
    await redisClient.del(`wa_status:${userId}`);
    await redisClient.del(`wa_qr:${userId}`);

    // Delete auth directory
    const authDir = path.join(__dirname, '../../auth_info_baileys', `user_${userId}`);
    if (fs.existsSync(authDir)) {
      fs.rmSync(authDir, { recursive: true });
    }

    return true;
  }

  return false;
}

// Send message to a chat
async function sendMessage(userId, chatId, message) {
  try {
    const sock = activeConnections.get(userId);
    
    if (!sock) {
      throw new Error('WhatsApp not connected');
    }

    // Send message
    await sock.sendMessage(chatId, { text: message });
    
    // Save to database as sent message
    const timestamp = Math.floor(Date.now() / 1000);
    await pool.query(
      'INSERT INTO messages (user_id, chat_id, sender, message, timestamp, is_read) VALUES ($1, $2, $3, $4, $5, $6)',
      [userId, chatId, 'Me', message, timestamp, true]
    );

    return true;
  } catch (error) {
    console.error('Error sending message:', error);
    throw error;
  }
}

// Send message data to webhook
async function sendToWebhook(userId, messageData) {
  try {
    // Get webhook settings for this user
    const result = await pool.query(
      'SELECT webhook_url, is_enabled FROM webhook_settings WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0 || !result.rows[0].is_enabled || !result.rows[0].webhook_url) {
      return; // No webhook configured or disabled
    }

    const webhookUrl = result.rows[0].webhook_url;

    // Send POST request to webhook
    const fetch = require('node-fetch');
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(messageData),
      timeout: 5000
    });

    if (response.ok) {
      console.log(`✅ Webhook sent to ${webhookUrl}`);
    } else {
      console.error(`❌ Webhook failed: ${response.status} ${response.statusText}`);
    }
  } catch (error) {
    console.error('❌ Webhook error:', error.message);
    // Don't throw error - webhook is optional
  }
}

module.exports = {
  initWhatsAppConnection,
  getConnection,
  disconnectWhatsApp,
  sendMessage,
  activeConnections
};
