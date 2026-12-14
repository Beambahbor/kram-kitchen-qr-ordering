'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Delete, ArrowLeft } from 'lucide-react';
import { api, setStaffToken } from '@/lib/client';
import CoastalBeachBackdrop from '@/components/CoastalBeachBackdrop';

export default function StaffLoginView({ onLoginSuccess }) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submitLogin = async (targetUser = username, targetPin = pin) => {
    if (!targetPin.trim() || loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await api.staffLogin({
        username: targetUser.trim(),
        pin: targetPin.trim(),
      });
      setStaffToken(res.token);
      onLoginSuccess(res.staff);
    } catch (err) {
      setError(err.message);
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  const handleDigit = (digit) => {
    if (pin.length >= 6 || loading) return;
    const next = pin + digit;
    setPin(next);
    setError('');
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitLogin();
  };

  return (
    <div className="relative min-h-screen text-white flex flex-col">
      <CoastalBeachBackdrop />

      <header className="sticky top-0 z-30 bg-[#0B2259]/30 backdrop-blur-md">
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-sky-100/90 hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <img
              src="/sailom-sign-logo.png"
              alt="สายลม บางปู"
              className="h-7 w-auto rounded-[5px] shadow-[0_3px_10px_rgba(6,17,38,0.45)] ring-1 ring-white/20"
            />
          </button>
          <span className="px-3 py-1 rounded-full bg-white/12 border border-white/20 font-display font-semibold text-[11px] sm:text-xs text-sky-100">
            สำหรับพนักงานเท่านั้น
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md sheet-liquid-glass rounded-[28px] p-6 sm:p-7 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/30 text-[#7DD3FC] flex items-center justify-center mx-auto shadow-inner">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="font-display font-extrabold text-2xl text-white [text-shadow:0_1px_6px_rgba(3,10,28,0.6)]">
              เข้าสู่ระบบหลังบ้าน
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/85">
              กรอกชื่อผู้ใช้และรหัส PIN พนักงานเพื่อเข้าใช้งาน
            </p>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="staff-username"
                className="block text-xs font-semibold text-sky-100/90 mb-1.5"
              >
                ชื่อผู้ใช้ (เว้นว่างได้หากใช้ PIN ประจำตัว)
              </label>
              <input
                id="staff-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอกชื่อผู้ใช้พนักงาน"
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#061533]/55 border border-white/25 focus:border-[#7DD3FC] outline-none text-sm text-white placeholder:text-sky-200/50 transition"
              />
            </div>

            <div>
              <label htmlFor="staff-pin" className="block text-xs font-semibold text-sky-100/90 mb-1.5">
                รหัส PIN 4–6 หลัก
              </label>
              <input
                id="staff-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoComplete="current-password"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••"
                className="w-full px-3.5 py-3 rounded-[12px] bg-[#061533]/55 border border-white/25 focus:border-[#7DD3FC] outline-none text-center text-xl tracking-[0.5em] font-numeral font-bold text-[#7DD3FC] placeholder:text-sky-200/40 transition"
              />
            </div>

            {/* Touch-friendly iOS Liquid Glass PIN Keypad */}
            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="tile-liquid-glass h-12 rounded-[14px] font-numeral font-semibold text-lg text-white cursor-pointer"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className="tile-liquid-glass h-12 rounded-[14px] text-xs font-display font-bold text-sky-100/85 cursor-pointer"
              >
                ล้าง
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="tile-liquid-glass h-12 rounded-[14px] font-numeral font-semibold text-lg text-white cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="ลบตัวเลข"
                className="tile-liquid-glass h-12 rounded-[14px] text-sky-100/90 flex items-center justify-center cursor-pointer"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-semibold text-rose-100 bg-rose-600/80 border border-rose-300/40 px-3.5 py-2.5 rounded-[12px] text-center"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || pin.length < 4}
              className="w-full py-3 rounded-[14px] bg-white hover:bg-sky-50 text-[#061533] font-display font-extrabold text-sm shadow-lg transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {loading ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบพนักงาน'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
