"use client";
import dynamic from "next/dynamic";

// Client-only: rows and notes live in localStorage, so skip server rendering (no hydration mismatch).
const Dashboard = dynamic(() => import("@/components/Dashboard"), {
  ssr: false,
  loading: () => <div className="min-h-screen bg-slate-50" />,
});

export default function Home() {
  return <Dashboard />;
}
