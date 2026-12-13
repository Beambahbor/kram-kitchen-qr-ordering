'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Delete, ArrowLeft } from 'lucide-react';
import { api, setStaffToken } from '@/lib/client';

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
    <div className="min-h-screen bg-sailom-flow text-white flex flex-col">
      <header className="max-w-5xl w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.push('/')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-sky-100/85 hover:text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>กลับหน้าร้านสายลม</span>
        </button>
        <span className="font-display font-bold text-sm text-white/90">สำหรับพนักงานเท่านั้น</span>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md card-shell rounded-[18px] p-6 sm:p-7 shadow-2xl space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-[12px] bg-[#0D1F4D] text-white flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="font-display font-extrabold text-2xl text-[#0D1B36]">
              เข้าสู่ระบบหลังบ้าน
            </h1>
            <p className="text-xs sm:text-sm text-[#4B5870]">
              กรอกชื่อผู้ใช้และรหัส PIN พนักงานเพื่อเข้าใช้งาน
            </p>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="staff-username"
                className="block text-xs font-bold text-[#0D1B36] mb-1"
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
                className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
              />
            </div>

            <div>
              <label htmlFor="staff-pin" className="block text-xs font-bold text-[#0D1B36] mb-1">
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
                className="w-full px-3.5 py-3 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-center text-xl tracking-[0.5em] font-display font-bold text-[#0D1B36] tabular-nums"
              />
            </div>

            {/* Touch-friendly POS PIN Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="h-11 rounded-[10px] bg-white border border-[#E4E0CC] hover:bg-[#EEF5FF] active:bg-[#DCEAFE] font-display font-bold text-base text-[#0D1B36] transition cursor-pointer tabular-nums"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className="h-11 rounded-[10px] bg-white border border-[#E4E0CC] hover:bg-[#F2EFE0] text-xs font-display font-bold text-[#4B5870] transition cursor-pointer"
              >
                ล้าง
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-11 rounded-[10px] bg-white border border-[#E4E0CC] hover:bg-[#EEF5FF] font-display font-bold text-base text-[#0D1B36] transition cursor-pointer tabular-nums"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="ลบตัวเลข"
                className="h-11 rounded-[10px] bg-white border border-[#E4E0CC] hover:bg-[#F2EFE0] text-[#4B5870] flex items-center justify-center transition cursor-pointer"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-semibold text-rose-800 bg-rose-100 border border-rose-200 px-3.5 py-2.5 rounded-[10px] text-center"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || pin.length < 4}
              className="w-full btn-sailom py-3 rounded-[10px] font-display font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              {loading ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบพนักงาน'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
