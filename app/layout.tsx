import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Global Comm ERP",
  description: "Global Communication Corporate — internal ERP",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
