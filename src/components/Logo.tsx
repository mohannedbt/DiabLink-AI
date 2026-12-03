/** DiabLink AI brand mark (drop + pulse + link node). Source files: /brand. */
export function LogoMark({size = 32, className = ''}: {size?: number; className?: string}) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" role="img" aria-label="DiabLink AI" className={className}>
      <defs><linearGradient id="dl-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#14b8a6" /><stop offset="1" stopColor="#0f766e" /></linearGradient></defs>
      <rect width="128" height="128" rx="30" fill="url(#dl-g)" />
      <g transform="translate(64 66) scale(.8) translate(-64 -64)">
        <path d="M64 14 C64 14 28 54 28 80 a36 36 0 0 0 72 0 C100 54 64 14 64 14 Z" fill="#fff" />
        <path d="M45 82 H55 L61 67 L70 98 L76 80 H84" fill="none" stroke="#0f766e" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="91" cy="80" r="6.5" fill="#f97316" />
      </g>
    </svg>
  );
}

export function Logo({size = 32, light = false, tagline = false}: {size?: number; light?: boolean; tagline?: boolean}) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <LogoMark size={size} />
      <span className="leading-none">
        <span className="font-display font-extrabold tracking-tight" style={{fontSize: size * 0.62}}>
          <span className={light ? 'text-white' : 'text-slate-900'}>Diab</span>
          <span className={light ? 'text-teal-300' : 'text-teal-600'}>Link</span>
          <span className={`ml-1.5 align-middle rounded-lg px-1.5 py-0.5 text-[0.55em] font-bold ${light ? 'bg-white text-teal-800' : 'bg-teal-600 text-white'}`}>AI</span>
        </span>
        {tagline && <span className={`block mt-1 text-[10px] font-semibold tracking-wider uppercase ${light ? 'text-white/60' : 'text-slate-500'}`}>Suivi du diabète · Patient · Médecin · Labo</span>}
      </span>
    </span>
  );
}
