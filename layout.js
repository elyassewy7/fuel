import "./globals.css";

export const metadata = {
  title: "Fuel",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Fuel", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/180" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0a0a0b",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
