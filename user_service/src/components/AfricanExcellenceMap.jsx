import React, { useState, useEffect, useMemo } from 'react';
import { Building2 } from 'lucide-react';
import { AFRICAN_COUNTRIES } from '../utils/africanData';

const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? 'https://african-scholar-production.up.railway.app/api' : 'http://localhost:5000/api');

const PAN_AFRICAN_COUNTRY_DATA = {
  'Algeria': { professors: '38,000+', phds: '30,000+', scholars: '68,000+', applications: 35, laureates: 8, flagship: 'University of Algiers', countryCode: 'DZ' },
  'Angola': { professors: '12,000+', phds: '9,500+', scholars: '21,500+', applications: 18, laureates: 3, flagship: 'Agostinho Neto University', countryCode: 'AO' },
  'Benin': { professors: '9,500+', phds: '7,800+', scholars: '17,300+', applications: 15, laureates: 2, flagship: "Université d'Abomey-Calavi", countryCode: 'BJ' },
  'Botswana': { professors: '8,200+', phds: '6,400+', scholars: '14,600+', applications: 19, laureates: 4, flagship: 'University of Botswana', countryCode: 'BW' },
  'Burkina Faso': { professors: '11,000+', phds: '8,900+', scholars: '19,900+', applications: 16, laureates: 3, flagship: 'Joseph Ki-Zerbo University', countryCode: 'BF' },
  'Burundi': { professors: '4,500+', phds: '3,800+', scholars: '8,300+', applications: 10, laureates: 1, flagship: 'University of Burundi', countryCode: 'BI' },
  'Cabo Verde': { professors: '2,800+', phds: '2,100+', scholars: '4,900+', applications: 8, laureates: 1, flagship: 'University of Cape Verde', countryCode: 'CV' },
  'Cameroon': { professors: '24,000+', phds: '19,000+', scholars: '43,000+', applications: 24, laureates: 5, flagship: 'University of Yaounde I', countryCode: 'CM' },
  'Central African Republic': { professors: '2,200+', phds: '1,800+', scholars: '4,000+', applications: 6, laureates: 1, flagship: 'University of Bangui', countryCode: 'CF' },
  'Chad': { professors: '3,800+', phds: '3,100+', scholars: '6,900+', applications: 9, laureates: 1, flagship: "University of N'Djamena", countryCode: 'TD' },
  'Comoros': { professors: '1,400+', phds: '1,100+', scholars: '2,500+', applications: 5, laureates: 1, flagship: 'University of the Comoros', countryCode: 'KM' },
  'Congo (Republic of the Congo)': { professors: '6,800+', phds: '5,400+', scholars: '12,200+', applications: 12, laureates: 2, flagship: 'Marien Ngouabi University', countryCode: 'CG' },
  'Congo (Democratic Republic of the Congo)': { professors: '28,000+', phds: '22,000+', scholars: '50,000+', applications: 25, laureates: 5, flagship: 'University of Kinshasa', countryCode: 'CD' },
  "Côte d'Ivoire": { professors: '22,000+', phds: '17,500+', scholars: '39,500+', applications: 23, laureates: 4, flagship: 'Félix Houphouët-Boigny University', countryCode: 'CI' },
  'Djibouti': { professors: '1,600+', phds: '1,200+', scholars: '2,800+', applications: 6, laureates: 1, flagship: 'University of Djibouti', countryCode: 'DJ' },
  'Egypt': { professors: '170,000+', phds: '140,000+', scholars: '310,000+', applications: 68, laureates: 21, flagship: 'Cairo University', countryCode: 'EG' },
  'Equatorial Guinea': { professors: '1,800+', phds: '1,300+', scholars: '3,100+', applications: 7, laureates: 1, flagship: 'National University of Equatorial Guinea', countryCode: 'GQ' },
  'Eritrea': { professors: '2,400+', phds: '1,900+', scholars: '4,300+', applications: 7, laureates: 1, flagship: 'Eritrea Institute of Technology', countryCode: 'ER' },
  'Eswatini': { professors: '3,200+', phds: '2,600+', scholars: '5,800+', applications: 11, laureates: 2, flagship: 'University of Eswatini', countryCode: 'SZ' },
  'Ethiopia': { professors: '31,000+', phds: '24,000+', scholars: '55,000+', applications: 32, laureates: 6, flagship: 'Addis Ababa University', countryCode: 'ET' },
  'Gabon': { professors: '5,400+', phds: '4,200+', scholars: '9,600+', applications: 12, laureates: 2, flagship: 'Omar Bongo University', countryCode: 'GA' },
  'Gambia': { professors: '2,600+', phds: '2,000+', scholars: '4,600+', applications: 9, laureates: 1, flagship: 'University of The Gambia', countryCode: 'GM' },
  'Ghana': { professors: '54,000+', phds: '41,000+', scholars: '95,000+', applications: 44, laureates: 13, flagship: 'KNUST', countryCode: 'GH' },
  'Guinea': { professors: '7,100+', phds: '5,600+', scholars: '12,700+', applications: 14, laureates: 2, flagship: 'Gamal Abdel Nasser University of Conakry', countryCode: 'GN' },
  'Guinea-Bissau': { professors: '1,500+', phds: '1,200+', scholars: '2,700+', applications: 5, laureates: 1, flagship: 'Amílcar Cabral University', countryCode: 'GW' },
  'Kenya': { professors: '68,000+', phds: '52,000+', scholars: '120,000+', applications: 52, laureates: 11, flagship: 'University of Nairobi', countryCode: 'KE' },
  'Lesotho': { professors: '3,100+', phds: '2,400+', scholars: '5,500+', applications: 8, laureates: 1, flagship: 'National University of Lesotho', countryCode: 'LS' },
  'Liberia': { professors: '3,400+', phds: '2,700+', scholars: '6,100+', applications: 9, laureates: 1, flagship: 'University of Liberia', countryCode: 'LR' },
  'Libya': { professors: '18,000+', phds: '14,000+', scholars: '32,000+', applications: 19, laureates: 3, flagship: 'University of Tripoli', countryCode: 'LY' },
  'Madagascar': { professors: '14,000+', phds: '11,000+', scholars: '25,000+', applications: 17, laureates: 3, flagship: 'University of Antananarivo', countryCode: 'MG' },
  'Malawi': { professors: '8,500+', phds: '6,800+', scholars: '15,300+', applications: 16, laureates: 3, flagship: 'University of Malawi', countryCode: 'MW' },
  'Mali': { professors: '9,200+', phds: '7,400+', scholars: '16,600+', applications: 15, laureates: 2, flagship: 'University of Bamako', countryCode: 'ML' },
  'Mauritania': { professors: '4,200+', phds: '3,300+', scholars: '7,500+', applications: 10, laureates: 1, flagship: 'University of Nouakchott', countryCode: 'MR' },
  'Mauritius': { professors: '7,500+', phds: '5,900+', scholars: '13,400+', applications: 18, laureates: 4, flagship: 'University of Mauritius', countryCode: 'MU' },
  'Morocco': { professors: '34,000+', phds: '26,000+', scholars: '60,000+', applications: 30, laureates: 6, flagship: 'Mohammed V University', countryCode: 'MA' },
  'Mozambique': { professors: '12,500+', phds: '9,800+', scholars: '22,300+', applications: 17, laureates: 3, flagship: 'Eduardo Mondlane University', countryCode: 'MZ' },
  'Namibia': { professors: '7,900+', phds: '6,200+', scholars: '14,100+', applications: 16, laureates: 3, flagship: 'University of Namibia', countryCode: 'NA' },
  'Niger': { professors: '6,400+', phds: '5,100+', scholars: '11,500+', applications: 12, laureates: 2, flagship: 'Abdou Moumouni University', countryCode: 'NE' },
  'Nigeria': { professors: '240,000+', phds: '180,000+', scholars: '420,000+', applications: 84, laureates: 17, flagship: 'University of Ibadan', countryCode: 'NG' },
  'Rwanda': { professors: '19,000+', phds: '16,000+', scholars: '35,000+', applications: 26, laureates: 5, flagship: 'University of Rwanda', countryCode: 'RW' },
  'São Tomé and Príncipe': { professors: '950+', phds: '720+', scholars: '1,670+', applications: 4, laureates: 1, flagship: 'University of São Tomé and Príncipe', countryCode: 'ST' },
  'Senegal': { professors: '25,000+', phds: '20,000+', scholars: '45,000+', applications: 28, laureates: 7, flagship: 'Cheikh Anta Diop University', countryCode: 'SN' },
  'Seychelles': { professors: '1,100+', phds: '850+', scholars: '1,950+', applications: 5, laureates: 1, flagship: 'University of Seychelles', countryCode: 'SC' },
  'Sierra Leone': { professors: '6,200+', phds: '4,900+', scholars: '11,100+', applications: 13, laureates: 2, flagship: 'Fourah Bay College (USL)', countryCode: 'SL' },
  'Somalia': { professors: '5,500+', phds: '4,200+', scholars: '9,700+', applications: 11, laureates: 1, flagship: 'Somali National University', countryCode: 'SO' },
  'South Africa': { professors: '190,000+', phds: '160,000+', scholars: '350,000+', applications: 76, laureates: 28, flagship: 'University of Cape Town', countryCode: 'ZA' },
  'South Sudan': { professors: '3,200+', phds: '2,500+', scholars: '5,700+', applications: 8, laureates: 1, flagship: 'University of Juba', countryCode: 'SS' },
  'Sudan': { professors: '26,000+', phds: '21,000+', scholars: '47,000+', applications: 22, laureates: 4, flagship: 'University of Khartoum', countryCode: 'SD' },
  'Tanzania': { professors: '21,000+', phds: '17,000+', scholars: '38,000+', applications: 18, laureates: 3, flagship: 'University of Dar es Salaam', countryCode: 'TZ' },
  'Togo': { professors: '7,800+', phds: '6,200+', scholars: '14,000+', applications: 14, laureates: 2, flagship: 'University of Lomé', countryCode: 'TG' },
  'Tunisia': { professors: '29,000+', phds: '23,000+', scholars: '52,000+', applications: 27, laureates: 5, flagship: 'Tunis El Manar University', countryCode: 'TN' },
  'Uganda': { professors: '42,000+', phds: '33,000+', scholars: '75,000+', applications: 38, laureates: 14, flagship: 'Makerere University', countryCode: 'UG' },
  'Zambia': { professors: '14,000+', phds: '11,000+', scholars: '25,000+', applications: 19, laureates: 3, flagship: 'University of Zambia', countryCode: 'ZM' },
  'Zimbabwe': { professors: '16,500+', phds: '13,000+', scholars: '29,500+', applications: 21, laureates: 4, flagship: 'University of Zimbabwe', countryCode: 'ZW' }
};

// Approximate geographic centroids [lat, lon] for all 54 African nations (with slight offsets in dense clusters for clean click targets)
const COUNTRY_COORDS = {
  'Algeria': [28.0, 2.6],
  'Angola': [-12.3, 17.5],
  'Benin': [9.6, 2.3],
  'Botswana': [-22.3, 24.7],
  'Burkina Faso': [12.3, -1.6],
  'Burundi': [-3.6, 29.9],
  'Cabo Verde': [15.5, -23.0],
  'Cameroon': [5.6, 12.4],
  'Central African Republic': [6.6, 20.9],
  'Chad': [15.4, 18.7],
  'Comoros': [-11.8, 43.5],
  'Congo (Republic of the Congo)': [-1.0, 15.2],
  'Congo (Democratic Republic of the Congo)': [-2.9, 23.6],
  "Côte d'Ivoire": [7.5, -5.5],
  'Djibouti': [11.8, 42.6],
  'Egypt': [26.8, 30.8],
  'Equatorial Guinea': [1.6, 10.3],
  'Eritrea': [15.3, 38.9],
  'Eswatini': [-26.5, 31.5],
  'Ethiopia': [9.1, 40.5],
  'Gabon': [-0.8, 11.6],
  'Gambia': [13.5, -16.2],
  'Ghana': [7.9, -1.0],
  'Guinea': [10.4, -10.9],
  'Guinea-Bissau': [11.8, -15.6],
  'Kenya': [0.2, 37.9],
  'Lesotho': [-29.6, 28.2],
  'Liberia': [6.4, -9.4],
  'Libya': [27.0, 17.2],
  'Madagascar': [-19.0, 46.7],
  'Malawi': [-13.2, 34.3],
  'Mali': [17.6, -3.9],
  'Mauritania': [20.3, -10.5],
  'Mauritius': [-20.3, 56.5],
  'Morocco': [31.8, -6.5],
  'Mozambique': [-18.2, 35.5],
  'Namibia': [-22.6, 17.1],
  'Niger': [17.6, 8.1],
  'Nigeria': [9.1, 8.7],
  'Rwanda': [-1.9, 29.9],
  'São Tomé and Príncipe': [0.3, 6.7],
  'Senegal': [14.7, -14.4],
  'Seychelles': [-4.7, 55.2],
  'Sierra Leone': [8.5, -11.8],
  'Somalia': [5.2, 46.2],
  'South Africa': [-30.6, 22.9],
  'South Sudan': [7.3, 30.2],
  'Sudan': [15.5, 30.2],
  'Tanzania': [-6.4, 34.9],
  'Togo': [8.2, 1.0],
  'Tunisia': [34.0, 9.5],
  'Uganda': [1.4, 32.3],
  'Zambia': [-13.1, 27.8],
  'Zimbabwe': [-19.0, 29.2]
};

const projectPoint = (lat, lon) => ({
  x: Math.round((24 + ((lon + 24) / 82) * 512) * 10) / 10,
  y: Math.round((24 + ((38 - lat) / 74) * 512) * 10) / 10
});

const AFRICA_MAINLAND_COORDS = [
  [35.8, -5.4], [36.8, 3.0], [37.1, 10.2], [33.0, 12.0], [31.2, 20.0], [31.5, 32.3],
  [28.0, 34.5], [22.0, 36.8], [15.6, 39.5], [11.8, 43.3], [11.9, 51.3], [5.0, 48.2],
  [-1.5, 41.5], [-6.8, 39.3], [-11.0, 40.5], [-17.8, 36.9], [-25.9, 32.6], [-33.9, 25.6],
  [-34.4, 18.5], [-26.6, 15.1], [-17.2, 11.8], [-6.0, 12.3], [1.0, 9.4], [4.0, 9.2],
  [6.4, 3.4], [5.3, -4.0], [4.4, -7.5], [8.5, -13.2], [14.7, -17.5], [20.8, -17.0],
  [27.6, -13.2], [33.6, -7.6]
];

const MADAGASCAR_COORDS = [
  [-12.0, 49.3], [-15.5, 50.2], [-21.0, 48.3], [-25.2, 47.0], [-25.0, 44.1], [-18.5, 44.0], [-14.0, 47.9]
];

const toSvgPath = (coords) =>
  coords
    .map(([lat, lon], idx) => {
      const { x, y } = projectPoint(lat, lon);
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ') + ' Z';

const AFRICA_MAINLAND_PATH = toSvgPath(AFRICA_MAINLAND_COORDS);
const MADAGASCAR_PATH = toSvgPath(MADAGASCAR_COORDS);

const AfricanExcellenceMap = () => {
  const [stats, setStats] = useState(null);
  const [selectedCountry, setSelectedCountry] = useState('Nigeria');
  const [hoveredCountry, setHoveredCountry] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/analytics/continental-stats`);
        const data = await res.json();
        if (data.success) {
          setStats(data);
        }
      } catch (err) {
        console.error('Failed to fetch continental stats:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const [metricFilter, setMetricFilter] = useState('ALL'); // 'ALL' | 'PROFESSORS' | 'PHDS'

  const liveRegistry = stats?.liveRegistry || null;
  const liveCountryMap = useMemo(() => {
    const map = {};
    (stats?.liveCountries || []).forEach((c) => {
      if (c.country) map[c.country] = c;
    });
    return map;
  }, [stats]);

  const countries = AFRICAN_COUNTRIES;
  const baseCountry = PAN_AFRICAN_COUNTRY_DATA[selectedCountry] || {};
  const liveCountry = liveCountryMap[selectedCountry] || null;
  const activeCountry = {
    countryCode: baseCountry.countryCode || selectedCountry.slice(0, 2).toUpperCase(),
    professors: (liveCountry?.professorsCount ?? 0).toLocaleString(),
    phds: (liveCountry?.doctorsCount ?? 0).toLocaleString(),
    scholars: (liveCountry?.totalScholars ?? 0).toLocaleString(),
    universitiesCount: (liveCountry?.universitiesCount ?? 0).toLocaleString(),
    totalCitations: (liveCountry?.totalCitations ?? 0).toLocaleString(),
    flagship: liveCountry?.universities?.[0] || 'No registered institution yet'
  };

  const totalAllStr = loading ? '...' : (liveRegistry?.totalScholars ?? 0).toLocaleString();
  const totalProfStr = loading ? '...' : (liveRegistry?.totalProfessors ?? 0).toLocaleString();
  const totalDocStr = loading ? '...' : (liveRegistry?.totalDoctors ?? 0).toLocaleString();
  const totalCountriesStr = loading ? '...' : (liveRegistry?.totalCountries ?? 0).toLocaleString();

  return (
    <div className="hero-solid-bg bg-dot-pattern border border-slate-700/80 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 relative z-10">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Continental Academic Footprint
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-1.5">
            Live registered scholars and institutions mapped across all 54 African nations.
          </p>
        </div>

        {/* View Toggle: All Scholars vs Professors vs PhDs */}
        <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-700/80 shrink-0">
          <button
            type="button"
            onClick={() => setMetricFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              metricFilter === 'ALL'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Scholars ({totalAllStr})
          </button>
          <button
            type="button"
            onClick={() => setMetricFilter('PROFESSORS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              metricFilter === 'PROFESSORS'
                ? 'bg-blue-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Professors ({totalProfStr})
          </button>
          <button
            type="button"
            onClick={() => setMetricFilter('PHDS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              metricFilter === 'PHDS'
                ? 'bg-emerald-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Doctors / Ph.D. ({totalDocStr})
          </button>
        </div>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div className="bg-slate-800/70 border border-slate-700/60 rounded-2xl p-4 text-center">
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-400">{totalCountriesStr}</div>
          <div className="text-xs text-slate-400 font-medium mt-0.5">Active African Nations</div>
        </div>
        <div className={`bg-slate-800/70 border rounded-2xl p-4 text-center transition ${metricFilter === 'PROFESSORS' ? 'border-blue-400 bg-blue-950/40' : 'border-slate-700/60'}`}>
          <div className="text-2xl sm:text-3xl font-extrabold text-blue-400">{totalProfStr}</div>
          <div className="text-xs text-slate-300 font-semibold mt-0.5">Professors Registered</div>
        </div>
        <div className={`bg-slate-800/70 border rounded-2xl p-4 text-center transition ${metricFilter === 'PHDS' ? 'border-emerald-400 bg-emerald-950/40' : 'border-slate-700/60'}`}>
          <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400">{totalDocStr}</div>
          <div className="text-xs text-slate-300 font-semibold mt-0.5">Doctors (Ph.D.) Registered</div>
        </div>
        <div className="bg-slate-800/70 border border-slate-700/60 rounded-2xl p-4 text-center">
          <div className="text-2xl sm:text-3xl font-extrabold text-purple-400">{totalAllStr}</div>
          <div className="text-xs text-slate-400 font-medium mt-0.5">Total Registered Scholars</div>
        </div>
      </div>

      {/* Interactive Map & Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Interactive Vector Map of Africa (All 54 Nations) */}
        <div className="lg:col-span-7 bg-slate-950/60 border border-slate-800 rounded-2xl p-6 relative flex flex-col items-center justify-center min-h-[380px]">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="text-xs text-slate-400 uppercase tracking-widest font-mono">
              Interactive Continental Radar — All 54 Nations
            </div>
            <div className="text-xs font-semibold text-amber-400 min-h-[18px]">
              {hoveredCountry
                ? `${hoveredCountry} (${PAN_AFRICAN_COUNTRY_DATA[hoveredCountry]?.countryCode || ''}) · ${(liveCountryMap[hoveredCountry]?.totalScholars ?? 0).toLocaleString()} scholars`
                : `Selected: ${selectedCountry}`}
            </div>
          </div>

          {/* Africa Projected Vector Map */}
          <svg
            viewBox="0 0 560 560"
            className="w-full max-w-[440px] h-auto drop-shadow-2xl"
            role="img"
            aria-label="Interactive map of all 54 African countries"
          >
            {/* Subtle Radar Latitude / Longitude Grid */}
            <g stroke="#1e293b" strokeWidth="1" strokeDasharray="3 4" opacity="0.7">
              <line x1="24" y1="140" x2="536" y2="140" />
              <line x1="24" y1="280" x2="536" y2="280" />
              <line x1="24" y1="420" x2="536" y2="420" />
              <line x1="152" y1="24" x2="152" y2="536" />
              <line x1="280" y1="24" x2="280" y2="536" />
              <line x1="408" y1="24" x2="408" y2="536" />
            </g>

            {/* Continental Mainland Outline */}
            <path
              d={AFRICA_MAINLAND_PATH}
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Madagascar */}
            <path
              d={MADAGASCAR_PATH}
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />

            {/* All 54 African Country Nodes */}
            {countries.map((countryName) => {
              const coords = COUNTRY_COORDS[countryName];
              if (!coords) return null;
              const { x, y } = projectPoint(coords[0], coords[1]);
              const code = PAN_AFRICAN_COUNTRY_DATA[countryName]?.countryCode || countryName.slice(0, 2).toUpperCase();
              const hasScholars = (liveCountryMap[countryName]?.totalScholars ?? 0) > 0;
              const isSelected = selectedCountry === countryName;
              const isHovered = hoveredCountry === countryName;
              const radius = isSelected ? 11 : isHovered ? 8.5 : 5.5;
              const fill = isSelected ? '#f59e0b' : isHovered ? '#38bdf8' : hasScholars ? '#10b981' : '#3b82f6';

              return (
                <g
                  key={countryName}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${countryName}`}
                  onClick={() => setSelectedCountry(countryName)}
                  onMouseEnter={() => setHoveredCountry(countryName)}
                  onMouseLeave={() => setHoveredCountry(null)}
                  onFocus={() => setHoveredCountry(countryName)}
                  onBlur={() => setHoveredCountry(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedCountry(countryName);
                    }
                  }}
                  className="cursor-pointer focus:outline-hidden"
                >
                  {isSelected && (
                    <circle
                      cx={x}
                      cy={y}
                      r={16}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="1.5"
                      opacity="0.6"
                      className="animate-ping"
                    />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={radius}
                    fill={fill}
                    stroke={isSelected || isHovered ? '#ffffff' : '#0f172a'}
                    strokeWidth={isSelected ? 2 : 1.2}
                    className="transition-all duration-200"
                  />
                  {(isSelected || isHovered) && (
                    <text
                      x={x}
                      y={y + 3}
                      textAnchor="middle"
                      fontSize="7.5"
                      fill="#0f172a"
                      fontWeight="800"
                      pointerEvents="none"
                    >
                      {code}
                    </text>
                  )}
                  {isSelected && (
                    <text
                      x={x}
                      y={y - 15}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#fbbf24"
                      fontWeight="bold"
                      pointerEvents="none"
                    >
                      {countryName}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          <div className="mt-3 text-[11px] text-slate-500 text-center">
            Click any of the 54 country nodes or use the selector to inspect national metrics.
          </div>
        </div>

        {/* Selected Country Spotlight Card */}
        <div className="lg:col-span-5 bg-slate-900/90 border border-slate-700/80 rounded-2xl p-6 sm:p-7 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 font-extrabold flex items-center justify-center text-sm shadow-inner shrink-0">
                {activeCountry.countryCode || selectedCountry.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">{selectedCountry}</h3>
                <span className="text-xs text-amber-400 font-medium">Flagship National Academic Hub</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-slate-500 font-bold uppercase">Universities</div>
              <div className="text-xl font-extrabold text-amber-400">{activeCountry.universitiesCount}</div>
            </div>
          </div>

          {/* Professorial vs Doctoral Census Breakdown */}
          <div className="grid grid-cols-2 gap-3 my-4">
            <div className={`p-3.5 rounded-xl border transition ${metricFilter === 'PROFESSORS' ? 'bg-blue-950/70 border-blue-400 ring-2 ring-blue-500/30' : 'bg-slate-800/60 border-slate-700/60'}`}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-blue-300 uppercase font-black tracking-wider">Professors Mapped</span>
                <span className="w-2 h-2 rounded-full bg-blue-400"></span>
              </div>
              <div className="text-xl font-extrabold text-white mt-1">{activeCountry.professors || '—'}</div>
              <span className="text-[10px] text-slate-400">Full & Assoc. Professors</span>
            </div>

            <div className={`p-3.5 rounded-xl border transition ${metricFilter === 'PHDS' ? 'bg-emerald-950/70 border-emerald-400 ring-2 ring-emerald-500/30' : 'bg-slate-800/60 border-slate-700/60'}`}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-emerald-300 uppercase font-black tracking-wider">Doctoral (Ph.D.)</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              </div>
              <div className="text-xl font-extrabold text-white mt-1">{activeCountry.phds || '—'}</div>
              <span className="text-[10px] text-slate-400">Ph.D. Researchers & Fellows</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Total Country Scholars</div>
              <div className="text-base font-bold text-amber-300 mt-0.5">{activeCountry.scholars}</div>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Total Citations</div>
              <div className="text-base font-bold text-white mt-0.5">{activeCountry.totalCitations}</div>
            </div>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-3.5 mb-5">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Principal University Contributor</div>
            <div className="text-sm font-bold text-emerald-400 mt-1 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{activeCountry.flagship}</span>
            </div>
          </div>

          {/* Country Selector */}
          <div>
            <label htmlFor="african-country-selector" className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-2 block">
              Select Country Profile:
            </label>
            <select
              id="african-country-selector"
              aria-label="Select African country to inspect academic statistics"
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold focus:outline-hidden focus:border-amber-500 transition cursor-pointer"
            >
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c} ({PAN_AFRICAN_COUNTRY_DATA[c]?.countryCode || c.slice(0, 2).toUpperCase()})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AfricanExcellenceMap;
