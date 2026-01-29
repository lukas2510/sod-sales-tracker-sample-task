"use client";

import { useEffect } from "react";
import { logger } from "@/lib/logger";

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        // Log the error to an error reporting service
        logger.error("Unhandled error", error);
    }, [error]);

    return (
        <main className="min-h-screen flex flex-col items-center justify-center p-4">
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-red-500/10 rounded-full blur-3xl" />
            </div>

            <div className="glass p-8 rounded-2xl max-w-md w-full text-center relative z-10 border-red-500/20">
                <h2 className="text-3xl font-bold mb-4 bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent">
                    Something went wrong!
                </h2>
                <p className="text-white/60 mb-8">
                    We encountered an unexpected error. Please try again.
                </p>

                <div className="flex justify-center gap-4">
                    <button
                        onClick={() => reset()}
                        className="px-6 py-2 rounded-lg bg-solar-gold text-solar-darker font-bold hover:bg-white transition-colors duration-200"
                    >
                        Try again
                    </button>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-6 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors duration-200"
                    >
                        Reload Page
                    </button>
                </div>

                {process.env.NODE_ENV !== 'production' && (
                    <div className="mt-8 p-4 bg-black/30 rounded text-left overflow-auto max-h-40 text-xs text-red-300/80 font-mono">
                        {error.message}
                    </div>
                )}
            </div>
        </main>
    );
}
