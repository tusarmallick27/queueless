export function BrandLogo({
  size = 'md',
  lightText = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  lightText?: boolean;
}) {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 38 : 32;
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="qlGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00C9E8" />
            <stop offset="55%" stopColor="#17A2A8" />
            <stop offset="100%" stopColor="#36D6B0" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#101B2A" stroke="url(#qlGrad)" strokeWidth="2.2" />
        <circle cx="19" cy="19" r="9.5" stroke="url(#qlGrad)" strokeWidth="3.2" />
        <path d="M23.5 23.5L30.5 30.5" stroke="#36D6B0" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="19" cy="19" r="3" fill="#00C9E8" />
      </svg>
      <span
        className={`font-display font-bold tracking-tight ${textSize} ${
          lightText ? 'text-[#F4F8FC]' : 'text-[#0F172A] dark:text-[#F4F8FC]'
        }`}
      >
        QUEUELESS
      </span>
    </span>
  );
}
