"use client";

import { useState } from "react";
import confetti from "canvas-confetti";

interface AdminPanelProps {
  onIncrement: (amount: number) => Promise<void>;
  onSetCount?: (count: number) => Promise<void>;
  isLoading: boolean;
}

export default function AdminPanel({
  onIncrement,
  onSetCount,
  isLoading,
}: AdminPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [customAmount, setCustomAmount] = useState(1);
  const [setCountValue, setSetCountValue] = useState(0);
  const [error, setError] = useState("");

  // Restore a stored API key when the panel opens
  const handleOpen = () => {
    const storedKey = localStorage.getItem("solardet_api_key");
    if (storedKey) {
      setApiKey(storedKey);
      setIsAuthenticated(true);
    }
    setIsOpen(true);
  };

  const handleLogin = () => {
    if (apiKey.trim()) {
      localStorage.setItem("solardet_api_key", apiKey);
      setIsAuthenticated(true);
      setError("");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("solardet_api_key");
    setApiKey("");
    setIsAuthenticated(false);
  };

  const triggerConfetti = () => {
    // Fire confetti from both sides
    const defaults = {
      spread: 60,
      ticks: 100,
      gravity: 0.8,
      decay: 0.94,
      startVelocity: 30,
      colors: ["#FFD700", "#FFA500", "#22C55E", "#FFFFFF"],
    };

    confetti({
      ...defaults,
      particleCount: 40,
      origin: { x: 0.2, y: 0.6 },
      angle: 60,
    });

    confetti({
      ...defaults,
      particleCount: 40,
      origin: { x: 0.8, y: 0.6 },
      angle: 120,
    });
  };

  const handleIncrement = async (amount: number = 1) => {
    try {
      setError("");
      await onIncrement(amount);
      triggerConfetti();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to increment");
      // If unauthorized, clear stored key
      if (err instanceof Error && err.message.includes("Unauthorized")) {
        handleLogout();
      }
    }
  };

  const handleSetCount = async () => {
    if (!onSetCount) return;
    try {
      setError("");
      await onSetCount(setCountValue);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set count");
      if (err instanceof Error && err.message.includes("Unauthorized")) {
        handleLogout();
      }
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={handleOpen}
        className="w-full xl:w-auto xl:fixed xl:bottom-6 xl:right-12 glass rounded-xl xl:rounded-full p-4 hover:bg-white/10 transition-all duration-200 group mt-8 mb-20 xl:my-0 flex justify-center items-center gap-2"
        aria-label="Open admin panel"
        title="Admin Panel"
      >
        <span className="xl:hidden text-solar-gold font-medium">Open Admin Panel</span>
        <svg
          className="w-6 h-6 text-solar-gold group-hover:rotate-90 transition-transform duration-200"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      </button>
    );
  }

  return (
    <div className="w-full xl:w-80 xl:fixed xl:bottom-6 xl:right-12 glass rounded-2xl p-6 max-w-[calc(100vw-3rem)] animate-slide-up mt-8 mb-20 xl:my-0 overflow-hidden">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-white">Admin Panel</h3>
        <button
          onClick={() => setIsOpen(false)}
          className="text-white/50 hover:text-white transition-colors"
          aria-label="Close admin panel"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300 text-sm">
          {error}
        </div>
      )}

      {!isAuthenticated ? (
        /* Login form */
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-white/70 mb-2">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white placeholder-white/30 focus:outline-none focus:border-solar-gold/50"
              placeholder="Enter API key..."
            />
          </div>
          <button
            onClick={handleLogin}
            className="w-full bg-solar-gold/20 hover:bg-solar-gold/30 border border-solar-gold/50 rounded-lg px-4 py-2 text-solar-gold font-medium transition-colors"
          >
            Login
          </button>
        </div>
      ) : (
        /* Admin controls */
        <div className="space-y-4">
          {/* Quick increment */}
          <button
            onClick={() => handleIncrement(1)}
            disabled={isLoading}
            className="w-full bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#22C55E] rounded-lg px-4 py-3 text-[#22C55E] font-semibold text-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "Adding..." : "🎉 Close Deal! +1"}
          </button>

          {/* Custom increment */}
          <div className="flex gap-2 min-w-0">
            <input
              type="number"
              min="1"
              value={customAmount}
              onChange={(e) => setCustomAmount(Math.max(1, parseInt(e.target.value) || 1))}
              className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-solar-gold/50"
            />
            <button
              onClick={() => handleIncrement(customAmount)}
              disabled={isLoading}
              className="flex-shrink-0 max-w-[100px] bg-[#FFA500]/20 hover:bg-[#FFA500]/30 border border-[#FFA500] rounded-lg px-4 py-2 text-[#FFA500] font-medium transition-colors disabled:opacity-50 whitespace-nowrap overflow-hidden text-ellipsis"
            >
              +{customAmount}
            </button>
          </div>

          {/* Set count (Bonus) */}
          {onSetCount && (
            <div className="pt-4 border-t border-white/10">
              <label className="block text-sm text-white/50 mb-2">Set exact count</label>
              <div className="flex gap-2 min-w-0">
                <input
                  type="number"
                  min="0"
                  value={setCountValue}
                  onChange={(e) => setSetCountValue(Math.max(0, parseInt(e.target.value) || 0))}
                  className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-solar-gold/50"
                />
                <button
                  onClick={handleSetCount}
                  disabled={isLoading}
                  className="flex-shrink-0 bg-white/20 hover:bg-white/30 border border-white rounded-lg px-4 py-2 text-white font-medium transition-colors disabled:opacity-50"
                >
                  Set
                </button>
              </div>
            </div>
          )}

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="w-full text-white/50 hover:text-white text-sm transition-colors"
          >
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
