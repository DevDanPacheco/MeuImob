"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      router.replace(user ? "/feed" : "/login");
    }
  }, [user, loading, router]);

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <div style={{ fontSize: 22, fontWeight: 800, background: "linear-gradient(135deg, #4DAEFF, #74C5FF)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
        MeuImob
      </div>
    </div>
  );
}
