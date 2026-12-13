'use client';

import React from 'react';

export default function CoastalBeachBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#061840]"
    >
      {/* Layer 1: Deep-to-shallow coastal ocean base (static for 60fps GPU rendering) */}
      <div className="absolute inset-0 bg-ocean-shore" />

      {/* Subtle GPU-composited underwater current & depth shimmer */}
      <div
        className="absolute -inset-x-[8%] -top-[6%] h-[82%] animate-ocean-drift"
        style={{
          background:
            'radial-gradient(68% 34% at 22% 34%, rgba(56, 189, 248, 0.22) 0%, rgba(56, 189, 248, 0) 70%), radial-gradient(62% 30% at 78% 52%, rgba(34, 211, 238, 0.2) 0%, rgba(34, 211, 238, 0) 72%), radial-gradient(55% 24% at 48% 68%, rgba(125, 211, 252, 0.16) 0%, rgba(125, 211, 252, 0) 75%)',
        }}
      />

      {/* Layer 2: Sunlit surface caustics & gentle distant ocean swells */}
      <div
        className="absolute -inset-x-[6%] top-[6%] h-[68%] animate-water-glint"
        style={{
          background:
            'radial-gradient(48% 16% at 26% 36%, rgba(224, 247, 255, 0.22) 0%, rgba(186, 230, 253, 0.06) 46%, transparent 74%), radial-gradient(42% 14% at 74% 58%, rgba(165, 243, 252, 0.2) 0%, rgba(103, 232, 249, 0.05) 48%, transparent 74%)',
        }}
      />
      <div
        className="absolute -inset-x-[6%] top-[14%] h-[64%] animate-water-glint-2"
        style={{
          background:
            'radial-gradient(38% 11% at 62% 30%, rgba(186, 230, 253, 0.16) 0%, transparent 72%), radial-gradient(44% 13% at 34% 66%, rgba(125, 211, 252, 0.18) 0%, transparent 74%)',
        }}
      />

      {/* Distant subtle horizontal ocean swell glints */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="absolute bottom-[22vh] -left-[8%] w-[116%] h-[20vh] min-h-[110px] max-h-[200px] animate-distant-swell"
      >
        <defs>
          <linearGradient id="sailomDistantCrest" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0" />
            <stop offset="28%" stopColor="#E0F7FF" stopOpacity="0.22" />
            <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.28" />
            <stop offset="76%" stopColor="#BAE6FD" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M60,82 C260,72 440,92 680,80 C920,68 1140,88 1380,76"
          fill="none"
          stroke="url(#sailomDistantCrest)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M140,148 C380,136 600,162 860,146 C1080,134 1240,152 1400,142"
          fill="none"
          stroke="url(#sailomDistantCrest)"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.82"
        />
      </svg>

      {/* Layer 3: Realistic golden sandy shoreline with submerged sandbar, fine mineral grain & wet mirror sheen */}
      <svg
        viewBox="0 0 1440 380"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-[27vh] min-h-[175px] max-h-[285px]"
      >
        <defs>
          {/* Submerged golden sand glowing softly through shallow turquoise water */}
          <linearGradient id="sailomSubmergedSand" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#62C4C4" stopOpacity="0" />
            <stop offset="45%" stopColor="#9AB598" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#BA9E76" stopOpacity="0.88" />
          </linearGradient>
          <filter id="sandbarFeather" x="-4%" y="-20%" width="108%" height="140%">
            <feGaussianBlur stdDeviation="10" />
          </filter>

          {/* Warm natural coastal sand gradient */}
          <linearGradient id="sailomSandDry" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#A88B63" />
            <stop offset="22%" stopColor="#C1A47A" />
            <stop offset="52%" stopColor="#D5BC94" />
            <stop offset="82%" stopColor="#E3CEAA" />
            <stop offset="100%" stopColor="#ECDAB9" />
          </linearGradient>

          {/* Wet sand darkening + sky-blue specular reflection sheen */}
          <linearGradient id="sailomWetSand" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6F5E48" stopOpacity="0.62" />
            <stop offset="26%" stopColor="#89755A" stopOpacity="0.42" />
            <stop offset="58%" stopColor="#A99270" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#DEC69E" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="sailomWetMirror" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0" />
            <stop offset="32%" stopColor="#E0F7FF" stopOpacity="0.28" />
            <stop offset="64%" stopColor="#BAE6FD" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          {/* Static fine mineral sand grain (painted once by browser, 0 animation cost) */}
          <filter id="sailomSandGrain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="2"
              stitchTiles="stitch"
              result="noise"
            />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0.34
                      0 0 0 0 0.25
                      0 0 0 0 0.14
                      0 0 0 0.11 0"
            />
          </filter>

          <clipPath id="sailomSandClip">
            <path d="M0,126 C240,94 490,144 770,112 C1040,82 1260,114 1440,92 L1440,380 L0,380 Z" />
          </clipPath>
        </defs>

        {/* Soft submerged sandbar beneath shallow water */}
        <path
          d="M0,74 C260,48 510,96 780,68 C1040,42 1260,72 1440,54 L1440,210 L0,210 Z"
          fill="url(#sailomSubmergedSand)"
          filter="url(#sandbarFeather)"
        />

        {/* Base warm golden coastal sand */}
        <path
          d="M0,126 C240,94 490,144 770,112 C1040,82 1260,114 1440,92 L1440,380 L0,380 Z"
          fill="url(#sailomSandDry)"
        />

        {/* Subtle natural wind-sculpted sand contours */}
        <path
          d="M0,256 C280,238 560,272 880,248 C1140,230 1310,250 1440,240 L1440,380 L0,380 Z"
          fill="rgba(255, 248, 232, 0.18)"
        />

        {/* Fine mineral sand grain clipped cleanly to the beach */}
        <rect
          x="0"
          y="80"
          width="1440"
          height="300"
          clipPath="url(#sailomSandClip)"
          filter="url(#sailomSandGrain)"
          opacity="0.85"
        />

        {/* Wet shoreline darkening + glistening sky-reflection mirror synced with wave recession */}
        <g className="animate-wet-sand">
          <path
            d="M0,124 C240,92 490,142 770,110 C1040,80 1260,112 1440,90 L1440,248 C1230,270 1010,230 750,254 C480,280 230,240 0,260 Z"
            fill="url(#sailomWetSand)"
          />
          <path
            d="M0,136 C240,104 490,152 770,122 C1040,94 1260,122 1440,102 L1440,210 C1220,232 1000,198 750,220 C480,242 230,208 0,226 Z"
            fill="url(#sailomWetMirror)"
          />
        </g>
      </svg>

      {/* Layer 4A: Deep rolling turquoise swell approaching the shallows */}
      <div className="absolute bottom-[10vh] -left-[12%] w-[124%] h-[23vh] min-h-[145px] max-h-[245px] animate-wave-swell">
        <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="sailomWaveSwell" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0" />
              <stop offset="42%" stopColor="#0EA5E9" stopOpacity="0.26" />
              <stop offset="78%" stopColor="#38BDF8" stopOpacity="0.38" />
              <stop offset="95%" stopColor="#7DD3FC" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#E0F7FF" stopOpacity="0.08" />
            </linearGradient>
            <filter id="swellBlur" x="-4%" y="-15%" width="108%" height="130%">
              <feGaussianBlur stdDeviation="4.5" />
            </filter>
          </defs>
          <path
            d="M0,0 L1440,0 L1440,206 C1260,232 1080,186 880,218 C660,252 460,198 240,228 C130,242 60,232 0,218 Z"
            fill="url(#sailomWaveSwell)"
          />
          <path
            d="M0,218 C60,232 130,242 240,228 C460,198 660,252 880,218 C1080,186 1260,232 1440,206"
            fill="none"
            stroke="rgba(224, 247, 255, 0.42)"
            strokeWidth="7"
            filter="url(#swellBlur)"
          />
        </svg>
      </div>

      {/* Layer 4B: Primary realistic surf wash — 3D water shadow, translucent aqua body & lacy seafoam */}
      <div className="absolute bottom-[6vh] -left-[14%] w-[128%] h-[24vh] min-h-[155px] max-h-[260px] animate-wave-wash-1">
        <svg viewBox="0 0 1440 310" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="sailomWavePrimary" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0" />
              <stop offset="36%" stopColor="#14B8D4" stopOpacity="0.28" />
              <stop offset="72%" stopColor="#38D4E6" stopOpacity="0.44" />
              <stop offset="91%" stopColor="#A5F3FC" stopOpacity="0.58" />
              <stop offset="98%" stopColor="#ECFEFF" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id="sailomFoamLace" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="48%" stopColor="#E0F7FF" stopOpacity="0.35" />
              <stop offset="86%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.94" />
            </linearGradient>
            <filter id="foamSoft" x="-5%" y="-15%" width="110%" height="140%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
            <filter id="lipShadow" x="-5%" y="-15%" width="110%" height="145%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>

          {/* Soft 3D underwater shadow cast onto the sand just beneath the advancing wave lip */}
          <path
            d="M0,248 C56,264 118,274 202,260 C392,228 592,288 824,250 C1042,214 1244,270 1440,228"
            fill="none"
            stroke="rgba(12, 62, 86, 0.24)"
            strokeWidth="12"
            filter="url(#lipShadow)"
          />

          {/* Translucent aqua water body */}
          <path
            d="M0,0 L1440,0 L1440,220 C1246,262 1044,206 826,242 C594,280 394,220 204,252 C120,266 58,256 0,240 Z"
            fill="url(#sailomWavePrimary)"
          />

          {/* Trailing organic seafoam lace web just behind the crest */}
          <path
            d="M0,224 C66,238 134,244 218,232 C406,204 602,258 834,224 C1048,192 1246,242 1440,204 L1440,220 C1246,262 1044,206 826,242 C594,280 394,220 204,252 C120,266 58,256 0,240 Z"
            fill="url(#sailomFoamLace)"
            opacity="0.72"
          />

          {/* Diffused misty foam glow */}
          <path
            d="M0,240 C58,256 120,266 204,252 C394,220 594,280 826,242 C1044,206 1246,262 1440,220"
            fill="none"
            stroke="rgba(255, 255, 255, 0.68)"
            strokeWidth="13"
            filter="url(#foamSoft)"
          />

          {/* Irregular organic foam ribbon (broken natural sea-foam crest) */}
          <path
            d="M0,240 C58,256 120,266 204,252 C394,220 594,280 826,242 C1044,206 1246,262 1440,220"
            fill="none"
            stroke="rgba(255, 255, 255, 0.9)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray="120 14 78 10 165 16 94 12"
          />
          <path
            d="M0,237 C60,252 124,261 208,248 C398,216 598,275 830,238 C1048,202 1248,258 1440,217"
            fill="none"
            stroke="rgba(240, 253, 255, 0.65)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="48 22 96 18 64 26"
          />
        </svg>
      </div>

      {/* Layer 4C: Secondary out-of-phase airy swash overlapping the primary wave naturally */}
      <div className="absolute bottom-[3.2vh] -left-[14%] w-[128%] h-[23vh] min-h-[145px] max-h-[245px] animate-wave-wash-2">
        <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="sailomWaveSecondary" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="52%" stopColor="#67E8F9" stopOpacity="0.2" />
              <stop offset="86%" stopColor="#CFFAFE" stopOpacity="0.48" />
              <stop offset="97%" stopColor="#F0FDFF" stopOpacity="0.74" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.86" />
            </linearGradient>
            <filter id="foamSoft2" x="-5%" y="-15%" width="110%" height="140%">
              <feGaussianBlur stdDeviation="3.5" />
            </filter>
          </defs>

          {/* Subtle wet lip shadow */}
          <path
            d="M0,250 C72,236 146,216 258,234 C476,270 676,204 886,238 C1094,272 1272,208 1440,240"
            fill="none"
            stroke="rgba(15, 76, 102, 0.16)"
            strokeWidth="9"
            filter="url(#foamSoft2)"
          />

          <path
            d="M0,0 L1440,0 L1440,234 C1270,202 1090,266 882,232 C672,198 472,264 254,228 C142,210 70,230 0,244 Z"
            fill="url(#sailomWaveSecondary)"
          />
          <path
            d="M0,244 C70,230 142,210 254,228 C472,264 672,198 882,232 C1090,266 1270,202 1440,234"
            fill="none"
            stroke="rgba(255, 255, 255, 0.62)"
            strokeWidth="9"
            filter="url(#foamSoft2)"
          />
          <path
            d="M0,244 C70,230 142,210 254,228 C472,264 672,198 882,232 C1090,266 1270,202 1440,234"
            fill="none"
            stroke="rgba(255, 255, 255, 0.84)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray="95 16 140 12 68 18"
          />
        </svg>
      </div>

      {/* Layer 4D: Delicate receding foam glaze that lingers softly on wet sand */}
      <div className="absolute bottom-[1.8vh] -left-[12%] w-[124%] h-[16vh] min-h-[105px] max-h-[175px] animate-foam-recede">
        <svg viewBox="0 0 1440 200" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <filter id="foamWhisper" x="-5%" y="-20%" width="110%" height="140%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>
          <path
            d="M0,128 C110,144 220,122 360,138 C540,158 720,114 920,136 C1110,156 1280,124 1440,138"
            fill="none"
            stroke="rgba(255, 255, 255, 0.42)"
            strokeWidth="6"
            filter="url(#foamWhisper)"
          />
          <path
            d="M0,128 C110,144 220,122 360,138 C540,158 720,114 920,136 C1110,156 1280,124 1440,138"
            fill="none"
            stroke="rgba(255, 255, 255, 0.62)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeDasharray="60 28 110 22 44 34"
          />
        </svg>
      </div>
    </div>
  );
}
