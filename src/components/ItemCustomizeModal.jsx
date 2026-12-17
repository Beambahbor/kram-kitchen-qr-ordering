'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Check } from 'lucide-react';
import { useBodyScrollLock } from '@/lib/useBodyScrollLock';

export default function ItemCustomizeModal({ item, isOpen, onClose, onAdd }) {
  const [renderedItem, setRenderedItem] = useState(item);
  const [closing, setClosing] = useState(false);
  const [selectedByGroup, setSelectedByGroup] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (isOpen && item) {
      setRenderedItem(item);
      setClosing(false);
      return undefined;
    }
    if (!renderedItem) return undefined;
    setClosing(true);
    const timer = window.setTimeout(() => {
      setRenderedItem(null);
      setClosing(false);
    }, 460);
    return () => window.clearTimeout(timer);
  }, [isOpen, item, renderedItem]);

  useEffect(() => {
    if (!item) return;
    const defaults = {};
    (item.options || []).forEach((group) => {
      if (group.type === 'single' && group.required && group.choices?.length > 0) {
        const rec = group.choices.find((c) => c.label.includes('แนะนำ')) || group.choices[0];
        defaults[group.id] = [rec];
      } else {
        defaults[group.id] = [];
      }
    });
    setSelectedByGroup(defaults);
    setQuantity(1);
    setNote('');
    setImgFailed(false);
  }, [item]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeItem = item || renderedItem;
  useBodyScrollLock(Boolean(activeItem));
  if (!activeItem) return null;

  const toggleChoice = (group, choice) => {
    setSelectedByGroup((prev) => {
      const current = prev[group.id] || [];
      const exists = current.some((c) => c.label === choice.label);
      if (group.type === 'single') {
        if (exists && !group.required) {
          return { ...prev, [group.id]: [] };
        }
        return { ...prev, [group.id]: [choice] };
      }
      return {
        ...prev,
        [group.id]: exists
          ? current.filter((c) => c.label !== choice.label)
          : [...current, choice],
      };
    });
  };

  const flattenedOptions = (activeItem.options || []).flatMap((group) =>
    (selectedByGroup[group.id] || []).map((c) => ({
      group: group.label,
      label: c.label,
      price: Number(c.price) || 0,
    }))
  );

  const extraPrice = flattenedOptions.reduce((sum, o) => sum + o.price, 0);
  const unitPrice = Number(activeItem.price) + extraPrice;
  const totalPrice = unitPrice * quantity;

  const missingRequiredGroup = (activeItem.options || []).find(
    (group) => group.required && !(selectedByGroup[group.id]?.length > 0)
  );

  const handleConfirm = () => {
    if (closing || missingRequiredGroup) return;
    onAdd(activeItem, flattenedOptions, quantity, note);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeItem.name}
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061126]/65 pt-10 sm:p-4 touch-none ${
        closing ? 'animate-ios-backdrop-out pointer-events-none' : 'animate-ios-backdrop-in'
      }`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full sm:max-w-lg bg-[#FAF8EC] text-[#0D1B36] rounded-t-[26px] sm:rounded-[24px] shadow-[0_28px_70px_-16px_rgba(3,10,28,0.72)] max-h-[85dvh] sm:max-h-[88dvh] flex flex-col overflow-hidden touch-auto ${
          closing ? 'animate-ios-sheet-out' : 'animate-ios-sheet-in'
        }`}
      >
        {/* Subtle iOS sheet grab handle on mobile */}
        <div
          aria-hidden="true"
          className="sm:hidden absolute top-2 left-1/2 -translate-x-1/2 z-20 w-10 h-1 rounded-full bg-white/80 shadow-sm pointer-events-none"
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่าง"
          className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-[#061126]/80 hover:bg-[#061126] text-white ring-2 ring-white/90 flex items-center justify-center shadow-[0_4px_14px_rgba(6,17,38,0.45)] cursor-pointer transition active:scale-95"
        >
          <X className="w-5 h-5 stroke-[2.5]" />
        </button>

        <div className="relative h-44 sm:h-52 bg-[#EFECE0] shrink-0">
          {activeItem.image_url && !imgFailed ? (
            <img
              key={activeItem.image_url}
              src={activeItem.image_url}
              alt={activeItem.name}
              className="w-full h-full object-cover"
              onError={() => setImgFailed(true)}
            />
          ) : null}
        </div>

        <div className="p-5 overflow-y-auto overscroll-contain space-y-5 flex-1">
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display font-extrabold text-xl text-[#0D1B36] leading-snug">
                {activeItem.name}
              </h3>
              <span className="font-numeral font-semibold text-2xl text-[#0284C7] shrink-0 tracking-[-0.015em]">
                <span className="font-sans text-sm font-semibold text-[#0284C7]/75 mr-0.5 align-[0.16em]">
                  ฿
                </span>
                {Number(activeItem.price).toLocaleString()}
              </span>
            </div>

            {activeItem.description && (
              <p className="text-sm text-[#4B5870] leading-relaxed">{activeItem.description}</p>
            )}
          </div>

          {(activeItem.options || []).map((group) => {
            const chosen = selectedByGroup[group.id] || [];
            return (
              <div key={group.id} className="pt-4 border-t border-[#E4E0CC] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-bold text-sm text-[#0D1B36]">
                    {group.label}
                  </h4>
                  <span className="text-xs text-[#4B5870]">
                    {group.required
                      ? 'เลือก 1 ข้อ'
                      : group.type === 'single'
                      ? 'เลือกได้ 1 ข้อ (ไม่บังคับ)'
                      : 'เลือกเพิ่มเติมได้'}
                  </span>
                </div>

                <div className="divide-y divide-[#EFECE0] border border-[#E4E0CC] rounded-[12px] overflow-hidden bg-white">
                  {(group.choices || []).map((choice) => {
                    const active = chosen.some((c) => c.label === choice.label);
                    return (
                      <button
                        type="button"
                        key={choice.label}
                        onClick={() => toggleChoice(group, choice)}
                        className={`w-full flex items-center justify-between px-4 py-3 text-left transition cursor-pointer ${
                          active ? 'bg-[#EEF5FF]' : 'bg-white hover:bg-[#FAF8EC]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-5 h-5 flex items-center justify-center border transition ${
                              group.type === 'single' ? 'rounded-full' : 'rounded-[5px]'
                            } ${
                              active
                                ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                                : 'border-[#CBD5E1] bg-white'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </span>
                          <span
                            className={`text-sm ${
                              active ? 'font-bold text-[#0D1B36]' : 'font-medium text-[#334155]'
                            }`}
                          >
                            {choice.label}
                          </span>
                        </div>
                        {Number(choice.price) > 0 && (
                          <span className="font-numeral text-sm font-semibold text-[#4B5870]">
                            +฿{Number(choice.price)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="pt-4 border-t border-[#E4E0CC] space-y-2">
            <label
              htmlFor="item-note-input"
              className="block font-display font-bold text-sm text-[#0D1B36]"
            >
              หมายเหตุถึงครัว
            </label>
            <input
              id="item-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ไม่ใส่ผักชี แยกน้ำจิ้ม ไม่ใส่ถั่ว"
              className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36] placeholder:text-[#94A3B8]"
            />
          </div>
        </div>

        <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-[#E4E0CC] bg-white flex items-center gap-3 shrink-0">
          <div className="flex items-center border border-[#D4CEB6] rounded-[10px] bg-[#FAF8EC]">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="ลดจำนวน"
              className="w-10 h-11 flex items-center justify-center text-[#334155] hover:text-[#0D1B36] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center font-display font-extrabold text-sm text-[#0D1B36] tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              disabled={quantity >= 99}
              onClick={() => setQuantity((q) => Math.min(99, q + 1))}
              aria-label="เพิ่มจำนวน"
              className="w-10 h-11 flex items-center justify-center text-[#334155] hover:text-[#0D1B36] cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={closing || Boolean(missingRequiredGroup)}
            onClick={handleConfirm}
            className="flex-1 btn-sailom h-11 px-5 rounded-[10px] font-display font-bold text-sm flex items-center justify-between cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
          >
            <span>
              {missingRequiredGroup ? `กรุณาเลือก${missingRequiredGroup.label}` : 'เพิ่มลงตะกร้า'}
            </span>
            <span className="tabular-nums">฿{totalPrice.toLocaleString()}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
