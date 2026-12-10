import React from 'react';

interface BrandMarkProps {
  compact?: boolean;
  tone?: 'light' | 'dark';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false, tone = 'light' }) => {
  const textColor = tone === 'light' ? 'text-white' : 'text-[#0f2147]';
  const subColor = tone === 'light' ? 'text-slate-300' : 'text-slate-500';

  return (
    <div className="flex items-center gap-3 shrink-0 select-none">
      <svg
        width="36"
        height="36"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="64"
          height="64"
          rx="14"
          fill={tone === 'light' ? '#1b3670' : '#0f2147'}
        />
        <path
          d="M11 16h9.5l8 23.5 5.5-15-3.5-8.5h8.5l4.8 13.5-4.8 9.5-9.5 13L11 16z"
          fill="#ffffff"
        />
        <path
          d="M33.5 36.5l3.8-7.8 7.5 18.8 7.5-20.5 7.2 24h-6.8l-3.8-11.2-4.8 11.2-10.6-14.5z"
          fill="#ffffff"
        />
        <path
          d="M23.5 50.5c5-9 10.8-20.5 17.5-36"
          stroke="#f28b28"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      </svg>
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
