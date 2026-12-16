const { createClient } = require('redis');
require('dotenv').config();

const redisClient = createClient({
  url: process.env.REDIS_URL,
});

redisClient.on('error', (err) => console.error('Redis Client Error:', err));

// สั่งเชื่อมต่อทันทีที่ไฟล์ถูกเรียกใช้
(async () => {
  try {
    await redisClient.connect();
    console.log('⚡ Connected to Redis successfully!');
  } catch (err) {
    console.error('❌ Failed to connect Redis:', err.message);
  }
})();

module.exports = redisClient;