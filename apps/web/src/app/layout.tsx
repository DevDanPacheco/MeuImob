import type { Metadata } from "next";
import { AuthProvider } from "../contexts/AuthContext";
import "../styles/globals.scss";

export const metadata: Metadata = {
  title: "MeuImob",
  description: "A rede social do mercado imobiliário",
  manifest: "/manifest.json",
  themeColor: "#1A8FFF",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "MeuImob" },
  viewport: { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body>
        <AuthProvider>
          <div className="app-shell">
            {children}
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
