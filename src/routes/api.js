const express = require('express');
const router = express.Router();
const { authRequired } = require('../middleware/auth');
const { pool } = require('../config/database');

// API endpoint untuk get chat list (JSON) - grouped by chat_id
router.get('/chats', authRequired, async (req, res) => {
  try {
    const userId = req.session.userId;

    // Get recent chats (1 per contact/group, show last message + unread count)
    const messagesResult = await pool.query(`
      WITH latest_messages AS (
        SELECT 
          chat_id,
          MAX(timestamp) as max_timestamp
        FROM messages
        WHERE user_id = $1
        GROUP BY chat_id
      ),
      chat_names AS (
        SELECT DISTINCT ON (chat_id)
          chat_id,
          sender
        FROM messages
        WHERE user_id = $1 AND sender != 'Me'
        ORDER BY chat_id, timestamp ASC
      )
      SELECT 
        m.chat_id,
        COALESCE(cn.sender, m.sender) as sender,
        m.message,
        m.timestamp as last_timestamp,
        (SELECT COUNT(*) FROM messages WHERE user_id = $1 AND chat_id = m.chat_id AND is_read = FALSE) as unread_count
      FROM messages m
      INNER JOIN latest_messages lm ON m.chat_id = lm.chat_id AND m.timestamp = lm.max_timestamp
      LEFT JOIN chat_names cn ON m.chat_id = cn.chat_id
      WHERE m.user_id = $1
      ORDER BY m.timestamp DESC
      LIMIT 50
    `, [userId]);

    res.json({
      success: true,
      chats: messagesResult.rows
    });
  } catch (error) {
    console.error('API chats error:', error);
    res.status(500).json({ success: false, error: 'Gagal mengambil data chat' });
  }
});

// API endpoint untuk get messages dari 1 chat (detail)
router.get('/chats/:chatId/messages', authRequired, async (req, res) => {
  try {
    const userId = req.session.userId;
    const chatId = req.params.chatId;

    // Get all messages from this chat
    const messagesResult = await pool.query(`
      SELECT 
        id,
        sender,
        message,
        timestamp,
        received_at
      FROM messages
      WHERE user_id = $1 AND chat_id = $2
      ORDER BY timestamp ASC
    `, [userId, chatId]);

    // Get chat info
    const chatInfo = await pool.query(`
      SELECT sender, chat_id
      FROM messages
      WHERE user_id = $1 AND chat_id = $2
      ORDER BY timestamp DESC
      LIMIT 1
    `, [userId, chatId]);

    res.json({
      success: true,
      chatInfo: chatInfo.rows[0] || null,
      messages: messagesResult.rows
    });
  } catch (error) {
    console.error('API messages error:', error);
    res.status(500).json({ success: false, error: 'Gagal mengambil pesan' });
  }
});

// API endpoint untuk send message
router.post('/send-message', authRequired, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { chatId, message } = req.body;

    if (!chatId || !message) {
      return res.status(400).json({ success: false, error: 'chatId and message required' });
    }

    const { sendMessage } = require('../services/whatsappService');
    await sendMessage(userId, chatId, message);

    res.json({ success: true });
  } catch (error) {
    console.error('API send-message error:', error);
    res.status(500).json({ success: false, error: error.message || 'Gagal mengirim pesan' });
  }
});

// API endpoint untuk mark chat as read
router.post('/chats/:chatId/mark-read', authRequired, async (req, res) => {
  try {
    const userId = req.session.userId;
    const chatId = req.params.chatId;

    // Update all messages from this chat to is_read = true
    await pool.query(`
      UPDATE messages 
      SET is_read = TRUE 
      WHERE user_id = $1 AND chat_id = $2 AND is_read = FALSE
    `, [userId, chatId]);

    res.json({ success: true });
  } catch (error) {
    console.error('API mark-read error:', error);
    res.status(500).json({ success: false, error: 'Gagal mark as read' });
  }
});

// API endpoint untuk get WhatsApp status (JSON)
router.get('/wa-status', authRequired, async (req, res) => {
  try {
    const userId = req.session.userId;
    
    const statusResult = await pool.query(
      'SELECT is_connected, phone_number FROM whatsapp_sessions WHERE user_id = $1',
      [userId]
    );
    
    const status = statusResult.rows[0] || { is_connected: false };
    
    res.json({
      success: true,
      connected: status.is_connected,
      phoneNumber: status.phone_number
    });
  } catch (error) {
    console.error('API wa-status error:', error);
    res.status(500).json({ success: false, error: 'Gagal mengambil status' });
  }
});

// API endpoint untuk save webhook settings
router.post('/webhook-settings', authRequired, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { webhookUrl, isEnabled } = req.body;

    await pool.query(`
      INSERT INTO webhook_settings (user_id, webhook_url, is_enabled, updated_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
      ON CONFLICT (user_id)
      DO UPDATE SET 
        webhook_url = $2,
        is_enabled = $3,
        updated_at = CURRENT_TIMESTAMP
    `, [userId, webhookUrl, isEnabled]);

    res.json({ success: true });
  } catch (error) {
    console.error('API webhook-settings error:', error);
    res.status(500).json({ success: false, error: 'Gagal menyimpan webhook settings' });
  }
});

// API endpoint untuk get webhook settings
router.get('/webhook-settings', authRequired, async (req, res) => {
  try {
    const userId = req.session.userId;

    const result = await pool.query(`
      SELECT webhook_url, is_enabled
      FROM webhook_settings
      WHERE user_id = $1
    `, [userId]);

    const settings = result.rows[0] || { webhook_url: '', is_enabled: false };

    res.json({ success: true, settings });
  } catch (error) {
    console.error('API get webhook-settings error:', error);
    res.status(500).json({ success: false, error: 'Gagal mengambil webhook settings' });
  }
});

// API endpoint untuk n8n mengirim balasan WhatsApp (without auth)
router.post('/webhook/send', async (req, res) => {
  try {
    const { userId, chatId, message } = req.body;

    // Validasi input
    if (!userId || !chatId || !message) {
      return res.status(400).json({ 
        success: false, 
        error: 'userId, chatId, and message are required' 
      });
    }

    // Kirim pesan via WhatsApp
    const { sendMessage } = require('../services/whatsappService');
    await sendMessage(userId, chatId, message);

    res.json({ 
      success: true,
      message: 'Message sent successfully'
    });
  } catch (error) {
    console.error('API webhook send error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Failed to send message' 
    });
  }
});

module.exports = router;
