"use client";

import { useEffect, useState, useRef } from "react";

interface SalesCounterProps {
  count: number;
  isAnimating?: boolean;
}

export default function SalesCounter({
  count,
  isAnimating = false,
}: SalesCounterProps) {
  const [displayCount, setDisplayCount] = useState(count);
  const [isPop, setIsPop] = useState(false);
  const prevCountRef = useRef(count);

  useEffect(() => {
    // Animate counting up when count increases
    if (count > prevCountRef.current) {
      const startValue = prevCountRef.current; // Capture before updating
      const targetCount = count; // Capture target for closure
      const diff = targetCount - startValue;
      const duration = Math.min(500, diff * 100); // Cap animation at 500ms
      const steps = Math.min(diff, 20); // Max 20 steps
      const stepValue = diff / steps;
      const stepDuration = duration / steps;

      let currentStep = 0;
      const interval = setInterval(() => {
        currentStep++;
        if (currentStep >= steps) {
          setDisplayCount(targetCount);
          prevCountRef.current = targetCount; // Update ref only when animation completes
          setIsPop(true);
          setTimeout(() => setIsPop(false), 300);
          clearInterval(interval);
        } else {
          setDisplayCount(
            Math.floor(startValue + stepValue * currentStep)
          );
        }
      }, stepDuration);

      return () => {
        clearInterval(interval);
        // If animation was interrupted, jump to the final value
        setDisplayCount(targetCount);
        prevCountRef.current = targetCount;
      };
    } else {
      setDisplayCount(count);
      prevCountRef.current = count;
    }
  }, [count]);

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Sun icon decoration */}
      <div className="text-6xl md:text-7xl animate-pulse">☀️</div>

      {/* Main counter display */}
      <div
        className={`relative ${isPop || isAnimating ? "number-pop" : ""}`}
        aria-live="polite"
      >
        {/* Glow background */}
        <div className="absolute inset-0 bg-gradient-to-r from-solar-gold/20 via-solar-amber/20 to-solar-green/20 blur-3xl rounded-full" />

        {/* Counter number */}
        <div className="relative glass rounded-3xl px-12 py-8 md:px-20 md:py-12 glow-gold">
          <span className="text-7xl md:text-9xl font-bold gradient-text tabular-nums">
            {displayCount.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Label */}
      <div className="text-center">
        <h2 className="text-2xl md:text-3xl font-semibold text-white/90">
          Closed Deals
        </h2>
        <p className="text-sm md:text-base text-white/50 mt-2">
          Celebrating every success at Solardet
        </p>
      </div>

      {/* Decorative elements */}
      <div className="flex gap-4 mt-4">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="w-2 h-2 rounded-full bg-solar-gold/50"
            style={{
              animation: `pulse 1.5s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
