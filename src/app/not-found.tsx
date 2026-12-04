import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 30,
        background: "#eef0e8",
        color: "#151712",
        fontFamily: "Georgia, serif",
      }}
    >
      <div style={{ maxWidth: 560 }}>
        <p
          style={{
            font: "8px monospace",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          ERROR 404
        </p>
        <h1
          style={{
            font: "400 clamp(38px, 7vw, 72px)/1 Georgia, serif",
            letterSpacing: "-0.05em",
            margin: "18px 0",
          }}
        >
          This page is not available.
        </h1>
        <p style={{ fontSize: 14, lineHeight: 1.8, color: "#58655b" }}>
          The journal or page you requested may have moved, or its address may
          be incorrect.
        </p>
        <Link
          href="/"
          style={{
            display: "inline-block",
            marginTop: 18,
            background: "#19251f",
            color: "white",
            padding: "14px 22px",
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          Return to the journal directory ↗
        </Link>
      </div>
    </main>
  );
}
