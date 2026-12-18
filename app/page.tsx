"use client";
import { useState, useEffect } from "react";
import Flashcard from "@/components/Flashcard";

interface Card {
  id: number;
  kanji: string;
  reading: string;
  meaning: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function Home() {
  // State สำหรับ Auth
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  // State สำหรับ Flashcards & คะแนน
  const [cards, setCards] = useState<Card[]>([]);
  const [source, setSource] = useState(""); // เอาไว้โชว์ว่าดึงมาจาก Redis หรือ PostgreSQL
  const [score, setScore] = useState({ known: 0, unknown: 0 });

  // State สำหรับฟอร์มเพิ่มคำศัพท์ใหม่
  const [newKanji, setNewKanji] = useState("");
  const [newReading, setNewReading] = useState("");
  const [newMeaning, setNewMeaning] = useState("");

  // 1. โหลด Token จากเครื่องตอนเปิดเว็บครั้งแรก
  useEffect(() => {
    const savedToken = localStorage.getItem("jwt_token");
    if (savedToken) {
      setToken(savedToken);
    }
  }, []);

  // 2. เมื่อมี Token ให้ดึงข้อมูลคำศัพท์จาก Backend ทันที
  useEffect(() => {
    if (token) {
      fetchCards(token);
    }
  }, [token]);

  // ฟังก์ชันยิง API ดึงคำศัพท์ (แนบ JWT ใน Header)
  const fetchCards = async (currentToken: string) => {
    try {
      const res = await fetch(`${API_URL}/api/cards`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${currentToken}`,
        },
      });

      if (res.status === 401 || res.status === 403) {
        // Token หมดอายุหรือไม่ถูกต้อง -> เตะออกให้ Login ใหม่
        handleLogout();
        return;
      }

      const data = await res.json();
      if (data.success) {
        setCards(data.data);
        setSource(data.source);
      }
    } catch (err) {
      console.error("Failed to fetch cards:", err);
    }
  };

  // ฟังก์ชันยิง API Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.message || "Login failed");
        return;
      }

      // เก็บ Token ลงเครื่องและอัปเดต State
      localStorage.setItem("jwt_token", data.token);
      setToken(data.token);
    } catch (err) {
      setAuthError("ไม่สามารถเชื่อมต่อ Backend ได้");
    }
  };

  // ฟังก์ชันเพิ่มคำศัพท์ใหม่
  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newKanji || !newMeaning) return;

    try {
      const res = await fetch(`${API_URL}/api/cards`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          kanji: newKanji,
          reading: newReading,
          meaning: newMeaning,
        }),
      });

      if (res.ok) {
        setNewKanji("");
        setNewReading("");
        setNewMeaning("");
        fetchCards(token); // โหลดรายการใหม่ (Backend ล้างแคช Redis ให้แล้ว)
      }
    } catch (err) {
      console.error("Error adding card:", err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("jwt_token");
    setToken(null);
    setCards([]);
    setSource("");
  };

  const handleScoreUpdate = (result: "remember" | "forget") => {
    setScore((prev) => ({
      ...prev,
      known: result === "remember" ? prev.known + 1 : prev.known,
      unknown: result === "forget" ? prev.unknown + 1 : prev.unknown,
    }));
  };

  // ถ้ายังไม่มี Token ให้แสดงหน้า Login
  if (!token) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-xl shadow-md border border-slate-100 w-full max-w-md">
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Login to Study Deck</h1>
          <p className="text-sm text-slate-500 mb-6">ใช้อีเมลและรหัสผ่านที่ Register ไว้ใน Day 8</p>

          {authError && (
            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg mb-4">{authError}</div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
                placeholder="ananda@test.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg font-medium transition-colors"
            >
              Sign In
            </button>
          </form>
        </div>
      </main>
    );
  }

  // ถ้ามี Token แล้ว ให้แสดงหน้า Dashboard คำศัพท์จริง
  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-4xl mx-auto">
        <header className="flex flex-wrap justify-between items-center gap-4 mb-8 bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">My Study Deck</h1>
            <p className="text-slate-500 text-sm mt-1">
              Data Source: <span className="font-semibold text-blue-600">{source || "Loading..."}</span>
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex gap-3 text-center">
              <div className="bg-green-50 px-4 py-2 rounded-lg">
                <p className="text-xs text-green-600 font-bold">จำได้</p>
                <p className="text-xl font-bold text-green-700">{score.known}</p>
              </div>
              <div className="bg-red-50 px-4 py-2 rounded-lg">
                <p className="text-xs text-red-600 font-bold">จำไม่ได้</p>
                <p className="text-xl font-bold text-red-700">{score.unknown}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-500 hover:text-red-600 border border-slate-200 px-3 py-2 rounded-lg"
            >
              Logout
            </button>
          </div>
        </header>

        {/* ฟอร์มเพิ่มคำศัพท์ใหม่ลง Database */}
        <form onSubmit={handleAddCard} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 mb-8 flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Kanji / คำศัพท์"
            value={newKanji}
            onChange={(e) => setNewKanji(e.target.value)}
            required
            className="flex-1 min-w-[140px] border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
          />
          <input
            type="text"
            placeholder="คำอ่าน (Hiragana)"
            value={newReading}
            onChange={(e) => setNewReading(e.target.value)}
            className="flex-1 min-w-[140px] border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
          />
          <input
            type="text"
            placeholder="ความหมาย"
            value={newMeaning}
            onChange={(e) => setNewMeaning(e.target.value)}
            required
            className="flex-1 min-w-[140px] border border-slate-300 rounded-lg px-3 py-2 text-slate-800"
          />
          <button
            type="submit"
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-medium"
          >
            + Add Card
          </button>
        </form>

        {/* แสดงการ์ดจาก PostgreSQL / Redis */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {cards.map((card) => (
            <Flashcard
              key={card.id}
              kanji={card.kanji}
              reading={card.reading}
              meaning={card.meaning}
              onResult={handleScoreUpdate}
            />
          ))}
        </div>
      </div>
    </main>
  );
}