import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'InterviewAI — Practice with a Real AI Interviewer',
  description: 'Conduct fully dynamic AI-powered mock interviews. Real-time voice conversations with an adaptive AI interviewer across behavioral, technical, system design, and HR rounds.',
  keywords: 'mock interview, AI interview, interview practice, voice interview, behavioral interview, technical interview',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-[#0a0a0f] text-white min-h-screen`}>
        {children}
      </body>
    </html>
  );
}
