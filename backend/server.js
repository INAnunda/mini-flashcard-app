require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db'); // เรียกใช้ตัวเชื่อมต่อ Database

const app = express();
app.use(cors());
app.use(express.json());

// 1. [GET] ดึงคำศัพท์ทั้งหมดจาก PostgreSQL
app.get('/api/cards', async (req, res) => {
  try {
    // สั่ง Query ดึงข้อมูลเรียงตาม ID ล่าสุดขึ้นก่อน
    const result = await pool.query('SELECT * FROM flashcards ORDER BY id DESC');
    
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (err) {
    console.error('Database Error:', err.message);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูล' });
  }
});

// 2. [POST] เพิ่มคำศัพท์ใหม่ลง PostgreSQL
app.post('/api/cards', async (req, res) => {
  const { kanji, reading, meaning } = req.body;

  if (!kanji || !meaning) {
    return res.status(400).json({
      success: false,
      message: 'กรุณาระบุ kanji และ meaning ให้ครบถ้วน',
    });
  }

  try {
    // ชั่วคราว: กำหนด user_id = 1 (inn_dev ที่เราสร้างไว้ใน Day 6) ไปก่อนจนกว่าจะทำระบบ JWT Login ใน Day 8
    const tempUserId = 1;

    // ใช้ Parameterized Query ($1, $2, ...) ป้องกัน SQL Injection และใช้ RETURNING * เพื่อเอาข้อมูลที่เพิ่งสร้างกลับมาแสดง
    const query = `
      INSERT INTO flashcards (user_id, kanji, reading, meaning)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    const values = [tempUserId, kanji, reading || '', meaning];

    const result = await pool.query(query, values);

    res.status(201).json({
      success: true,
      data: result.rows[0],
    });
  } catch (err) {
    console.error('Database Error:', err.message);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการบันทึกข้อมูล' });
  }
});

// 3. [DELETE] ลบคำศัพท์ตาม ID ออกจาก PostgreSQL
app.delete('/api/cards/:id', async (req, res) => {
  const cardId = parseInt(req.params.id);

  try {
    const result = await pool.query(
      'DELETE FROM flashcards WHERE id = $1 RETURNING *',
      [cardId]
    );

    // ถ้า rowCount เป็น 0 แปลว่าไม่มี ID นี้อยู่ใน Database
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'ไม่พบคำศัพท์นี้ในระบบ' });
    }

    res.status(200).json({
      success: true,
      message: 'ลบคำศัพท์ออกจากฐานข้อมูลเรียบร้อย',
      deleted: result.rows[0],
    });
  } catch (err) {
    console.error('Database Error:', err.message);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการลบข้อมูล' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(` Server: http://localhost:${PORT}`);
  console.log(` Cards API: http://localhost:${PORT}/api/cards`);
});