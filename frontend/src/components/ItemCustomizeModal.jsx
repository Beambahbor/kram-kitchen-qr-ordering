import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Flame, Check } from 'lucide-react';

export default function ItemCustomizeModal({ item, isOpen, onClose, onAdd }) {
  const [selectedByGroup, setSelectedByGroup] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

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
  }, [item]);

  if (!isOpen || !item) return null;

  const toggleChoice = (group, choice) => {
    setSelectedByGroup((prev) => {
      const current = prev[group.id] || [];
      if (group.type === 'single') {
        return { ...prev, [group.id]: [choice] };
      }
      const exists = current.some((c) => c.label === choice.label);
      return {
        ...prev,
        [group.id]: exists
          ? current.filter((c) => c.label !== choice.label)
          : [...current, choice],
      };
    });
  };

  const flattenedOptions = (item.options || []).flatMap((group) =>
    (selectedByGroup[group.id] || []).map((c) => ({
      group: group.label,
      label: c.label,
      price: Number(c.price) || 0,
    }))
  );

  const extraPrice = flattenedOptions.reduce((sum, o) => sum + o.price, 0);
  const unitPrice = Number(item.price) + extraPrice;
  const totalPrice = unitPrice * quantity;

  const handleConfirm = () => {
    onAdd(item, flattenedOptions, quantity, note);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Image Header */}
        <div className="relative h-52 bg-slate-100 shrink-0">
          {item.image_url ? (
            <img
              src={item.image_url}
              alt={item.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/65 via-transparent to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/95 text-slate-800 flex items-center justify-center shadow-md hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-4 left-5 right-5 text-white">
            <div className="flex items-center gap-2 mb-1">
              {item.is_popular && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-600 text-white">
                  ขายดี
                </span>
              )}
              {item.is_spicy && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500 text-white flex items-center gap-1">
                  <Flame className="w-3 h-3" /> รสจัดจ้าน
                </span>
              )}
            </div>
            <h3 className="font-display font-bold text-xl leading-snug">{item.name}</h3>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 bg-white">
          <div className="flex items-start justify-between gap-4">
            <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
            <span className="font-display font-bold text-lg text-blue-700 shrink-0">
              ฿{Number(item.price).toLocaleString()}
            </span>
          </div>

          {(item.options || []).map((group) => {
            const chosen = selectedByGroup[group.id] || [];
            return (
              <div key={group.id} className="pt-4 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-display font-semibold text-sm text-slate-900">
                    {group.label}
                  </h4>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                    {group.required ? 'กรุณาเลือก 1 ข้อ' : 'เลือกเพิ่มเติมได้'}
                  </span>
                </div>
                <div className="space-y-2">
                  {(group.choices || []).map((choice) => {
                    const active = chosen.some((c) => c.label === choice.label);
                    return (
                      <button
                        type="button"
                        key={choice.label}
                        onClick={() => toggleChoice(group, choice)}
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                            : 'border-slate-200 bg-white hover:border-blue-300 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                              active
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <span className="text-sm font-medium">{choice.label}</span>
                        </div>
                        {Number(choice.price) > 0 && (
                          <span className="text-sm font-semibold text-blue-700">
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

          {/* Special Note */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <label className="block font-display font-semibold text-sm text-slate-900">
              โน้ตพิเศษถึงครัว (ถ้ามี)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ไม่ใส่ผักชี, แยกน้ำจิ้ม, ไม่ใส่ถั่วลิสง"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
            />
          </div>
        </div>

        {/* Footer CTA */}
        <div className="p-4 border-t border-slate-100 bg-white flex items-center gap-3 shrink-0">
          <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="p-2.5 text-slate-600 hover:text-blue-700 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center font-display font-semibold text-slate-900">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="p-2.5 text-slate-600 hover:text-blue-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 btn-blue-gradient py-3 px-5 rounded-xl font-display font-semibold text-sm flex items-center justify-between cursor-pointer"
          >
            <span>เพิ่มลงตะกร้า</span>
            <span>฿{totalPrice.toLocaleString()}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
