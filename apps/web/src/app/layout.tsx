import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AuthProvider } from "@/components/auth-provider";
import { Toaster } from "react-hot-toast";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://app.tcgfunded.com"),
  title: {
    default: "TCG Funded — Prop Trading Firm | Get Funded & Keep 90% Profits",
    template: "%s | TCG Funded",
  },
  description:
    "TCG Funded is a proprietary trading firm. Pass our challenge, trade with up to $500,000 capital, and keep up to 90% of your profits. India-friendly — UPI & INR pricing available.",
  keywords: [
    "prop trading firm",
    "funded trader",
    "forex challenge",
    "prop firm india",
    "funded account",
    "trading challenge",
    "FTMO alternative",
    "MyFundedFX",
    "get funded trading",
    "profit split",
    "trading firm india",
    "TCG Funded",
  ],
  authors: [{ name: "TCG Funded" }],
  creator: "TCG Funded",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://app.tcgfunded.com",
    siteName: "TCG Funded",
    title: "TCG Funded — Get Funded & Keep 90% of Your Profits",
    description:
      "Prove your trading skills, get up to $500K in capital, and keep up to 90% of profits. India-friendly prop firm with UPI payments.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "TCG Funded — Prop Trading Firm",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "TCG Funded — Get Funded & Keep 90% Profits",
    description: "Prove your trading skill. Trade $500K. Keep 90%.",
    images: ["/og-image.png"],
    creator: "@tcgfunded",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
    },
  },
  verification: {
    google: "your-google-verification-code",
  },
  manifest: "/manifest.json",
  themeColor: "#6C5CE7",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TCG Funded",
  },
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans`}>
        <Providers>
          <AuthProvider>
            {children}
            <Toaster
              position="bottom-right"
              toastOptions={{
                style: {
                  background: "#1e293b",
                  color: "#fff",
                  border: "1px solid #334155",
                },
              }}
            />
          </AuthProvider>
        </Providers>
      </body>
    </html>
  );
}
