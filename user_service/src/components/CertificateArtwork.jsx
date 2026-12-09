import React, { useId, useMemo } from 'react';
import QRCode from 'qrcode';

export function QrCodeSvg({ value, className = 'w-16 h-16', darkColor = '#061d38' }) {
  const { totalSize, pathData } = useMemo(() => {
    try {
      const qr = QRCode.create(value || 'https://www.panafricanscholars.com/verify', {
        errorCorrectionLevel: 'M'
      });
      const size = qr.modules.size;
      const quiet = 2;
      const commands = [];
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          if (qr.modules.get(r, c)) {
            commands.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
          }
        }
      }
      return { totalSize: size + quiet * 2, pathData: commands.join('') };
    } catch {
      return { totalSize: 25, pathData: '' };
    }
  }, [value]);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${totalSize} ${totalSize}`}
      shapeRendering="crispEdges"
      className={className}
      role="img"
      aria-label={`QR verification code for ${value}`}
    >
      <rect width={totalSize} height={totalSize} fill="#ffffff" />
      <path d={pathData} fill={darkColor} />
    </svg>
  );
}

export function EngravedCorner({ className = 'w-10 h-10', rotate = 0 }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      fill="none"
      style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined}
      className={className}
      aria-hidden="true"
    >
      <path d="M4 44V12C4 7.58172 7.58172 4 12 4H44" stroke="#9E7B2F" strokeWidth="1.4" />
      <path d="M9 40V14C9 11.2386 11.2386 9 14 9H40" stroke="#061d38" strokeWidth="0.9" strokeOpacity="0.65" />
      <rect x="4" y="4" width="5" height="5" stroke="#9E7B2F" strokeWidth="1.2" fill="#FAF8F3" />
      <circle cx="14" cy="14" r="1.5" fill="#9E7B2F" />
    </svg>
  );
}

export function EngravedCouncilSeal({ year = '2027', className = 'w-24 h-24' }) {
  const uid = useId();
  const topId = `sealTopArc-${uid}`;
  const bottomId = `sealBottomArc-${uid}`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 140 140"
      className={className}
      role="img"
      aria-label="Pan-African Scholars Academic Council Official Seal"
    >
      <defs>
        <path id={topId} d="M 24,70 A 46,46 0 1,1 116,70" />
        <path id={bottomId} d="M 118,74 A 48,48 0 1,1 22,74" />
      </defs>

      {/* Outer Guilloche Ring */}
      <circle cx="70" cy="70" r="64" fill="#FAF6EA" stroke="#9E7B2F" strokeWidth="2.2" />
      <circle cx="70" cy="70" r="59" fill="none" stroke="#061d38" strokeWidth="1" strokeDasharray="2 2.2" />
      <circle cx="70" cy="70" r="54" fill="none" stroke="#9E7B2F" strokeWidth="1" />
      <circle cx="70" cy="70" r="35" fill="#061d38" stroke="#9E7B2F" strokeWidth="1.5" />
      <circle cx="70" cy="70" r="31" fill="none" stroke="#C5A059" strokeWidth="0.7" />

      {/* Circular Inscription */}
      <text
        fill="#061d38"
        fontSize="7.4"
        fontWeight="700"
        letterSpacing="1.8"
        fontFamily="Georgia, serif"
      >
        <textPath href={`#${topId}`} startOffset="50%" textAnchor="middle">
          PAN-AFRICAN SCHOLARS
        </textPath>
      </text>
      <text
        fill="#7B5E1D"
        fontSize="6.8"
        fontWeight="700"
        letterSpacing="1.5"
        fontFamily="Georgia, serif"
      >
        <textPath href={`#${bottomId}`} startOffset="50%" textAnchor="middle">
          ACADEMIC COUNCIL
        </textPath>
      </text>

      {/* Center Emblem */}
      <text
        x="70"
        y="62"
        textAnchor="middle"
        fill="#E5C878"
        fontSize="7.5"
        fontWeight="700"
        letterSpacing="1.4"
        fontFamily="Georgia, serif"
      >
        LAUREATE
      </text>
      <line x1="48" y1="68" x2="92" y2="68" stroke="#C5A059" strokeWidth="0.8" />
      <text
        x="70"
        y="83"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="13.5"
        fontWeight="700"
        letterSpacing="1.5"
        fontFamily="Georgia, serif"
      >
        {year}
      </text>
      <text
        x="70"
        y="94"
        textAnchor="middle"
        fill="#C5A059"
        fontSize="6"
        fontWeight="600"
        letterSpacing="1.2"
        fontFamily="Georgia, serif"
      >
        SEALED
      </text>
    </svg>
  );
}
