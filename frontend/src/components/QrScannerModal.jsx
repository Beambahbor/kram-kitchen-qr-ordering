import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, QrCode, AlertCircle } from 'lucide-react';

export default function QrScannerModal({ isOpen, onClose, onDetectedTable }) {
  const scannerRef = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setCameraError('');

    const html5QrCode = new Html5Qrcode('qr-reader-container');
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (!active) return;
          let extracted = decodedText.trim();
          try {
            const url = new URL(decodedText);
            const t = url.searchParams.get('table');
            if (t) extracted = t;
          } catch {
            // Plain table code text
          }
          active = false;
          html5QrCode.stop().catch(() => {});
          onDetectedTable(extracted);
          onClose();
        },
        () => {}
      )
      .catch(() => {
        if (active) {
          setCameraError('ไม่สามารถเปิดกล้องได้ (อาจไม่มีกล้องหรือยังไม่อนุญาต) สามารถกรอกรหัสโต๊ะด้านล่างแทนได้ครับ');
        }
      });

    return () => {
      active = false;
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current.clear())
          .catch(() => {});
      }
    };
  }, [isOpen, onClose, onDetectedTable]);

  if (!isOpen) return null;

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onDetectedTable(manualCode.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-100">
        <div className="bg-blue-hero px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5" />
            <h3 className="font-display font-semibold text-lg">สแกน QR Code ประจำโต๊ะ</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/15 transition"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 min-h-[240px] flex items-center justify-center">
            <div id="qr-reader-container" className="w-full" />
            {cameraError && (
              <div className="absolute inset-0 bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
                <AlertCircle className="w-10 h-10 text-blue-600 mb-3" />
                <p className="text-sm text-slate-600 leading-relaxed">{cameraError}</p>
              </div>
            )}
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              หรือพิมพ์รหัสโต๊ะด้วยตนเอง (เช่น A01, B01, VIP1)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <QrCode className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="กรอกเลขโต๊ะ..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none text-sm font-medium uppercase"
                />
              </div>
              <button
                type="submit"
                className="btn-blue-gradient px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              >
                เข้าโต๊ะ
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
