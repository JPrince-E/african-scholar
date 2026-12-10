import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../services/api';
import { mapSponsorsAndAdsToSlides, trackAdImpressionOnce, trackAdClick } from '../utils/adTracking';

export default function BannerCarousel({ placement, className = '' }) {
  const [slides, setSlides] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const timerRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    const fetchPlacementItems = async () => {
      try {
        const sponsorUrl = placement ? `/sponsors?placement=${placement}` : '/sponsors';
        const adUrl = placement ? `/advertisements/active?placement=${placement}` : '/advertisements/active';
        const [sponsorRes, adRes] = await Promise.allSettled([api.get(sponsorUrl), api.get(adUrl)]);

        if (!isMounted) return;
        const sponsorList =
          sponsorRes.status === 'fulfilled' && sponsorRes.value.data?.success
            ? sponsorRes.value.data.sponsors || []
            : [];
        const adList =
          adRes.status === 'fulfilled' && adRes.value.data?.success
            ? adRes.value.data.advertisements || []
            : [];

        setSlides(mapSponsorsAndAdsToSlides(sponsorList, adList));
      } catch (err) {
        console.error('Failed to load banner placement items:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchPlacementItems();
    return () => {
      isMounted = false;
    };
  }, [placement]);

  // Auto-advance timer (5.5s)
  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;

    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 5500);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [slides.length, isPaused, currentIndex]);

  const currentSlide = slides[currentIndex];
  useEffect(() => {
    if (currentSlide?.isAd && currentSlide.adId) {
      trackAdImpressionOnce(currentSlide.adId);
    }
  }, [currentSlide?.key, currentSlide?.isAd, currentSlide?.adId]);

  const handlePrev = (e) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = (e) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  if (loading || slides.length === 0 || !currentSlide) {
    return null;
  }

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-slate-700/50 bg-slate-950 text-white shadow-2xl transition-all duration-300 ${className}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Background Banner Image with Masking */}
      <div className="absolute inset-0 z-0">
        <img
          key={currentSlide.key}
          src={currentSlide.imageUrl}
          alt={currentSlide.title}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-center opacity-30 mix-blend-screen scale-105 transition-all duration-700 ease-out"
        />
        <div className="absolute inset-0 bg-slate-950/80 bg-dot-pattern" />
      </div>

      {/* Slide Content */}
      <div className="relative z-10 p-6 sm:p-8 md:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 min-h-[200px]">
        <div className="max-w-2xl space-y-2.5">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold uppercase tracking-wider text-amber-300">
              {currentSlide.eyebrow}
            </span>
            <span className="text-slate-300">
              {currentIndex + 1} / {slides.length}
            </span>
          </div>

          <div>
            <h3 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight leading-tight drop-shadow-md">
              {currentSlide.title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 line-clamp-2 max-w-xl">
              {currentSlide.subtitle}
            </p>
          </div>
        </div>

        {/* Action Button & Carousel Controls */}
        <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-3 w-full md:w-auto">
          {currentSlide.redirectUrl && (
            <a
              href={currentSlide.redirectUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => currentSlide.isAd && trackAdClick(currentSlide.adId)}
              className="inline-flex items-center justify-center px-6 py-3 rounded-2xl btn-coral text-white font-bold text-xs sm:text-sm shadow-lg shadow-coral-500/20 transition-all hover:scale-102"
            >
              <span>{currentSlide.isAd ? 'Visit Campaign' : 'Explore Partner Initiative'}</span>
            </a>
          )}

          {slides.length > 1 && (
            <div className="flex items-center space-x-2 pt-1">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous Banner"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/25 border border-white/20 backdrop-blur-md flex items-center justify-center text-white transition hover:scale-105"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next Banner"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/25 border border-white/20 backdrop-blur-md flex items-center justify-center text-white transition hover:scale-105"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Progress Dots */}
      {slides.length > 1 && (
        <div className="relative z-10 px-6 sm:px-8 pb-4 pt-0 flex items-center space-x-1">
          {slides.map((s, idx) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-label={`Jump to banner ${idx + 1}`}
              aria-pressed={idx === currentIndex}
              className="w-6 h-6 inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === currentIndex
                    ? 'w-5 bg-coral-400'
                    : 'w-2 bg-white/40 hover:bg-white/65'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
