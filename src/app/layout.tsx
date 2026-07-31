import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

const title = "FlowFinance — Smart personal finance";
const description =
  "Track income, control spending, plan budgets and reach savings goals in one privacy-first, multi-currency dashboard.";

export const metadata: Metadata = {
  metadataBase: new URL("https://flowfinance.vercel.app"),
  title: {
    default: title,
    template: "%s · FlowFinance",
  },
  description,
  keywords: [
    "personal finance",
    "budget",
    "income tracking",
    "expense tracker",
    "savings goals",
    "finance dashboard",
  ],
  authors: [{ name: "FlowFinance" }],
  openGraph: {
    type: "website",
    url: "https://flowfinance.vercel.app",
    title,
    description,
    siteName: "FlowFinance",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
