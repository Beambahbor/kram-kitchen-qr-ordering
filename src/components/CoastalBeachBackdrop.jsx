'use client';

import React from 'react';

function CoastalBeachBackdrop() {
  return (
    <div
      id="coastal-backdrop"
      aria-hidden="true"
      className="no-print fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#0A2454] [contain:strict]"
    >
      {/* Calm maritime depth gradient: twilight Gulf of Thailand blue to gentle coastal shallows */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, #09204B 0%, #0C3570 34%, #0E508B 68%, #136B9E 89%, #1E7BA3 100%)',
        }}
      />

      {/* Subtle sunlit horizon sheen (quiet, non-distracting atmosphere) */}
      <div
        className="absolute inset-0 opacity-75"
        style={{
          background:
            'radial-gradient(75% 42% at 72% 18%, rgba(125, 211, 252, 0.16) 0%, rgba(125, 211, 252, 0) 70%), radial-gradient(90% 24% at 50% 100%, rgba(226, 200, 158, 0.2) 0%, rgba(226, 200, 158, 0) 75%)',
        }}
      />

      {/* Soft edge vignette for high contrast on white text & dish photography */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(110% 85% at 50% 40%, rgba(6, 17, 38, 0) 55%, rgba(6, 17, 38, 0.34) 100%)',
        }}
      />
    </div>
  );
}

export default React.memo(CoastalBeachBackdrop);
