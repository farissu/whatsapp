# API Documentation - Faris WhatsApp Dashboard

## 🔗 n8n Integration Endpoints

### 1. Incoming Messages Webhook (Dashboard → n8n)

Setiap pesan WhatsApp yang masuk akan otomatis dikirim ke webhook URL yang dikonfigurasi di dashboard.

**Method:** `POST`  
**URL:** Your configured webhook URL (e.g., `https://n8n-rqx8nprqay72.emas.sumopod.my.id/webhook-test/whatsapp`)

**Request Body:**
```json
{
  "chatId": "6281234567890@s.whatsapp.net",
  "sender": "Contact Name",
  "message": "Message content",
  "timestamp": 1734501234
}
```

**Setup:**
1. Login ke dashboard
2. Klik icon ☰ di sidebar
3. Pilih "API Integration"
4. Masukkan webhook URL n8n
5. Centang "Enable Webhook"
6. Klik "Save Settings"

---

### 2. Send Reply (n8n → WhatsApp)

Endpoint untuk mengirim balasan WhatsApp dari n8n.

**Method:** `POST`  
**URL:** `http://localhost:3000/api/webhook/send`  
**Headers:** 
```
Content-Type: application/json
```

**Request Body:**
```json
{
  "userId": 1,
  "chatId": "6281234567890@s.whatsapp.net",
  "message": "Your reply message"
}
```

**Response Success (200):**
```json
{
  "success": true,
  "message": "Message sent successfully"
}
```

**Response Error (400):**
```json
{
  "success": false,
  "error": "userId, chatId, and message are required"
}
```

**Response Error (500):**
```json
{
  "success": false,
  "error": "Failed to send message"
}
```

---

## 🧪 Testing dengan cURL

### Test Send Message:
```bash
curl -X POST http://localhost:3000/api/webhook/send \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 1,
    "chatId": "6288298476340@s.whatsapp.net",
    "message": "Hello from n8n!"
  }'
```

---

## 📋 n8n Workflow Example

### 1. Receive Message (Webhook Node)
- **Node Type:** Webhook
- **Method:** POST
- **Path:** `/webhook-test/whatsapp`
- **Response:** Return the last node

### 2. Process Message (Function Node)
```javascript
// Get incoming data
const chatId = items[0].json.chatId;
const sender = items[0].json.sender;
const message = items[0].json.message;

// Your logic here
let reply = `Hi ${sender}, you said: ${message}`;

return {
  chatId: chatId,
  message: reply
};
```

### 3. Send Reply (HTTP Request Node)
- **Method:** POST
- **URL:** `http://localhost:3000/api/webhook/send`
- **Headers:** `Content-Type: application/json`
- **Body:**
```json
{
  "userId": 1,
  "chatId": "{{ $json.chatId }}",
  "message": "{{ $json.message }}"
}
```

---

## 🔐 Security Notes

1. **No Authentication:** Endpoint `/api/webhook/send` tidak memerlukan autentikasi untuk kemudahan integrasi dengan n8n
2. **Production Setup:** Untuk production, pertimbangkan menambahkan:
   - API Key authentication
   - Rate limiting
   - IP whitelisting
   - HTTPS/SSL

---

## ⚠️ Important Notes

1. **chatId Format:** Gunakan format lengkap dengan `@s.whatsapp.net` (e.g., `6288298476340@s.whatsapp.net`)
2. **userId:** Default user ID adalah `1`. Cek di database jika ada multiple users
3. **Connection Status:** Pastikan WhatsApp sudah terkoneksi sebelum mengirim pesan
4. **Group Chats:** Untuk group chat, chatId akan berakhiran `@g.us`

---

## 📞 Support

Jika ada issue atau pertanyaan, cek:
- Server logs: `npm start`
- Database: PostgreSQL di port 5432
- Redis: Redis di port 6379
