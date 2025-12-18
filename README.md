# Faris - WhatsApp Dashboard MVP

Dashboard WhatsApp sederhana dengan fitur login, scan QR, dan lihat chat.

## Tech Stack

- Node.js + Express.js
- EJS (Server-side rendering)
- PostgreSQL (Database)
- Redis (Session & Cache)
- Baileys (WhatsApp Web automation)

## Setup & Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Start Database (Docker)

```bash
docker-compose up -d
```

### 3. Setup Environment

File `.env` sudah dibuat dengan konfigurasi default. Sesuaikan jika perlu.

### 4. Initialize Database

Database tables akan otomatis dibuat saat aplikasi pertama kali dijalankan.

### 5. Run Application

Development mode:
```bash
npm run dev
```

Production mode:
```bash
npm start
```

Aplikasi berjalan di: http://localhost:3000

## Fitur

### ✅ STEP 1 - Project Setup
- Struktur folder
- Express server
- EJS views
- PostgreSQL & Redis connection

### 🔄 STEP 2 - Authentication (Next)
- Login & Register
- Password hashing
- Session-based auth

### ⏳ STEP 3 - Dashboard
- Status WhatsApp
- List chat

### ⏳ STEP 4 - WhatsApp QR
- Generate & scan QR
- Connection status

### ⏳ STEP 5 - Chat List
- Simpan pesan ke DB
- Tampilkan di dashboard

## Project Structure

```
faris/
├── src/
│   ├── config/          # Database & Redis config
│   ├── middleware/      # Auth middleware
│   ├── routes/          # Express routes
│   ├── controllers/     # Business logic
│   └── app.js          # Express app setup
├── views/              # EJS templates
├── public/             # Static files (CSS, JS)
├── docker-compose.yml  # PostgreSQL & Redis
├── package.json
└── server.js          # Entry point
```

## Notes

- Database dijalankan via Docker
- Session disimpan di memory (untuk production, gunakan Redis session store)
- WhatsApp integration menggunakan Baileys library
