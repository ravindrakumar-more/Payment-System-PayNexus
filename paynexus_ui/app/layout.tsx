import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'PayNexus — Payments Platform',
  description:
    'Request cards & UPI, get approved by admin, and pay any merchant through the PayNexus Payment API.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/* System font stack (Inter first when installed): keeps builds hermetic — no font download at build time. */}
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
