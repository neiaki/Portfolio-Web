"use client";

// Boundary terakhir: menangkap error di root layout / level di atas
// [locale]/error.tsx. File ini WAJIB mendefinisikan <html> dan <body>
// sendiri (menggantikan root layout), jadi styling ditulis inline dan
// teks berbahasa Inggris netral (locale tidak diketahui saat root gagal).
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry?: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          padding: "1.5rem",
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#11111b",
          color: "#cdd6f4",
        }}
      >
        <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Something went wrong.</h1>
        <p style={{ fontSize: "0.875rem", opacity: 0.75, maxWidth: "28rem", margin: 0 }}>
          An unexpected error occurred. Please try again.{error?.digest ? ` (ref: ${error.digest})` : ""}
        </p>
        <button
          type="button"
          onClick={() => (unstable_retry ?? (() => window.location.reload()))()}
          style={{
            borderRadius: "0.5rem",
            border: "none",
            padding: "0.5rem 1rem",
            fontSize: "0.875rem",
            fontWeight: 500,
            cursor: "pointer",
            background: "#89b4fa",
            color: "#11111b",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
