import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QrCode, UtensilsCrossed, ShieldCheck, Users, Sparkles, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { useTableSession } from '../context/TableSessionContext';
import QrScannerModal from '../components/QrScannerModal';

export default function TableLandingPage() {
  const navigate = useNavigate();
  const { restaurant, selectTable, showToast } = useTableSession();
  const [tables, setTables] = useState([]);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    api.getTables().then(setTables).catch(console.error);
  }, []);

  const handleEnterTable = async (code) => {
    const session = await selectTable(code);
    if (session) {
      showToast(`ยินดีต้อนรับสู่โต๊ะ ${session.table.table_code}`);
      navigate(`/menu?table=${session.table.table_code}`);
    } else {
      showToast(`ไม่พบโต๊ะหมายเลข ${code}`, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Deep Blue Gradient Hero Banner */}
      <header className="bg-blue-hero text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-sky-400/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-24 bottom-0 w-72 h-72 rounded-full bg-indigo-950/30 blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto px-5 pt-6 pb-14 relative z-10">
          <div className="flex items-center justify-between gap-3 mb-10">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/20 shrink-0">
                <UtensilsCrossed className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-display font-bold text-base sm:text-lg tracking-tight block leading-snug text-white">
                  {restaurant?.name || 'คราม โภชนา (KRAM Kitchen)'}
                </span>
                <span className="text-[11px] sm:text-xs text-sky-100 block">Smart Table QR Ordering</span>
              </div>
            </div>

            <button
              onClick={() => navigate('/admin')}
              className="px-3 sm:px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-display font-semibold flex items-center gap-1.5 transition shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span className="hidden sm:inline">ระบบหลังบ้านร้าน</span>
              <span className="sm:hidden">หลังบ้าน</span>
            </button>
          </div>

          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-medium text-sky-100 mb-4">
              <Sparkles className="w-3.5 h-3.5" /> สั่งอาหารทันใจ ไม่ต้องรอพนักงานจด
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl leading-tight">
              สแกน QR Code ประจำโต๊ะ
              <br />
              เพื่อเริ่มสั่งอาหารได้เลย
            </h1>
            <p className="text-sky-100/90 text-sm sm:text-base mt-3 leading-relaxed">
              {restaurant?.tagline ||
                'อาหารไทยร่วมสมัยรสจัดจ้าน คัดสรรวัตถุดิบพรีเมียม สั่งเพิ่มได้หลายรอบ ติดตามสถานะครัวและเช็กบิลได้จากมือถือ'}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={() => setScannerOpen(true)}
                className="px-6 py-3.5 rounded-2xl bg-white text-blue-800 hover:bg-sky-50 font-display font-bold text-sm shadow-lg flex items-center gap-2.5 transition cursor-pointer"
              >
                <QrCode className="w-5 h-5 text-blue-700" />
                เปิดกล้องสแกน QR โต๊ะ
              </button>
              <button
                onClick={() => handleEnterTable('A01')}
                className="px-6 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-display font-semibold text-sm flex items-center gap-2 transition cursor-pointer"
              >
                ทดลองเข้าโต๊ะ A01 ทันที
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main White Surface: Quick Table Selector */}
      <main className="flex-1 bg-white -mt-6 rounded-t-3xl relative z-20">
        <div className="max-w-4xl mx-auto px-5 py-8">
          <div className="flex items-end justify-between mb-5">
            <div>
              <h2 className="font-display font-bold text-xl text-slate-900">
                เลือกโต๊ะที่นั่ง (สำหรับทดสอบระบบ)
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                คลิกเลือกโต๊ะเพื่อจำลองการสแกน QR Code ของโต๊ะนั้นได้ทันที
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {tables.map((t) => {
              const statusBadge =
                t.status === 'occupied'
                  ? { text: 'กำลังทาน', cls: 'bg-blue-50 text-blue-700' }
                  : t.status === 'billing'
                  ? { text: 'รอเช็กบิล', cls: 'bg-amber-50 text-amber-700' }
                  : { text: 'ว่าง', cls: 'bg-emerald-50 text-emerald-700' };

              return (
                <button
                  key={t.id}
                  onClick={() => handleEnterTable(t.table_code)}
                  className="card-white p-4 rounded-2xl text-left hover:border-blue-500 hover:shadow-md transition group cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-display font-bold text-xl text-slate-900 group-hover:text-blue-700 transition">
                      {t.table_code}
                    </span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${statusBadge.cls}`}>
                      {statusBadge.text}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{t.zone}</p>
                  <div className="flex items-center gap-1 text-xs text-slate-400 mt-2">
                    <Users className="w-3.5 h-3.5" />
                    <span>{t.seats} ที่นั่ง</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetectedTable={handleEnterTable}
      />
    </div>
  );
}
