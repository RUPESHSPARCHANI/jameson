import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'WarrantIQ AI — Autonomous Warranty & Service Ingestion Engine',
  description: 'ManyChat-style Event-Driven AI Agent for Product Warranties and Service Reminders. Built with Gemini 2.0 Flash, REST API endpoints, Webhooks, and Google Calendar 1-Click Sync.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-cyan-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
