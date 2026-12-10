import React from 'react';

interface BrandMarkProps {
  compact?: boolean;
  tone?: 'light' | 'dark';
  logoSrc?: string;
  logoAlt?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  compact = false,
  tone = 'light',
  logoSrc = '/assets/aistudio/image.png',
  logoAlt = 'Wellness Medical Center',
}) => {
  const textColor = tone === 'light' ? 'text-white' : 'text-[#0f2147]';
  const subColor = tone === 'light' ? 'text-slate-300' : 'text-slate-500';

  return (
    <div className="flex items-center gap-3 shrink-0 select-none">
      <img
        src={logoSrc}
        alt={logoAlt}
        className="h-9 w-auto max-w-[140px] object-contain shrink-0"
      />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className={`text-[15px] font-bold tracking-tight whitespace-nowrap ${textColor}`}>
            WM Center
          </div>
          <div className={`text-[11px] font-medium whitespace-nowrap ${subColor}`}>
            Annual Planning 2027
          </div>
        </div>
      )}
    </div>
  );
};