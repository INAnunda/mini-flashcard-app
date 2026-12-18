require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('./db');
const authenticateToken = require('./middleware/auth');
const redisClient = require('./redisClient');

const app = express();
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'], // อนุญาตให้ส่ง Header ของ JWT มาได้
}));
app.use(express.json());

// ==========================================
// 1. AUTH ROUTES (ไม่ต้องใช้ Token)
// ==========================================

// [POST] สมัครสมาชิก (Register)
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลให้ครบทุกช่อง' });
  }

  try {
    // เข้ารหัส Password (ปั่น 10 รอบ)
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const result = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
      [username, email, passwordHash]
    );

    res.status(201).json({
      success: true,
      message: 'สมัครสมาชิกสำเร็จ',
      user: result.rows[0],
    });
  } catch (err) {
    // Error code 23505 ใน PostgreSQL คือข้อมูลซ้ำ (Unique violation เช่น email ซ้ำ)
    if (err.code === '23505') {
      return res.status(400).json({ success: false, message: 'Username หรือ Email นี้ถูกใช้งานแล้ว' });
    }
    console.error(err.message);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการสมัครสมาชิก' });
  }
});

// [POST] เข้าสู่ระบบ (Login) -> คืนค่า JWT
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    // 1. ค้นหา User จาก Email
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ success: false, message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    }

    // 2. เทียบรหัสผ่านที่กรอกกับ Hash ใน Database
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    }

    // 3. ออกบัตรผ่าน JWT (ฝัง userId ไว้ข้างใน และตั้งหมดอายุใน 1 วัน)
    const token = jwt.sign(
      { userId: user.id, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.status(200).json({
      success: true,
      token,
      user: { id: user.id, username: user.username, email: user.email },
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' });
  }
});

// ==========================================
// 2. PROTECTED FLASHCARD ROUTES + REDIS CACHING
// ==========================================

// [GET] ดึงคำศัพท์ (เช็กจาก Redis ก่อน ถ้าไม่มีค่อยดึงจาก PostgreSQL)
app.get('/api/cards', authenticateToken, async (req, res) => {
  const userId = req.user.userId;
  // ตั้งชื่อ Key แยกตาม User เพื่อไม่ให้ข้อมูลปนกัน เช่น "cards:user:1"
  const cacheKey = `cards:user:${userId}`;

  try {
    // 1. ค้นหาใน Redis ก่อน
    const cachedCards = await redisClient.get(cacheKey);

    if (cachedCards) {
      // [CACHE HIT] เจอข้อมูลใน RAM ส่งกลับทันที!
      return res.status(200).json({
        success: true,
        source: '⚡ Redis Cache',
        count: JSON.parse(cachedCards).length,
        data: JSON.parse(cachedCards),
      });
    }

    // 2. [CACHE MISS] ไม่เจอใน Redis -> วิ่งไป Query จาก PostgreSQL
    const result = await pool.query(
      'SELECT * FROM flashcards WHERE user_id = $1 ORDER BY id DESC',
      [userId]
    );

    // 3. บันทึกลง Redis ไว้ใช้ครั้งหน้า พร้อมตั้งเวลาหมดอายุ (EX: 60 วินาที)
    // Redis เก็บได้เฉพาะ String จึงต้องแปลง Array เป็น JSON String ก่อน
    await redisClient.set(cacheKey, JSON.stringify(result.rows), {
      EX: 60,
    });

    res.status(200).json({
      success: true,
      source: '🐢 PostgreSQL Database',
      count: result.rows.length,
      data: result.rows,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูล' });
  }
});

// [POST] เพิ่มคำศัพท์ใหม่ + ล้างแคชเก่า (Cache Invalidation)
app.post('/api/cards', authenticateToken, async (req, res) => {
  const { kanji, reading, meaning } = req.body;
  const userId = req.user.userId;

  if (!kanji || !meaning) {
    return res.status(400).json({ success: false, message: 'กรุณาระบุ kanji และ meaning' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO flashcards (user_id, kanji, reading, meaning) VALUES ($1, $2, $3, $4) RETURNING *',
      [userId, kanji, reading || '', meaning]
    );

    // ลบแคชเก่าทิ้ง เพื่อบังคับให้การ GET ครั้งต่อไปไปดึงข้อมูลใหม่ล่าสุดจาก DB
    await redisClient.del(`cards:user:${userId}`);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการบันทึกข้อมูล' });
  }
});

// [DELETE] ลบคำศัพท์ + ล้างแคชเก่า
app.delete('/api/cards/:id', authenticateToken, async (req, res) => {
  const cardId = parseInt(req.params.id);
  const userId = req.user.userId;

  try {
    const result = await pool.query(
      'DELETE FROM flashcards WHERE id = $1 AND user_id = $2 RETURNING *',
      [cardId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'ไม่พบคำศัพท์ หรือคุณไม่มีสิทธิ์ลบการ์ดนี้' });
    }

    // ลบแคชเก่าทิ้งเช่นกัน
    await redisClient.del(`cards:user:${userId}`);

    res.status(200).json({ success: true, message: 'ลบคำศัพท์เรียบร้อย' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการลบข้อมูล' });
  }
});
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(` Server: http://localhost:${PORT}`);
  console.log(` Cards API: http://localhost:${PORT}/api/cards`);
});