'use client';

import React from 'react';

export default function CoastalBeachBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#071C4A]"
    >
      {/* Layer 1: Real aerial drone photograph of deep ocean meeting warm sandy shoreline */}
      <img
        src="/coastal-beach-bg.jpg"
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-bottom scale-[1.03] animate-photo-tide-base"
        loading="eager"
        decoding="async"
      />

      {/* Layer 2: Feathered real photographic surf layer washing gently onto the wet sand */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          WebkitMaskImage:
            'linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.92) 60%, rgba(0,0,0,0.96) 78%, transparent 94%)',
          maskImage:
            'linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.92) 60%, rgba(0,0,0,0.96) 78%, transparent 94%)',
        }}
      >
        <img
          src="/coastal-beach-bg.jpg"
          alt=""
          className="w-full h-full object-cover object-bottom animate-photo-surf-wash"
          loading="eager"
          decoding="async"
        />
      </div>

      {/* Layer 3: Subtle sunlit caustic shimmer on upper ocean surface */}
      <div
        className="absolute inset-x-0 top-0 h-[68%] opacity-35 animate-water-glint"
        style={{
          background:
            'radial-gradient(55% 24% at 22% 40%, rgba(186, 230, 253, 0.28) 0%, rgba(186, 230, 253, 0) 70%), radial-gradient(48% 22% at 78% 52%, rgba(103, 232, 249, 0.24) 0%, rgba(103, 232, 249, 0) 72%)',
        }}
      />

      {/* Layer 4: Subtle top deep-marine atmospheric veil so white typography stays razor-sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(5, 18, 48, 0.48) 0%, rgba(7, 26, 66, 0.22) 42%, rgba(7, 26, 66, 0.04) 68%, rgba(7, 26, 66, 0) 84%)',
        }}
      />
    </div>
  );
}
