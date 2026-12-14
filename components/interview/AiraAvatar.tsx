'use client'

import React from 'react'
import { motion } from 'framer-motion'

export interface AiraAvatarProps {
  speaking?: boolean
  listening?: boolean
  thinking?: boolean
  compact?: boolean
}

/**
 * Animated SVG cartoon character for AIRA (AI Recruiter).
 * Dynamically animates lip-sync while speaking, attentive head tilt while listening,
 * pondering dots while thinking, and natural blinking/breathing in all states.
 */
export default function AiraAvatar({
  speaking = false,
  listening = false,
  thinking = false,
  compact = false,
}: AiraAvatarProps) {
  const stateLabel = speaking
    ? 'Speaking...'
    : listening
      ? 'Listening...'
      : thinking
        ? 'Thinking...'
        : 'Ready'

  const badgeDotClass = speaking
    ? 'bg-blue-500 animate-pulse'
    : listening
      ? 'bg-emerald-500 animate-pulse'
      : thinking
        ? 'bg-violet-500 animate-pulse'
        : 'bg-slate-400'

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 via-blue-50/40 to-white select-none overflow-hidden">
      {/* Subtle Ambient Aura */}
      <motion.div
        aria-hidden="true"
        className={`absolute rounded-full blur-2xl pointer-events-none ${
          compact ? 'w-28 h-28' : 'w-56 h-56'
        } ${
          speaking
            ? 'bg-blue-400/25'
            : listening
              ? 'bg-emerald-400/25'
              : thinking
                ? 'bg-violet-400/20'
                : 'bg-sky-300/15'
        }`}
        animate={{
          scale: speaking ? [1, 1.18, 1] : listening ? [1, 1.1, 1] : [1, 1.04, 1],
          opacity: speaking || listening ? [0.6, 0.95, 0.6] : 0.45,
        }}
        transition={{ repeat: Infinity, duration: speaking ? 1.1 : 2.4, ease: 'easeInOut' }}
      />

      {/* Top-Left Live Status Pill */}
      <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-sm border border-slate-200/80 shadow-xs text-[11px] font-semibold text-slate-700">
        <span className={`w-1.5 h-1.5 rounded-full ${badgeDotClass}`} />
        <span>AIRA</span>
        <span className="text-slate-400">•</span>
        <span className="text-slate-600">{stateLabel}</span>
      </div>

      {/* Thinking Dots (Top-Right) */}
      {thinking && !speaking && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-violet-50 border border-violet-200 shadow-xs">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-violet-500"
              animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
              transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }}
            />
          ))}
        </div>
      )}

      {/* Animated Cartoon Girl SVG */}
      <motion.svg
        viewBox="0 0 240 240"
        className={`relative z-0 ${compact ? 'h-[138px] w-[138px]' : 'w-full max-w-[300px] h-auto'}`}
        role="img"
        aria-label={`AIRA AI Interviewer — ${stateLabel}`}
        animate={
          speaking
            ? { y: [0, -2.5, 0, -1.5, 0], rotate: [0, -0.8, 0.8, 0] }
            : listening
              ? { y: [0, -1.5, 0], rotate: 2.5 }
              : { y: [0, -2, 0], rotate: 0 }
        }
        transition={{
          repeat: speaking || !listening ? Infinity : 0,
          duration: speaking ? 1.4 : listening ? 0.5 : 3.6,
          ease: 'easeInOut',
        }}
      >
        <defs>
          <linearGradient id="airaHairGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id="airaSkinGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fde0c8" />
            <stop offset="100%" stopColor="#f5c6a5" />
          </linearGradient>
          <linearGradient id="airaBlazerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient id="airaHeadsetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
        </defs>

        {/* Back Hair */}
        <path
          d="M54 110 C50 60, 82 32, 120 32 C158 32, 190 60, 186 110 C186 146, 174 176, 162 184 L78 184 C66 176, 54 146, 54 110 Z"
          fill="url(#airaHairGrad)"
        />

        {/* Shoulders & Blazer */}
        <path
          d="M44 236 C46 190, 78 174, 120 174 C162 174, 194 190, 196 236 Z"
          fill="url(#airaBlazerGrad)"
        />
        {/* White Inner Collar / Shirt */}
        <path d="M96 175 L120 212 L144 175 Z" fill="#ffffff" />
        <path d="M88 178 L108 216 L95 220 L78 186 Z" fill="#1e40af" opacity="0.55" />
        <path d="M152 178 L132 216 L145 220 L162 186 Z" fill="#1e40af" opacity="0.55" />

        {/* Neck */}
        <rect x="106" y="152" width="28" height="28" rx="12" fill="#f3bfa0" />

        {/* Ears */}
        <circle cx="67" cy="116" r="10" fill="#f5c6a5" />
        <circle cx="173" cy="116" r="10" fill="#f5c6a5" />

        {/* Headset Band */}
        <path
          d="M62 110 C62 56, 178 56, 178 110"
          fill="none"
          stroke="url(#airaHeadsetGrad)"
          strokeWidth="6"
          strokeLinecap="round"
        />

        {/* Left & Right Earcups (Glow green while listening, blue while speaking) */}
        <rect x="55" y="102" width="14" height="28" rx="7" fill="url(#airaHeadsetGrad)" />
        <rect x="171" y="102" width="14" height="28" rx="7" fill="url(#airaHeadsetGrad)" />
        <motion.circle
          cx="62"
          cy="116"
          r="3.5"
          fill={listening ? '#10b981' : speaking ? '#3b82f6' : '#64748b'}
          animate={{ opacity: listening || speaking ? [0.5, 1, 0.5] : 0.6 }}
          transition={{ repeat: Infinity, duration: 0.9 }}
        />
        <motion.circle
          cx="178"
          cy="116"
          r="3.5"
          fill={listening ? '#10b981' : speaking ? '#3b82f6' : '#64748b'}
          animate={{ opacity: listening || speaking ? [0.5, 1, 0.5] : 0.6 }}
          transition={{ repeat: Infinity, duration: 0.9 }}
        />

        {/* Face */}
        <path
          d="M71 106 C71 68, 93 52, 120 52 C147 52, 169 68, 169 106 C169 144, 146 164, 120 164 C94 164, 71 144, 71 106 Z"
          fill="url(#airaSkinGrad)"
        />

        {/* Soft Cheek Blush */}
        <ellipse cx="88" cy="126" rx="9" ry="5" fill="#f43f5e" opacity="0.14" />
        <ellipse cx="152" cy="126" rx="9" ry="5" fill="#f43f5e" opacity="0.14" />

        {/* Front Hair Bangs */}
        <path
          d="M68 102 C69 64, 92 44, 120 44 C148 44, 171 64, 172 102 C164 84, 146 76, 126 74 C112 86, 90 88, 68 102 Z"
          fill="url(#airaHairGrad)"
        />

        {/* Eyebrows (subtle lift when speaking or attentive) */}
        <motion.path
          d="M87 95 Q97 90 107 94"
          fill="none"
          stroke="#1e293b"
          strokeWidth="2.8"
          strokeLinecap="round"
          animate={{ y: speaking ? [0, -1.5, 0] : listening ? -1 : 0 }}
          transition={{ repeat: speaking ? Infinity : 0, duration: 0.8 }}
        />
        <motion.path
          d="M133 94 Q143 90 153 95"
          fill="none"
          stroke="#1e293b"
          strokeWidth="2.8"
          strokeLinecap="round"
          animate={{ y: speaking ? [0, -1.5, 0] : listening ? -1 : 0 }}
          transition={{ repeat: speaking ? Infinity : 0, duration: 0.8 }}
        />

        {/* Eyes with Natural Blink */}
        <motion.g
          animate={{ scaleY: [1, 1, 0.08, 1, 1] }}
          transition={{
            repeat: Infinity,
            duration: 4.2,
            times: [0, 0.92, 0.95, 0.98, 1],
          }}
          style={{ transformOrigin: '120px 108px' }}
        >
          {/* Left Eye */}
          <ellipse cx="97" cy="108" rx="6.5" ry="7.2" fill="#0f172a" />
          <circle cx="99.2" cy="105.5" r="2.2" fill="#ffffff" />
          <circle cx="95.2" cy="110.2" r="1" fill="#ffffff" opacity="0.7" />

          {/* Right Eye */}
          <ellipse cx="143" cy="108" rx="6.5" ry="7.2" fill="#0f172a" />
          <circle cx="145.2" cy="105.5" r="2.2" fill="#ffffff" />
          <circle cx="141.2" cy="110.2" r="1" fill="#ffffff" opacity="0.7" />
        </motion.g>

        {/* Subtle Nose */}
        <path
          d="M119 114 Q122 121 118 124"
          fill="none"
          stroke="#d99b78"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Headset Boom Mic */}
        <path
          d="M62 122 Q68 144 102 146"
          fill="none"
          stroke="#334155"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="98" y="143" width="10" height="6" rx="3" fill="#0f172a" />

        {/* Dynamic Mouth: Lip-Sync when Speaking, Warm Smile when Listening/Idle */}
        {speaking ? (
          <g>
            <motion.ellipse
              cx="120"
              cy="140"
              fill="#be123c"
              stroke="#881337"
              strokeWidth="1.2"
              animate={{
                rx: [7, 9.5, 5.5, 8.5, 7],
                ry: [2.5, 6.5, 3, 5.5, 2.5],
              }}
              transition={{ repeat: Infinity, duration: 0.42, ease: 'easeInOut' }}
            />
            <motion.ellipse
              cx="120"
              cy="143"
              rx="4.5"
              fill="#fb7185"
              animate={{ ry: [0.8, 2.2, 0.8, 1.8, 0.8] }}
              transition={{ repeat: Infinity, duration: 0.42, ease: 'easeInOut' }}
            />
          </g>
        ) : (
          <path
            d={listening ? 'M108 138 Q120 147 132 138' : 'M109 138 Q120 145 131 138'}
            fill="none"
            stroke="#9f1239"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        )}
      </motion.svg>
    </div>
  )
}
