import React from 'react';

interface CricketLogoProps {
  size?: 'sm' | 'lg';
}

export const CricketLogo: React.FC<CricketLogoProps> = ({ size = 'sm' }) => {
  const isLarge = size === 'lg';
  return (
    <svg
      viewBox="0 0 300 104"
      className={isLarge ? 'w-64 sm:w-80 h-auto drop-shadow-[0_6px_0_rgba(15,23,15,0.55)]' : 'w-36 sm:w-44 h-auto drop-shadow-[0_3px_0_rgba(15,23,15,0.55)]'}
      aria-label="Cricket Chaos"
      role="img"
    >
      {/* Dark cartoon backing splash */}
      <path
        d="M34 22 C60 8, 240 8, 266 22 C280 34, 278 74, 262 86 C230 98, 70 98, 38 86 C22 74, 20 34, 34 22 Z"
        fill="#1E242B"
        stroke="#0F1419"
        strokeWidth="4"
      />
      {/* Left burst rays */}
      <g stroke="#FBBF24" strokeWidth="4.5" strokeLinecap="round">
        <line x1="8" y1="36" x2="24" y2="44" />
        <line x1="4" y1="54" x2="22" y2="54" />
        <line x1="10" y1="72" x2="26" y2="64" />
      </g>
      {/* Right burst rays */}
      <g stroke="#FBBF24" strokeWidth="4.5" strokeLinecap="round">
        <line x1="292" y1="36" x2="276" y2="44" />
        <line x1="296" y1="54" x2="278" y2="54" />
        <line x1="290" y1="72" x2="274" y2="64" />
      </g>
      {/* CRICKET */}
      <text
        x="150"
        y="46"
        textAnchor="middle"
        fontFamily="Outfit, system-ui, sans-serif"
        fontWeight="900"
        fontSize="33"
        letterSpacing="1.5"
        fill="#FFFFFF"
        stroke="#0F1419"
        strokeWidth="5"
        paintOrder="stroke"
      >
        CRICKET
      </text>
      {/* CHAOS */}
      <text
        x="150"
        y="83"
        textAnchor="middle"
        fontFamily="Outfit, system-ui, sans-serif"
        fontWeight="900"
        fontSize="40"
        letterSpacing="2"
        fill="#FBBF24"
        stroke="#0F1419"
        strokeWidth="5.5"
        paintOrder="stroke"
      >
        CHAOS
      </text>
    </svg>
  );
};
