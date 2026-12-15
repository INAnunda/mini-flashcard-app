const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  // ดึงค่าจาก Header รูปแบบ: "Bearer <token>"
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  // ถ้าไม่มีบัตรผ่าน ส่ง 401 Unauthorized กลับไปทันที
  if (!token) {
    return res.status(401).json({ success: false, message: 'Access Denied: กรุณาเข้าสู่ระบบก่อน' });
  }

  // ตรวจสอบความถูกต้องและวันหมดอายุของบัตร
  jwt.verify(token, process.env.JWT_SECRET, (err, userPayload) => {
    if (err) {
      return res.status(403).json({ success: false, message: 'Token ไม่ถูกต้องหรือหมดอายุแล้ว' });
    }
    
    // แปะข้อมูล user (เช่น userId) ลงใน req เพื่อให้ Route ถัดไปเอาไปใช้ต่อได้
    req.user = userPayload;
    next(); // อนุญาตให้ผ่านประตูไปทำงานต่อได้
  });
}

module.exports = authenticateToken;