import React, {useState} from 'react';
import {Award, Trophy} from 'lucide-react';
import {getCategoryTheme} from '../lib/sportTheme';
import type {SportCategory} from '../types/isports';

interface ResilientPhotoProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackCategory?: SportCategory;
}

export const ResilientPhoto: React.FC<ResilientPhotoProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle = 'iSPORTS Campus Athletics',
  fallbackCategory,
}) => {
  const [failed, setFailed] = useState(false);
  const theme = getCategoryTheme(fallbackCategory);

  if (failed || !src) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white ${className}`}
      >
        <Trophy className="w-8 h-8 text-amber-400 mb-2" aria-hidden="true" />
        <p className="font-display-athletic text-xl font-bold tracking-tight">{fallbackTitle}</p>
        <p className={`text-xs mt-1 ${theme.accentTextClass}`}>{theme.shortName}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const CategoryVectorGraphic: React.FC<{category: SportCategory; className?: string}> = ({
  category,
  className = 'w-8 h-8',
}) => {
  const theme = getCategoryTheme(category);
  const stroke = theme.dotColorHex;

  if (category === 'Athletics') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#FFF7ED" stroke="#FED7AA" />
        <path d="M8 28C14 16 20 12 32 12" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M8 32C15 21 21 17 32 17" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" opacity="0.7" />
        <circle cx="28" cy="12" r="2.5" fill={stroke} />
      </svg>
    );
  }
  if (category === 'Indigenous & Traditional Indian Games') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#FFFBEB" stroke="#FDE68A" />
        <rect x="8" y="11" width="24" height="18" rx="2" stroke={stroke} strokeWidth="2" />
        <line x1="20" y1="11" x2="20" y2="29" stroke={stroke} strokeWidth="2" />
        <line x1="13" y1="11" x2="13" y2="29" stroke={stroke} strokeWidth="1.5" strokeDasharray="2 2" />
        <line x1="27" y1="11" x2="27" y2="29" stroke={stroke} strokeWidth="1.5" strokeDasharray="2 2" />
      </svg>
    );
  }
  if (category === 'Combat & Martial Arts') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#FFF1F2" stroke="#FECDD3" />
        <circle cx="20" cy="20" r="10" stroke={stroke} strokeWidth="2" />
        <circle cx="20" cy="20" r="5" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="1.5" />
      </svg>
    );
  }
  if (category === 'Outdoor & Indoor Team Sports') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#ECFDF5" stroke="#A7F3D0" />
        <rect x="7" y="10" width="26" height="20" rx="2" stroke={stroke} strokeWidth="2" />
        <line x1="20" y1="10" x2="20" y2="30" stroke={stroke} strokeWidth="1.5" />
        <circle cx="20" cy="20" r="4" stroke={stroke} strokeWidth="1.5" />
      </svg>
    );
  }
  if (category === 'Racquet, Paddle & Net Sports') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#EFF6FF" stroke="#BFDBFE" />
        <ellipse cx="18" cy="16" rx="7" ry="9" transform="rotate(-25 18 16)" stroke={stroke} strokeWidth="2" />
        <line x1="22" y1="23" x2="29" y2="32" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="28" cy="13" r="2.5" fill={stroke} />
      </svg>
    );
  }
  if (category === 'Indoor Board, Cue & Mind Sports') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#EEF2FF" stroke="#C7D2FE" />
        <rect x="10" y="10" width="20" height="20" rx="2" stroke={stroke} strokeWidth="2" />
        <rect x="10" y="10" width="10" height="10" fill={stroke} fillOpacity="0.25" />
        <rect x="20" y="20" width="10" height="10" fill={stroke} fillOpacity="0.25" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="10" fill="#F0FDFA" stroke="#99F6E4" />
      <path d="M8 17C11 14 14 14 17 17C20 20 23 20 26 17C28 15 30 15 32 17" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      <path d="M8 24C11 21 14 21 17 24C20 27 23 27 26 24C28 22 30 22 32 24" stroke={stroke} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
};

export const StadiumTrackGraphic: React.FC<{className?: string}> = ({className = ''}) => (
  <svg
    viewBox="0 0 440 180"
    fill="none"
    className={`w-full h-auto ${className}`}
    role="img"
    aria-label="Collegiate stadium 400m athletics track and multi-sport infield schematic"
  >
    <rect x="2" y="2" width="436" height="176" rx="18" fill="#0B192E" stroke="#1E293B" strokeWidth="2" />
    {/* Outer terracotta track oval */}
    <rect x="24" y="22" width="392" height="136" rx="68" fill="#9A3412" stroke="#FB923C" strokeWidth="2.5" />
    <rect x="34" y="32" width="372" height="116" rx="58" stroke="#FDBA74" strokeWidth="1" strokeOpacity="0.45" />
    <rect x="44" y="42" width="352" height="96" rx="48" stroke="#FDBA74" strokeWidth="1" strokeOpacity="0.45" />
    {/* Green turf infield */}
    <rect x="56" y="52" width="328" height="76" rx="38" fill="#065F46" stroke="#34D399" strokeWidth="2" />
    {/* Pitch markings */}
    <line x1="220" y1="52" x2="220" y2="128" stroke="#A7F3D0" strokeWidth="1.5" strokeOpacity="0.6" />
    <circle cx="220" cy="90" r="18" stroke="#A7F3D0" strokeWidth="1.5" strokeOpacity="0.65" />
    <rect x="74" y="72" width="34" height="36" stroke="#A7F3D0" strokeWidth="1.5" strokeOpacity="0.55" />
    <rect x="332" y="72" width="34" height="36" stroke="#A7F3D0" strokeWidth="1.5" strokeOpacity="0.55" />
    {/* Finish line */}
    <line x1="286" y1="22" x2="286" y2="52" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="3 3" />
    {/* Lane markers */}
    <text x="155" y="94" fill="#ECFDF5" fontSize="11" fontWeight="700" fontFamily="monospace">
      INFIELD ARENA
    </text>
    <text x="294" y="40" fill="#FFEDD5" fontSize="10" fontWeight="600" fontFamily="monospace">
      FINISH
    </text>
  </svg>
);

export const PodiumCrestIcon: React.FC = () => (
  <Award className="w-5 h-5 text-amber-500" aria-hidden="true" />
);
