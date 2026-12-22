"use client";

// Catches errors thrown in the root layout itself. Must render its own <html>/<body>.
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", textAlign: "center", background: "#f8fafc", color: "#081a33" }}>
        <div style={{ maxWidth: "420px", margin: "0 auto", background: "#ffffff", borderRadius: "1.25rem", padding: "2rem", border: "1px solid #e2e8f0" }}>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: 0 }}>
            Service Temporarily Unavailable
          </h1>
          <p style={{ marginTop: "0.75rem", color: "#475569", fontSize: "0.9rem", lineHeight: 1.5 }}>
            We couldn&apos;t load this view right now. Please refresh or try again in a moment.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              background: "#1e3a8a",
              color: "white",
              border: 0,
              borderRadius: 10,
              padding: "0.625rem 1.25rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
