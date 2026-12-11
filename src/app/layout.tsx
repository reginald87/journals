import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { mediaHref } from "@/lib/media";
import { getPublisher } from "@/lib/queries";
import "./globals.css";

export const dynamic = "force-dynamic";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-source-serif",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const publisher = await getPublisher();
  const favicon = mediaHref(
    (publisher as { faviconUrl?: string | null } | null)?.faviconUrl,
  );

  return {
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? process.env.APP_URL ?? "http://localhost:3000",
    ),
    icons: favicon
      ? {
          icon: [{ url: favicon }],
          shortcut: favicon,
          apple: favicon,
        }
      : {
          icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
          shortcut: "/icon.svg",
          apple: "/icon.svg",
        },
    title: {
      default: "Integris Scholarly Publications Limited",
      template: "%s ? Integris Scholarly Publications Limited",
    },
    description:
      "A network of scholarly journals published by Integris Scholarly Publications Limited.",
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: "Integris Scholarly Publications Limited",
      description:
        "A network of scholarly journals published by Integris Scholarly Publications Limited.",
      url: "/",
      siteName: "Integris Scholarly Publications Limited",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: "Integris Scholarly Publications Limited",
      description:
        "A network of scholarly journals published by Integris Scholarly Publications Limited.",
    },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
