'use client';

import React from 'react';

function CoastalBeachBackdrop() {
  return (
    <div
      id="coastal-backdrop"
      aria-hidden="true"
      className="no-print fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#0C3B7A] [contain:strict] [transform:translateZ(0)]"
    >
      {/* Layer 1: Living deep-to-shallow ocean water */}
      <div className="absolute inset-0 bg-ocean-shore" />

      {/* Subtle sunlit surface water glints */}
      <div
        className="absolute inset-x-0 top-0 h-[78%] opacity-45 animate-water-glint"
        style={{
          background:
            'radial-gradient(60% 26% at 24% 38%, rgba(186, 230, 253, 0.3) 0%, rgba(186, 230, 253, 0) 70%), radial-gradient(50% 24% at 78% 58%, rgba(103, 232, 249, 0.26) 0%, rgba(103, 232, 249, 0) 72%)',
        }}
      />

      {/* Layer 2: Warm coastal sandy beach shoreline (lower ~24% of viewport) */}
      <svg
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-[25vh] min-h-[165px] max-h-[260px]"
      >
        <defs>
          <linearGradient id="sailomSandDry" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#B6986E" />
            <stop offset="26%" stopColor="#CCB186" />
            <stop offset="60%" stopColor="#DEC69E" />
            <stop offset="100%" stopColor="#E9D6B4" />
          </linearGradient>
          <linearGradient id="sailomWetSand" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#8A765B" stopOpacity="0.62" />
            <stop offset="55%" stopColor="#A88E68" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#DEC69E" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Base warm golden sand slope */}
        <path
          d="M0,118 C240,86 490,136 770,104 C1040,74 1260,106 1440,84 L1440,360 L0,360 Z"
          fill="url(#sailomSandDry)"
        />
        {/* Wet shoreline sheen that breathes as waves wash in & out */}
        <path
          className="animate-wet-sand"
          d="M0,118 C240,86 490,136 770,104 C1040,74 1260,106 1440,84 L1440,220 C1230,242 1010,204 750,228 C480,254 230,216 0,236 Z"
          fill="url(#sailomWetSand)"
        />
      </svg>

      {/* Layer 3A: Deep background swell rolling in behind the surf */}
      <div className="absolute bottom-[9vh] -left-[12%] w-[124%] h-[22vh] min-h-[140px] max-h-[230px] animate-wave-swell">
        <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="sailomWaveSwell" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0" />
              <stop offset="45%" stopColor="#0EA5E9" stopOpacity="0.32" />
              <stop offset="82%" stopColor="#38BDF8" stopOpacity="0.44" />
              <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L1440,0 L1440,204 C1260,234 1080,182 880,216 C660,254 460,196 240,228 C130,244 60,232 0,216 Z"
            fill="url(#sailomWaveSwell)"
          />
          <path
            d="M0,216 C60,232 130,244 240,228 C460,196 660,254 880,216 C1080,182 1260,234 1440,204"
            fill="none"
            stroke="rgba(224, 247, 255, 0.45)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Layer 3B: Primary translucent turquoise wave washing up onto the sand */}
      <div className="absolute bottom-[6vh] -left-[14%] w-[128%] h-[23vh] min-h-[150px] max-h-[245px] animate-wave-wash-1">
        <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="sailomWavePrimary" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0" />
              <stop offset="42%" stopColor="#22D3EE" stopOpacity="0.38" />
              <stop offset="85%" stopColor="#67E8F9" stopOpacity="0.52" />
              <stop offset="96%" stopColor="#E0F7FF" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.92" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L1440,0 L1440,218 C1250,262 1050,204 830,242 C610,280 400,214 190,250 C105,264 48,252 0,236 Z"
            fill="url(#sailomWavePrimary)"
          />
          {/* Soft mist glow behind foam edge (filter-free for smooth 60fps mobile GPU) */}
          <path
            d="M0,236 C48,252 105,264 190,250 C400,214 610,280 830,242 C1050,204 1250,262 1440,218"
            fill="none"
            stroke="rgba(224, 247, 255, 0.34)"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M0,236 C48,252 105,264 190,250 C400,214 610,280 830,242 C1050,204 1250,262 1440,218"
            fill="none"
            stroke="rgba(255, 255, 255, 0.52)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Crisp bright sea-foam crest */}
          <path
            d="M0,236 C48,252 105,264 190,250 C400,214 610,280 830,242 C1050,204 1250,262 1440,218"
            fill="none"
            stroke="rgba(255, 255, 255, 0.94)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Layer 3C: Secondary out-of-phase airy foam swash */}
      <div className="absolute bottom-[3.5vh] -left-[14%] w-[128%] h-[22vh] min-h-[140px] max-h-[230px] animate-wave-wash-2">
        <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="sailomWaveSecondary" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="56%" stopColor="#67E8F9" stopOpacity="0.24" />
              <stop offset="92%" stopColor="#E0F7FF" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.82" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L1440,0 L1440,234 C1270,200 1090,268 880,232 C670,196 470,266 250,228 C140,210 68,230 0,246 Z"
            fill="url(#sailomWaveSecondary)"
          />
          <path
            d="M0,246 C68,230 140,210 250,228 C470,266 670,196 880,232 C1090,268 1270,200 1440,234"
            fill="none"
            stroke="rgba(255, 255, 255, 0.86)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}

export default React.memo(CoastalBeachBackdrop);
