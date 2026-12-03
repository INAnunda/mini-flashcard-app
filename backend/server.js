// โหลดค่า config จากไฟล์ .env มาไว้ใน process.env
require('dotenv').config();

const express = require('express');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // อนุญาตให้รับส่งข้อมูลแบบ JSON ได้

// สร้าง Route พื้นฐานสำหรับทดสอบ
app.get('/', (req, res) => {
  res.json({ message: "Welcome to Flashcard API!" });
});

// ดึงค่า PORT จาก .env (ถ้าไม่มีให้ใช้ 5000 แทน)
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});