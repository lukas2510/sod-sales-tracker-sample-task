"use client";

import { useEffect, useState, useCallback } from "react";
import SalesCounter from "@/components/SalesCounter";
import AdminPanel from "@/components/AdminPanel";
import TimestampList from "@/components/TimestampList";
import { logger } from "@/lib/logger";

const PAGE_SIZE = 50;

interface SalesData {
  count: number;
  timestamps: string[];
  hasMore: boolean;
}

const LOAD_ERROR = "Unable to load sales data. Please try again later.";

async function loadSalesData(page: number): Promise<SalesData> {
  const response = await fetch(`/api/sales?page=${page}&limit=${PAGE_SIZE}`);
  if (!response.ok) {
    throw new Error("Failed to fetch sales data");
  }
  const data = await response.json();
  return { count: data.count, timestamps: data.timestamps, hasMore: data.hasMore };
}

export default function Home() {
  const [salesData, setSalesData] = useState<SalesData>({ count: 0, timestamps: [], hasMore: false });
  const [isLoading, setIsLoading] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.ceil(salesData.count / PAGE_SIZE) || 1;

  // Fetch sales data for a specific page; silent polls show no error
  const fetchSalesData = useCallback(async (page: number, showLoading = false) => {
    try {
      setSalesData(await loadSalesData(page));
      setError(null);
    } catch (err) {
      logger.error("Error fetching sales:", err);
      if (showLoading) {
        setError(LOAD_ERROR);
      }
    }
  }, []);

  // The effect below fetches the new page
  const handlePageChange = useCallback((page: number) => {
    setIsPageLoading(true);
    setCurrentPage(page);
  }, []);

  // Fetch on the first render and whenever the page changes; ignore the answer if the page changed meanwhile
  useEffect(() => {
    let ignore = false;
    loadSalesData(currentPage)
      .then((data) => {
        if (ignore) return;
        setSalesData(data);
        setError(null);
      })
      .catch((err) => {
        logger.error("Error fetching sales:", err);
        if (!ignore) setError(LOAD_ERROR);
      })
      .finally(() => {
        if (!ignore) setIsPageLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [currentPage]);

  // Poll for updates from other clients
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isLoading) {
        fetchSalesData(currentPage, false); // silent poll
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [currentPage, fetchSalesData, isLoading]);

  // Increment sales count
  const handleIncrement = async (amount: number = 1) => {
    const apiKey = localStorage.getItem("solardet_api_key");
    if (!apiKey) {
      throw new Error("Please enter your API key first");
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/sales", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({ increment: amount }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to increment sales");
      }

      const result = await response.json();

      // Optimistic update - immediately reflect the change
      setIsAnimating(true);
      setTimeout(() => setIsAnimating(false), 500);

      setSalesData((prev) => {
        const newTimestamps = result.newTimestamps || [result.timestamp];
        if (currentPage === 1) {
          return {
            count: result.count,
            timestamps: [...newTimestamps, ...prev.timestamps].slice(0, PAGE_SIZE),
            hasMore: prev.hasMore || prev.timestamps.length >= PAGE_SIZE,
          };
        }
        return { ...prev, count: result.count };
      });

      // If on another page, go to page 1 to see the new deal
      if (currentPage !== 1) {
        setCurrentPage(1);
        fetchSalesData(1, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to increment sales");
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // Set sales count to specific value
  const handleSetCount = async (count: number) => {
    const apiKey = localStorage.getItem("solardet_api_key");
    if (!apiKey) {
      throw new Error("Please enter your API key first");
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/sales", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({ setCount: count }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to set sales count");
      }

      const result = await response.json();

      // Optimistic update - immediately reflect the change
      setSalesData({
        count: result.count,
        timestamps: result.timestamps || [],
        hasMore: result.hasMore || false,
      });

      if (currentPage !== 1) {
        setCurrentPage(1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set sales count");
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 md:p-8">
      {/* Background decoration */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-solar-gold/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-solar-green/5 rounded-full blur-3xl" />
      </div>

      {/* Header */}
      <header className="text-center mb-12 relative z-10">
        <h1 className="text-4xl md:text-5xl font-bold gradient-text mb-2">
          Solardet
        </h1>
        <p className="text-white/60 text-lg">Sales Tracker</p>
      </header>

      {/* Error state */}
      {error && (
        <div className="mb-8 p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300 text-center max-w-md">
          {error}
          <button
            onClick={() => fetchSalesData(currentPage, true)}
            className="ml-4 underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main counter */}
      <div className="relative z-10 mb-16">
        <SalesCounter count={salesData.count} isAnimating={isAnimating} />
      </div>

      {/* Timestamp list (Bonus-bonus feature) */}
      <div className="relative z-10 w-full max-w-lg mb-24">
        <TimestampList
          timestamps={salesData.timestamps}
          totalCount={salesData.count}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          isLoading={isPageLoading}
        />
      </div>

      {/* Admin panel */}
      <AdminPanel
        onIncrement={handleIncrement}
        onSetCount={handleSetCount}
        isLoading={isLoading}
      />

      {/* Footer */}
      <footer className="mt-auto w-full p-4 text-center text-white/30 text-sm">
        <p>© {new Date().getFullYear()} Solardet - Powering the future with solar energy</p>
      </footer>
    </main>
  );
}
