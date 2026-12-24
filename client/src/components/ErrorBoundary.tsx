import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props { children: ReactNode }
interface State { hasError: boolean }

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // A cached HTML shell can outlive its hashed Vite chunks after a deployment.
    // Recover once with a fresh document URL instead of leaving travellers on
    // the fatal screen. The query flag prevents an infinite reload loop.
    const chunkLoadFailure =
      /ChunkLoadError|Loading chunk .* failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
        error.message,
      );
    if (chunkLoadFailure && typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        if (!url.searchParams.has("__tf_chunk_recovery")) {
          url.searchParams.set("__tf_chunk_recovery", "1");
          window.location.replace(url.toString());
          return;
        }
      } catch {
        // Continue to the visible fallback if navigation cannot be prepared.
      }
    }

    // Keep diagnostics in developer tooling. Never render stack traces to travellers.
    console.error("[TripsForge] A page failed to render.", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#f7f2e7] px-5 py-12 text-[#123a35]">
          <section role="alert" aria-live="assertive" className="w-full max-w-xl rounded-[2rem] border border-[#e5dfd2] bg-[#fffdf8] p-7 shadow-[0_24px_80px_rgba(18,58,53,.09)] sm:p-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#fff0e5] text-[#b65b2d]">
              <AlertTriangle size={27} aria-hidden="true" />
            </div>
            <p className="mt-6 text-center text-xs font-bold uppercase tracking-[.18em] text-[#b65b2d]">TripsForge</p>
            <h1 className="mt-3 text-center font-display text-3xl leading-tight sm:text-4xl">This page didn't load properly.</h1>
            <p className="mx-auto mt-3 max-w-md text-center text-sm leading-6 text-[#657b73]">
              This screen couldn't finish loading. You can retry or return to TripsForge. Any changes that were not saved may need to be entered again.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#123a35] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1d514a]"
              >
                <RotateCcw size={16} aria-hidden="true" />
                Try again
              </button>
              <a
                href="/"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#123a35]/15 px-6 py-3 text-sm font-bold text-[#123a35] transition hover:bg-[#f1eee5]"
              >
                <Home size={16} aria-hidden="true" />
                Back to TripsForge
              </a>
            </div>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
