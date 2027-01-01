import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "OPS // JADWALIN TERMINAL",
  description: "Restricted operations console.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function OpsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-dvh w-full bg-[#020408] text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-200"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(6, 182, 212, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(6, 182, 212, 0.055) 1px, transparent 1px)",
        backgroundSize: "32px 32px",
      }}
    >
      {children}
    </div>
  );
}
