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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#040E1F]/70 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full sm:max-w-lg bg-[#FDFCEB] text-[#0F172A] rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Dish Photo Header */}
        <div className="relative h-52 sm:h-56 bg-[#EFECE0] shrink-0">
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
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white text-[#0F172A] flex items-center justify-center shadow-lg hover:bg-sky-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          <div className="space-y-1.5">
            {(item.is_popular || item.is_spicy) && (
              <div className="flex items-center gap-1.5">
                {item.is_popular && (
                  <span className="text-[11px] font-bold text-[#1D4ED8] bg-sky-100 px-2.5 py-0.5 rounded-full">
                    เมนูแนะนำ
                  </span>
                )}
                {item.is_spicy && (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-orange-700 bg-orange-100 px-2.5 py-0.5 rounded-full">
                    <Flame className="w-3 h-3" /> รสจัดจ้าน
                  </span>
                )}
              </div>
            )}

            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display font-extrabold text-xl text-[#0F172A] leading-snug">
                {item.name}
              </h3>
              <span className="font-display font-extrabold text-xl text-[#1D4ED8] shrink-0 tabular-nums">
                ฿{Number(item.price).toLocaleString()}
              </span>
            </div>

            {item.description && (
              <p className="text-sm text-[#475569] leading-relaxed">{item.description}</p>
            )}
          </div>

          {(item.options || []).map((group) => {
            const chosen = selectedByGroup[group.id] || [];
            return (
              <div key={group.id} className="pt-4 border-t border-[#E7E4D0] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-bold text-sm text-[#0F172A]">
                    {group.label}
                  </h4>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      group.required
                        ? 'bg-sky-100 text-[#1D4ED8]'
                        : 'bg-[#EFECE0] text-[#475569]'
                    }`}
                  >
                    {group.required ? 'จำเป็น · เลือก 1' : 'เลือกเพิ่มเติมได้'}
                  </span>
                </div>

                <div className="divide-y divide-[#EFECE0] border border-[#E2DEC8] rounded-2xl overflow-hidden bg-white">
                  {(group.choices || []).map((choice) => {
                    const active = chosen.some((c) => c.label === choice.label);
                    return (
                      <button
                        type="button"
                        key={choice.label}
                        onClick={() => toggleChoice(group, choice)}
                        className={`w-full flex items-center justify-between px-4 py-3 text-left transition cursor-pointer ${
                          active ? 'bg-sky-50' : 'bg-white hover:bg-[#FAF9F0]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-5 h-5 flex items-center justify-center border transition ${
                              group.type === 'single' ? 'rounded-full' : 'rounded-md'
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
                              active ? 'font-bold text-[#0F172A]' : 'font-medium text-[#334155]'
                            }`}
                          >
                            {choice.label}
                          </span>
                        </div>
                        {Number(choice.price) > 0 && (
                          <span className="text-sm font-bold text-[#1D4ED8] tabular-nums">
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
          <div className="pt-4 border-t border-[#E7E4D0] space-y-2">
            <label
              htmlFor="item-note-input"
              className="block font-display font-bold text-sm text-[#0F172A]"
            >
              หมายเหตุถึงครัว <span className="font-normal text-[#64748B]">(ไม่บังคับ)</span>
            </label>
            <input
              id="item-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ไม่ใส่ผักชี, แยกน้ำจิ้ม, ไม่ใส่ถั่วลิสง"
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition"
            />
          </div>
        </div>

        {/* Footer CTA */}
        <div className="p-4 border-t border-[#E7E4D0] bg-white flex items-center gap-3 shrink-0">
          <div className="flex items-center border border-[#D8D4BC] rounded-full bg-[#FDFCEB]">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="ลดจำนวน"
              className="w-10 h-11 flex items-center justify-center text-[#334155] hover:text-[#1D4ED8] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center font-display font-extrabold text-sm text-[#0F172A] tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="เพิ่มจำนวน"
              className="w-10 h-11 flex items-center justify-center text-[#334155] hover:text-[#1D4ED8] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 btn-kram-flow h-11 px-5 rounded-full font-display font-bold text-sm flex items-center justify-between cursor-pointer"
          >
            <span>เพิ่มลงตะกร้า</span>
            <span className="tabular-nums">฿{totalPrice.toLocaleString()}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
