import Link from "next/link";

export default function NotFound() {
    return (
        <main className="min-h-screen flex flex-col items-center justify-center p-4">
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-solar-gold/5 rounded-full blur-3xl" />
                <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-solar-green/5 rounded-full blur-3xl" />
            </div>

            <div className="glass p-12 rounded-2xl max-w-lg w-full text-center relative z-10">
                <h1 className="text-8xl font-bold gradient-text mb-2">404</h1>
                <h2 className="text-2xl font-semibold text-white/90 mb-4">
                    Page Not Found
                </h2>
                <p className="text-white/60 mb-8">
                    The page you are looking for doesn&apos;t exist or has been moved.
                </p>

                <Link
                    href="/"
                    className="inline-block px-8 py-3 rounded-xl bg-solar-gold text-solar-darker font-bold hover:bg-white hover:scale-105 transition-all duration-200"
                >
                    Return Home
                </Link>
            </div>
        </main>
    );
}
