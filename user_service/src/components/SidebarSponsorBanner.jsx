import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { mapSponsorsAndAdsToSlides, trackAdImpressionOnce, trackAdClick } from '../utils/adTracking';

export default function SidebarSponsorBanner({ placement = 'SIDEBAR' }) {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const fetchSidebarItems = async () => {
      try {
        const [sponsorRes, adRes] = await Promise.allSettled([
          api.get(`/sponsors?placement=${placement}`),
          api.get(`/advertisements/active?placement=${placement}`)
        ]);

        if (!isMounted) return;

        let sponsorList =
          sponsorRes.status === 'fulfilled' && sponsorRes.value.data?.success
            ? sponsorRes.value.data.sponsors || []
            : [];
        if (sponsorList.length === 0) {
          const allRes = await api.get('/sponsors').catch(() => null);
          if (allRes?.data?.success && isMounted) {
            sponsorList = allRes.data.sponsors || [];
          }
        }

        const adList =
          adRes.status === 'fulfilled' && adRes.value.data?.success
            ? adRes.value.data.advertisements || []
            : [];

        setSlides(
          mapSponsorsAndAdsToSlides(
            sponsorList,
            adList,
            'Supporting African researchers and academic institutions.'
          )
        );
      } catch (err) {
        console.error('Failed to load sidebar placement items:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchSidebarItems();
    return () => {
      isMounted = false;
    };
  }, [placement]);

  // Auto-rotate if multiple sidebar banners exist
  useEffect(() => {
    if (slides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [slides.length]);

  const currentSlide = slides[currentIndex];
  useEffect(() => {
    if (currentSlide?.isAd && currentSlide.adId) {
      trackAdImpressionOnce(currentSlide.adId);
    }
  }, [currentSlide?.key, currentSlide?.isAd, currentSlide?.adId]);

  if (loading || slides.length === 0 || !currentSlide) {
    return null;
  }

  return (
    <div className="hero-solid-bg bg-dot-pattern text-white rounded-3xl p-5 border border-slate-800 shadow-xl overflow-hidden relative space-y-4">
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
        <span>{currentSlide.isAd ? 'Sponsored' : 'Featured Partner'}</span>
        {slides.length > 1 && (
          <span className="text-slate-300">
            {currentIndex + 1} / {slides.length}
          </span>
        )}
      </div>

      {/* Banner Image */}
      <div className="relative rounded-2xl overflow-hidden aspect-video border border-slate-800/80 shadow-md">
        <img
          src={currentSlide.imageUrl}
          alt={currentSlide.title}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-slate-950/60" />
      </div>

      {/* Content */}
      <div className="space-y-1">
        <h4 className="font-bold text-base text-white tracking-tight leading-snug">
          {currentSlide.title}
        </h4>
        <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
          {currentSlide.subtitle}
        </p>
      </div>

      {/* Action CTA */}
      {currentSlide.redirectUrl && (
        <a
          href={currentSlide.redirectUrl}
          target="_blank"
          rel="noreferrer"
          onClick={() => currentSlide.isAd && trackAdClick(currentSlide.adId)}
          className="w-full flex items-center justify-center px-4 py-2.5 rounded-xl btn-coral text-white font-bold text-xs shadow-md shadow-coral-500/20 transition-all hover:scale-102"
        >
          <span>{currentSlide.isAd ? 'Learn More' : 'Explore Opportunity'}</span>
        </a>
      )}

      {/* Slide dots if multiple */}
      {slides.length > 1 && (
        <div className="flex justify-center space-x-1 pt-1">
          {slides.map((s, idx) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-label={`View sidebar item ${idx + 1}`}
              aria-pressed={idx === currentIndex}
              className="w-6 h-6 inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span
                className={`h-1.5 rounded-full transition-all ${
                  idx === currentIndex ? 'w-5 bg-coral-400' : 'w-2 bg-slate-600'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
