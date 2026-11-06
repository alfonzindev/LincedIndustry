import { FC } from 'react';

export const ProductosLincedBanner: FC = () => (
  <svg
    viewBox="0 0 600 240"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ width: '100%', height: '100%', display: 'block', borderRadius: '12px 12px 0 0' }}
    aria-label="Productos Linced - Bebidas Terminadas"
  >
    <defs>
      {/* Background gradients */}
      <linearGradient id="pBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#071a38" />
        <stop offset="50%" stopColor="#0d2e5c" />
        <stop offset="100%" stopColor="#07152b" />
      </linearGradient>
      <radialGradient id="pGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#24c7eb" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#071a38" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="pPedestal" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#1e3e68" />
        <stop offset="100%" stopColor="#0a192e" />
      </linearGradient>

      {/* Water bottle gradient */}
      <linearGradient id="waterGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#e2f7fc" stopOpacity="0.85" />
        <stop offset="35%" stopColor="#ffffff" stopOpacity="0.95" />
        <stop offset="70%" stopColor="#9be1f5" stopOpacity="0.75" />
        <stop offset="100%" stopColor="#5dc0dc" stopOpacity="0.9" />
      </linearGradient>

      {/* Energy can gradient */}
      <linearGradient id="energyGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#081e3a" />
        <stop offset="30%" stopColor="#19488a" />
        <stop offset="60%" stopColor="#0c2344" />
        <stop offset="100%" stopColor="#24c7eb" />
      </linearGradient>

      {/* Juice bottle gradient */}
      <linearGradient id="juiceGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.9" />
        <stop offset="30%" stopColor="#fbbf24" stopOpacity="0.98" />
        <stop offset="70%" stopColor="#f97316" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#ea580c" stopOpacity="0.95" />
      </linearGradient>

      {/* Nectar bottle gradient */}
      <linearGradient id="nectarGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#e11d48" stopOpacity="0.88" />
        <stop offset="30%" stopColor="#fb7185" stopOpacity="0.96" />
        <stop offset="70%" stopColor="#be123c" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#881337" stopOpacity="0.95" />
      </linearGradient>

      <filter id="pDropShadow" x="-10%" y="-10%" width="120%" height="130%">
        <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#000" floodOpacity="0.4" />
      </filter>
    </defs>

    {/* Backdrop */}
    <rect width="600" height="240" fill="url(#pBg)" />
    <circle cx="300" cy="110" r="170" fill="url(#pGlow)" />

    {/* Factory grid floor lines */}
    <g opacity="0.18" stroke="#24c7eb" strokeWidth="1">
      <line x1="0" y1="200" x2="600" y2="200" />
      <line x1="0" y1="218" x2="600" y2="218" />
      <line x1="0" y1="235" x2="600" y2="235" />
      <line x1="80" y1="195" x2="20" y2="240" />
      <line x1="200" y1="195" x2="160" y2="240" />
      <line x1="320" y1="195" x2="310" y2="240" />
      <line x1="440" y1="195" x2="460" y2="240" />
      <line x1="530" y1="195" x2="570" y2="240" />
    </g>

    {/* Polished Pedestal */}
    <rect x="70" y="185" width="460" height="26" rx="6" fill="url(#pPedestal)" stroke="#2b5585" strokeWidth="1.2" />
    <line x1="72" y1="187" x2="528" y2="187" stroke="#24c7eb" strokeWidth="1.5" opacity="0.6" />

    {/* Product 1: AGUA MINERAL LINCED AQUA (Left) */}
    <g filter="url(#pDropShadow)" transform="translate(130, 48)">
      {/* Cap */}
      <rect x="23" y="0" width="16" height="12" rx="2" fill="#0284c7" />
      {/* Neck */}
      <path d="M25 12 L25 24 L21 34 L17 48 L17 140 L45 140 L45 48 L41 34 L37 24 L37 12 Z" fill="url(#waterGrad)" />
      {/* Water label */}
      <rect x="17" y="70" width="28" height="38" rx="2" fill="#0369a1" opacity="0.9" />
      <rect x="19" y="80" width="24" height="6" rx="1" fill="#e0f2fe" />
      <text x="31" y="85" fill="#0369a1" fontSize="4.5" fontWeight="bold" textAnchor="middle">LINCED</text>
      <text x="31" y="94" fill="#bae6fd" fontSize="4" fontWeight="600" textAnchor="middle">AGUA PURA</text>
      {/* Water reflection */}
      <path d="M20 48 Q23 90 20 135" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
    </g>

    {/* Product 2: BEBIDA ENERGÉTICA VOLT LINCED (Center-Left) */}
    <g filter="url(#pDropShadow)" transform="translate(215, 62)">
      {/* Can body */}
      <rect x="0" y="0" width="42" height="126" rx="7" fill="url(#energyGrad)" stroke="#1e40af" strokeWidth="0.8" />
      {/* Top rim */}
      <ellipse cx="21" cy="4" rx="18" ry="4" fill="#94a3b8" />
      <ellipse cx="21" cy="3" rx="15" ry="2.5" fill="#475569" />
      {/* Can graphics */}
      <path d="M23 32 L15 65 L27 65 L17 98 L32 58 L20 58 Z" fill="#24c7eb" />
      <text x="21" y="112" fill="#ffffff" fontSize="6" fontWeight="bold" letterSpacing="1" textAnchor="middle">VOLT</text>
      <text x="21" y="119" fill="#38bdf8" fontSize="4" fontWeight="bold" letterSpacing="0.5" textAnchor="middle">ENERGY</text>
      {/* Metal highlight */}
      <line x1="8" y1="10" x2="8" y2="118" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.4" />
    </g>

    {/* Product 3: NÉCTAR DE MANGO / FRUTAL (Center-Right) */}
    <g filter="url(#pDropShadow)" transform="translate(305, 52)">
      {/* Cap */}
      <rect x="20" y="0" width="22" height="11" rx="2" fill="#d97706" />
      {/* Bottle glass & juice */}
      <path d="M23 11 L23 28 L17 44 L14 62 L14 136 L48 136 L48 62 L45 44 L39 28 L39 11 Z" fill="url(#juiceGrad)" />
      {/* Nectar Label */}
      <rect x="14" y="68" width="34" height="42" rx="2" fill="#ffffff" opacity="0.95" />
      <circle cx="31" cy="85" r="9" fill="#f59e0b" />
      <text x="31" y="88" fill="#ffffff" fontSize="6" fontWeight="bold" textAnchor="middle">MANGO</text>
      <text x="31" y="103" fill="#b45309" fontSize="4.5" fontWeight="bold" textAnchor="middle">NÉCTAR</text>
      {/* Gloss */}
      <path d="M18 58 L18 128" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
    </g>

    {/* Product 4: JUGO DE FRUTAS / BERRY (Right) */}
    <g filter="url(#pDropShadow)" transform="translate(395, 54)">
      {/* Cap */}
      <rect x="18" y="0" width="20" height="11" rx="2" fill="#9f1239" />
      {/* Bottle */}
      <path d="M21 11 L21 26 L16 42 L13 60 L13 134 L43 134 L43 60 L40 42 L35 26 L35 11 Z" fill="url(#nectarGrad)" />
      {/* Label */}
      <rect x="13" y="70" width="30" height="38" rx="2" fill="#fff1f2" opacity="0.95" />
      <text x="28" y="86" fill="#881337" fontSize="5.5" fontWeight="bold" textAnchor="middle">BERRY</text>
      <text x="28" y="97" fill="#be123c" fontSize="4" fontWeight="600" textAnchor="middle">FRUTAL</text>
      {/* Gloss */}
      <path d="M17 55 L17 125" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    </g>

    {/* Overlay Badges */}
    <g transform="translate(24, 22)">
      <rect width="136" height="24" rx="12" fill="#082247" stroke="#24c7eb" strokeWidth="1" opacity="0.9" />
      <circle cx="14" cy="12" r="4.5" fill="#24c7eb" />
      <text x="26" y="16" fill="#e2f7fc" fontSize="9.5" fontWeight="700" letterSpacing="0.5">PRODUCTOS LINCED</text>
    </g>
    <g transform="translate(436, 22)">
      <rect width="140" height="24" rx="12" fill="#082247" stroke="#3b82f6" strokeWidth="1" opacity="0.9" />
      <text x="70" y="16" fill="#93c5fd" fontSize="9" fontWeight="600" textAnchor="middle">BEBIDAS TERMINADAS</text>
    </g>
  </svg>
);

export const MaterialesBanner: FC = () => (
  <svg
    viewBox="0 0 600 240"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ width: '100%', height: '100%', display: 'block', borderRadius: '12px 12px 0 0' }}
    aria-label="Materiales e Insumos Industriales"
  >
    <defs>
      {/* Background gradients */}
      <linearGradient id="mBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0c1b2f" />
        <stop offset="50%" stopColor="#152b47" />
        <stop offset="100%" stopColor="#091524" />
      </linearGradient>
      <radialGradient id="mGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.25" />
        <stop offset="100%" stopColor="#0c1b2f" stopOpacity="0" />
      </radialGradient>

      {/* Cardboard box gradient */}
      <linearGradient id="boxFront" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#c29158" />
        <stop offset="100%" stopColor="#9a6e38" />
      </linearGradient>
      <linearGradient id="boxSide" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#a77a43" />
        <stop offset="100%" stopColor="#7e5627" />
      </linearGradient>
      <linearGradient id="boxTop" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#deb37c" />
        <stop offset="100%" stopColor="#b9884c" />
      </linearGradient>

      {/* Preforms plastic gradient */}
      <linearGradient id="petGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.8" />
        <stop offset="40%" stopColor="#ffffff" stopOpacity="0.95" />
        <stop offset="80%" stopColor="#7dd3fc" stopOpacity="0.75" />
        <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.85" />
      </linearGradient>

      {/* Film roll gradient */}
      <linearGradient id="filmGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.85" />
        <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
        <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.8" />
      </linearGradient>

      <filter id="mDropShadow" x="-10%" y="-10%" width="120%" height="130%">
        <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#000" floodOpacity="0.45" />
      </filter>
    </defs>

    {/* Backdrop */}
    <rect width="600" height="240" fill="url(#mBg)" />
    <circle cx="320" cy="115" r="180" fill="url(#mGlow)" />

    {/* Warehouse Shelving Silhouette in background */}
    <g opacity="0.2" stroke="#64748b" strokeWidth="2">
      <line x1="40" y1="30" x2="40" y2="210" />
      <line x1="560" y1="30" x2="560" y2="210" />
      <line x1="40" y1="70" x2="560" y2="70" />
      <line x1="40" y1="130" x2="560" y2="130" />
      <line x1="40" y1="190" x2="560" y2="190" />
      <line x1="40" y1="70" x2="160" y2="130" strokeDasharray="4 4" />
      <line x1="440" y1="130" x2="560" y2="70" strokeDasharray="4 4" />
    </g>

    {/* Wooden Pallet Base */}
    <g filter="url(#mDropShadow)" transform="translate(60, 182)">
      {/* Top slats */}
      <rect x="0" y="0" width="480" height="8" rx="1.5" fill="#b4834b" />
      <rect x="15" y="8" width="50" height="14" fill="#784f23" />
      <rect x="215" y="8" width="50" height="14" fill="#784f23" />
      <rect x="415" y="8" width="50" height="14" fill="#784f23" />
      {/* Bottom slats */}
      <rect x="0" y="22" width="480" height="6" rx="1" fill="#926231" />
    </g>

    {/* ELEMENT 1: Pallet of Corrugated Cardboard Boxes (Left) */}
    <g filter="url(#mDropShadow)" transform="translate(85, 76)">
      {/* Bottom Box */}
      <path d="M0 45 L65 25 L130 45 L65 65 Z" fill="url(#boxTop)" />
      <path d="M0 45 L65 65 L65 106 L0 86 Z" fill="url(#boxFront)" />
      <path d="M65 65 L130 45 L130 86 L65 106 Z" fill="url(#boxSide)" />
      {/* Top Box */}
      <path d="M15 15 L75 -5 L135 15 L75 35 Z" fill="url(#boxTop)" />
      <path d="M15 15 L75 35 L75 75 L15 55 Z" fill="url(#boxFront)" />
      <path d="M75 35 L135 15 L135 55 L75 75 Z" fill="url(#boxSide)" />
      {/* Box Industrial Tape & Labels */}
      <line x1="15" y1="35" x2="75" y2="55" stroke="#eab308" strokeWidth="6" opacity="0.75" />
      <rect x="30" y="42" width="24" height="14" rx="1" fill="#ffffff" opacity="0.9" />
      <line x1="33" y1="46" x2="51" y2="46" stroke="#1e293b" strokeWidth="1.5" />
      <line x1="33" y1="51" x2="47" y2="51" stroke="#64748b" strokeWidth="1" />
    </g>

    {/* ELEMENT 2: Translucent PET Preforms & Bottles (Center-Left) */}
    <g filter="url(#mDropShadow)" transform="translate(230, 72)">
      {/* Preform 1 */}
      <g transform="translate(0, 10)">
        <rect x="6" y="0" width="16" height="8" rx="1.5" fill="#38bdf8" />
        <rect x="8" y="8" width="12" height="92" rx="6" fill="url(#petGrad)" stroke="#7dd3fc" strokeWidth="0.8" />
        <line x1="10" y1="14" x2="10" y2="92" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      </g>
      {/* Preform 2 */}
      <g transform="translate(26, 0)">
        <rect x="6" y="0" width="16" height="8" rx="1.5" fill="#24c7eb" />
        <rect x="8" y="8" width="12" height="102" rx="6" fill="url(#petGrad)" stroke="#38bdf8" strokeWidth="0.8" />
        <line x1="10" y1="14" x2="10" y2="102" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      </g>
      {/* Preform 3 */}
      <g transform="translate(52, 18)">
        <rect x="6" y="0" width="16" height="8" rx="1.5" fill="#0284c7" />
        <rect x="8" y="8" width="12" height="84" rx="6" fill="url(#petGrad)" stroke="#7dd3fc" strokeWidth="0.8" />
        <line x1="10" y1="14" x2="10" y2="84" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      </g>
    </g>

    {/* ELEMENT 3: Colorful Plastic Caps Array (Center-Right) */}
    <g filter="url(#mDropShadow)" transform="translate(325, 105)">
      {/* Row 1 - Cyan Caps */}
      <rect x="0" y="45" width="22" height="14" rx="3" fill="#24c7eb" stroke="#0ea5e9" strokeWidth="0.8" />
      <rect x="25" y="45" width="22" height="14" rx="3" fill="#24c7eb" stroke="#0ea5e9" strokeWidth="0.8" />
      <rect x="50" y="45" width="22" height="14" rx="3" fill="#24c7eb" stroke="#0ea5e9" strokeWidth="0.8" />
      {/* Row 2 - Yellow Caps */}
      <rect x="12" y="28" width="22" height="14" rx="3" fill="#eab308" stroke="#ca8a04" strokeWidth="0.8" />
      <rect x="37" y="28" width="22" height="14" rx="3" fill="#eab308" stroke="#ca8a04" strokeWidth="0.8" />
      {/* Row 3 - Red Caps */}
      <rect x="24" y="11" width="22" height="14" rx="3" fill="#ef4444" stroke="#dc2626" strokeWidth="0.8" />
      {/* Cap ridges details */}
      <line x1="4" y1="50" x2="4" y2="56" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
      <line x1="29" y1="50" x2="29" y2="56" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
      <line x1="16" y1="33" x2="16" y2="39" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
      <line x1="28" y1="16" x2="28" y2="22" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
    </g>

    {/* ELEMENT 4: Industrial Plastic Stretch Film Roll & Labels Spool (Right) */}
    <g filter="url(#mDropShadow)" transform="translate(420, 68)">
      {/* Film roll cylinder */}
      <ellipse cx="40" cy="18" rx="28" ry="12" fill="#cbd5e1" stroke="#94a3b8" />
      <rect x="12" y="18" width="56" height="96" fill="url(#filmGrad)" />
      <ellipse cx="40" cy="114" rx="28" ry="12" fill="#94a3b8" stroke="#64748b" />
      {/* Core roll */}
      <ellipse cx="40" cy="18" rx="10" ry="5" fill="#475569" />
      {/* Gloss reflection on film */}
      <line x1="22" y1="20" x2="22" y2="110" stroke="#ffffff" strokeWidth="3" opacity="0.7" strokeLinecap="round" />

      {/* Label tape spool attached */}
      <g transform="translate(56, 45)">
        <ellipse cx="20" cy="12" rx="16" ry="8" fill="#f8fafc" />
        <rect x="4" y="12" width="32" height="55" fill="#f59e0b" />
        <ellipse cx="20" cy="67" rx="16" ry="8" fill="#d97706" />
        <text x="20" y="44" fill="#ffffff" fontSize="5.5" fontWeight="bold" textAnchor="middle">ETIQUETAS</text>
      </g>
    </g>

    {/* Overlay Badges */}
    <g transform="translate(24, 22)">
      <rect width="115" height="24" rx="12" fill="#1b2a40" stroke="#f59e0b" strokeWidth="1" opacity="0.9" />
      <circle cx="14" cy="12" r="4.5" fill="#f59e0b" />
      <text x="26" y="16" fill="#fef3c7" fontSize="9.5" fontWeight="700" letterSpacing="0.5">MATERIALES</text>
    </g>
    <g transform="translate(425, 22)">
      <rect width="150" height="24" rx="12" fill="#1b2a40" stroke="#94a3b8" strokeWidth="1" opacity="0.9" />
      <text x="75" y="16" fill="#e2e8f0" fontSize="9" fontWeight="600" textAnchor="middle">INSUMOS & SUMINISTROS</text>
    </g>
  </svg>
);
