import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Colmena · CRM de creadoras",
  description: "CRM de creadoras UGC, plan del mes, guiones y afiliados.",
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#17191d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
