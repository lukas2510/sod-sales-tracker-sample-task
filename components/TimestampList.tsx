"use client";

interface TimestampListProps {
  timestamps: string[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isLoading: boolean;
}

const PAGE_SIZE = 50;

function formatTimestamp(isoString: string, index: number, total: number, page: number): string {
  const date = new Date(isoString);
  // Calculate deal number: Total - (Previous Pages Items) - Current Index
  const dealNumber = total - (page - 1) * PAGE_SIZE - index;

  return `Deal #${dealNumber} - ${date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })} at ${date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })}`;
}

export default function TimestampList({
  timestamps,
  totalCount,
  currentPage,
  totalPages,
  onPageChange,
  isLoading,
}: TimestampListProps) {
  if (timestamps.length === 0 && !isLoading) {
    return (
      <div className="text-center text-white/40 py-8">
        No deals closed yet. Be the first!
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <h3 className="text-lg font-semibold text-white/80 mb-4 text-center">
        Sales History
      </h3>

      <div className="glass rounded-xl p-4 relative min-h-[100px]">
        {isLoading && (
          <div className="absolute inset-0 bg-black/20 backdrop-blur-[1px] rounded-xl z-20 flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-solar-gold"></div>
          </div>
        )}

        <ol className="space-y-2 max-h-96 overflow-y-auto custom-scrollbar">
          {timestamps.map((timestamp, index) => (
            <li
              key={`${timestamp}-${index}`}
              className="text-sm text-white/70 py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
            >
              {formatTimestamp(timestamp, index, totalCount, currentPage)}
            </li>
          ))}
        </ol>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/10">
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1 || isLoading}
              className="px-3 py-1 text-sm rounded bg-white/5 hover:bg-white/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Previous
            </button>

            <span className="text-xs text-white/50">
              Page {currentPage} of {totalPages}
            </span>

            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage === totalPages || isLoading}
              className="px-3 py-1 text-sm rounded bg-white/5 hover:bg-white/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        )}
      </div>

      <p className="text-center text-white/40 text-xs mt-3">
        Showing {timestamps.length} of {totalCount} deal{totalCount !== 1 ? "s" : ""}
      </p>
    </div>
  );
}
