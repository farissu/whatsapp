require('dotenv').config();
const app = require('./src/app');
const { initDatabase } = require('./src/config/database');
const { autoReconnectWhatsApp } = require('./src/utils/autoReconnect');

const PORT = process.env.PORT || 3000;

// Initialize database then start server
initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server Faris berjalan di http://localhost:${PORT}`);
    console.log(`📱 Environment: ${process.env.NODE_ENV}`);
    
    // Auto-reconnect WhatsApp sessions
    autoReconnectWhatsApp();
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
