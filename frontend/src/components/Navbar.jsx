import React, { useState, useEffect } from 'react';
import { Moon, Sun, Activity, Clock, Menu } from 'lucide-react';

export default function Navbar({
  currentView: _currentView,
  setCurrentView,
  isDark,
  setIsDark,
  isLanding,
  setIsLanding,
  isMobileOpen,
  setIsMobileOpen,
  selectedModel = 'yolo11s'
}) {
  const [currentTime, setCurrentTime] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#141C19]/95 backdrop-blur-md border-b border-[#E2E8E5] dark:border-[#24302B] px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 transition-colors w-full">
      <div className="flex items-center justify-between gap-2 max-w-7xl mx-auto">
        
        {/* Left Side: Mobile Hamburger + Animated Brand Logo */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          
          {/* Mobile Hamburger Toggle */}
          {!isLanding && (
            <button
              onClick={() => setIsMobileOpen && setIsMobileOpen(!isMobileOpen)}
              className="md:hidden p-2 rounded-lg text-[#78827D] hover:text-[#202A27] hover:bg-[#F5F7F6] dark:hover:bg-[#19221F] transition-colors shrink-0"
              aria-label="Open Navigation Menu"
              title="Open Navigation Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          {/* Brand Logo with Clearly Visible Industrial AI Radar & Scanning Animation */}
          <div 
            onClick={() => {
              if (isLanding) setIsLanding(false);
              setCurrentView('dashboard');
            }}
            className="flex items-center gap-3 cursor-pointer group min-w-0"
          >
            <div className="relative flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 shrink-0">
              {/* Dual Expanding Radar Rings */}
              <span
                aria-hidden="true"
                className="minesafe-radar-ring pointer-events-none absolute -inset-0.5 rounded-xl border-2 border-[#173D35]/65 dark:border-[#2DD4BF]/75"
              />
              <span
                aria-hidden="true"
                className="minesafe-radar-ring-delay pointer-events-none absolute -inset-0.5 rounded-xl border border-[#2DD4BF]/70"
              />

              {/* Precision Camera Locking Reticle Brackets */}
              <span aria-hidden="true" className="minesafe-reticle pointer-events-none absolute -top-1 -left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-[#173D35] dark:border-[#2DD4BF] rounded-tl-[4px]" />
              <span aria-hidden="true" className="minesafe-reticle pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-[#173D35] dark:border-[#2DD4BF] rounded-tr-[4px]" />
              <span aria-hidden="true" className="minesafe-reticle pointer-events-none absolute -bottom-1 -left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-[#173D35] dark:border-[#2DD4BF] rounded-bl-[4px]" />
              <span aria-hidden="true" className="minesafe-reticle pointer-events-none absolute -bottom-1 -right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-[#173D35] dark:border-[#2DD4BF] rounded-br-[4px]" />

              {/* Core Safety Helmet Emblem + Bright AI Laser Sweep Beam */}
              <div className="relative w-full h-full rounded-xl bg-gradient-to-br from-[#173D35] to-[#0C241E] dark:from-[#122E27] dark:to-[#0A1915] border border-[#2DD4BF]/50 text-white shadow-sm flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform duration-200">
                {/* Visible Cyan-Emerald Laser Sweep */}
                <span
                  aria-hidden="true"
                  className="minesafe-scan-line pointer-events-none absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-transparent via-[#2DD4BF]/75 to-transparent z-20"
                >
                  <span className="block w-full h-[2px] mt-1 bg-[#2DD4BF] shadow-[0_0_8px_#2DD4BF]" />
                </span>

                {/* Custom Safety Helmet + Visor SVG */}
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-5 h-5 sm:w-6 sm:h-6 relative z-10 text-white"
                  aria-hidden="true"
                >
                  <path
                    d="M4 14a8 8 0 0 1 16 0"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 4v6M9.5 6.8V10M14.5 6.8V10"
                    stroke="#2DD4BF"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M2.5 14h19a1.2 1.2 0 0 1 0 2.4h-19a1.2 1.2 0 0 1 0-2.4Z"
                    fill="#2DD4BF"
                    fillOpacity="0.25"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  />
                </svg>
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-base sm:text-lg font-bold tracking-tight text-[#202A27] dark:text-[#F5F7F6] font-mono truncate">
                  Mine<span className="text-[#173D35] dark:text-[#2DD4BF]">Safe</span>
                </span>
                <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-[#173D35]/10 text-[#173D35] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF] border border-[#173D35]/25 dark:border-[#2DD4BF]/35 inline-flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-end gap-[2px] h-2.5" aria-hidden="true">
                    <span className="minesafe-wave-bar-1 w-[2.5px] h-full rounded-full bg-[#173D35] dark:bg-[#2DD4BF]" />
                    <span className="minesafe-wave-bar-2 w-[2.5px] h-full rounded-full bg-[#173D35] dark:bg-[#2DD4BF]" />
                    <span className="minesafe-wave-bar-3 w-[2.5px] h-full rounded-full bg-[#173D35] dark:bg-[#2DD4BF]" />
                  </span>
                  <span className="hidden sm:inline">VISION AI</span>
                </span>
              </div>
              <p className="text-[11px] text-[#78827D] hidden md:block truncate">PPE Compliance &amp; Hazard Prevention System</p>
            </div>
          </div>

        </div>

        {/* Center / Right Status & Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          
          {/* Landing / Dashboard Switcher */}
          <button
            onClick={() => setIsLanding(!isLanding)}
            className="px-2 sm:px-2.5 py-1.5 rounded-lg border border-[#E2E8E5] dark:border-[#24302B] bg-[#F5F7F6] dark:bg-[#19221F] text-[#202A27] dark:text-[#F5F7F6] text-[11px] sm:text-xs font-semibold hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] transition-colors"
          >
            {isLanding ? 'App' : 'Overview'}
          </button>

          {/* Active Shift Clock */}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F5F7F6] dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] text-xs font-mono text-[#202A27] dark:text-[#F5F7F6]">
            <Clock className="w-3.5 h-3.5 text-[#78827D]" />
            <span>{currentTime || '14:30:00'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#173D35]/10 dark:bg-[#2DD4BF]/10 text-[#173D35] dark:text-[#2DD4BF] font-sans font-semibold">
              SHIFT 1
            </span>
          </div>

          {/* Active Model Status Pill */}
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F5F7F6] dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] text-xs">
            <span className="w-2 h-2 rounded-full bg-[#173D35] dark:bg-[#2DD4BF] animate-pulse"></span>
            <span className="text-[#78827D]">Model:</span>
            <span className="font-mono font-semibold text-[#173D35] dark:text-[#2DD4BF]">
              {selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s'}
            </span>
          </div>

          {/* Theme Toggle */}
          <button
            onClick={() => setIsDark(!isDark)}
            className="p-2 rounded-lg bg-[#F5F7F6] dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6] hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] transition-colors"
            aria-label="Toggle Light / Dark Mode"
            title="Toggle Light / Dark Mode"
          >
            {isDark ? <Sun className="w-4 h-4 text-[#FBBF24]" /> : <Moon className="w-4 h-4 text-[#173D35]" />}
          </button>

          {/* Quick Action */}
          <button
            onClick={() => {
              if (isLanding) setIsLanding(false);
              setCurrentView('image-detect');
            }}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] transition-all shadow-sm active:scale-95"
          >
            <Activity className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Scan</span>
          </button>
        </div>

      </div>
    </header>
  );
}
