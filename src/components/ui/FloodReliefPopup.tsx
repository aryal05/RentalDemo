'use client';

import { useEffect, useState } from 'react';

export default function FloodReliefPopup() {
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#071516]/70 p-4 backdrop-blur-[3px] sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="flood-relief-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <div className="relative w-full max-w-[430px] overflow-hidden rounded-[24px] border border-white/30 bg-white shadow-[0_28px_80px_rgba(0,0,0,0.38)]">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#102f31]/90 text-white shadow-lg transition hover:scale-105 hover:bg-[#102f31] focus:outline-none focus:ring-4 focus:ring-white/70"
              aria-label="Close flood relief popup"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </button>

            <div className="bg-[#f47d20] px-5 py-3 pr-16 text-white">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">Support Nepal</p>
              <h2 id="flood-relief-title" className="mt-0.5 text-[18px] font-bold leading-tight sm:text-[20px]">
                Flood Relief Appeal
              </h2>
              <p className="mt-1 text-[12px] leading-relaxed text-white/90">
                Donate directly to the Prime Minister&apos;s Disaster Relief Fund.
              </p>
            </div>

            <div className="flex max-h-[calc(100vh-190px)] justify-center overflow-y-auto bg-[#fffaf6] p-2.5 sm:p-3">
              <img
                src="/assets/images/fundqr.jpeg"
                alt="QR code for Nepal Prime Minister's Disaster Relief Fund"
                width="557"
                height="830"
                className="h-auto max-h-[calc(100vh-216px)] w-auto max-w-full object-contain"
              />
            </div>

            <p className="bg-white px-5 py-2.5 text-center text-[11px] font-medium text-[#526164]">
              Scan the official NepalPay QR code using your banking app.
            </p>
          </div>
        </div>
      )}

      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed right-0 top-1/2 z-[999] flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-2xl bg-[#f47d20] px-2.5 py-4 text-white shadow-[0_12px_30px_rgba(70,35,8,0.32)] transition hover:pr-4 hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-[#f47d20]/30 sm:px-3"
          aria-label="Open Nepal flood relief donation popup"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 21s-7-4.35-7-11a4 4 0 017-2.65A4 4 0 0119 10c0 6.65-7 11-7 11z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold uppercase tracking-[0.14em]">
            Flood Relief
          </span>
        </button>
      )}
    </>
  );
}
