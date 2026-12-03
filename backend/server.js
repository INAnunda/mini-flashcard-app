require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// จำลองฐานข้อมูลชั่วคราวด้วย Array (Mock Data)
let flashcards = [
  { id: 1, kanji: "食べる", reading: "たべる", meaning: "กิน" },
  { id: 2, kanji: "飲む", reading: "のむ", meaning: "ดื่ม" }
];

// 1. [GET] ดึงคำศัพท์ทั้งหมด
app.get('/api/cards', (req, res) => {
  res.status(200).json({
    success: true,
    count: flashcards.length,
    data: flashcards
  });
});

// 2. [POST] เพิ่มคำศัพท์ใหม่
app.post('/api/cards', (req, res) => {
  const { kanji, reading, meaning } = req.body;

  // Validation: เช็กว่าส่งข้อมูลมาครบไหม ถ้าไม่ครบส่ง 400 Bad Request
  if (!kanji || !meaning) {
    return res.status(400).json({ 
      success: false, 
      message: "กรุณาระบุ kanji และ meaning ให้ครบถ้วน" 
    });
  }

  const newCard = {
    id: flashcards.length + 1,
    kanji,
    reading: reading || "",
    meaning
  };

  flashcards.push(newCard);

  // ส่ง 201 Created กลับไปพร้อมข้อมูลที่เพิ่งสร้าง
  res.status(201).json({
    success: true,
    data: newCard
  });
});

// 3. [DELETE] ลบคำศัพท์ตาม ID (แถมให้ครบสูตร CRUD)
app.delete('/api/cards/:id', (req, res) => {
  const cardId = parseInt(req.params.id);
  const index = flashcards.findIndex(c => c.id === cardId);

  if (index === -1) {
    return res.status(404).json({ success: false, message: "ไม่พบคำศัพท์นี้" });
  }

  flashcards.splice(index, 1);
  res.status(200).json({ success: true, message: "ลบคำศัพท์เรียบร้อย" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});