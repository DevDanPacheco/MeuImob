"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import Cookies from "js-cookie";
import { authService, pushService, User } from "../services/api";
import { usePushNotifications } from "../hooks/usePushNotifications";

interface AuthContextData {
  user: User | null;
  loading: boolean;
  login: (email: string, senha: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  usePushNotifications(!!user);

  useEffect(() => {
    const token = Cookies.get("meuimob_token");
    if (token) {
      authService.me()
        .then((res) => setUser(res.data))
        .catch(() => Cookies.remove("meuimob_token"))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  async function login(email: string, senha: string) {
    const res = await authService.login({ email, senha });
    Cookies.set("meuimob_token", res.data.token, { expires: 7 });
    setUser(res.data.user);
  }

  async function register(data: any) {
    const res = await authService.register(data);
    Cookies.set("meuimob_token", res.data.token, { expires: 7 });
    setUser(res.data.user);
  }

  async function logout() {
    // Remove assinatura push do servidor antes de deslogar
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await pushService.unsubscribe(sub.endpoint).catch(() => {});
          await sub.unsubscribe();
        }
      }
    } catch {
      // silencioso
    }
    Cookies.remove("meuimob_token");
    setUser(null);
    window.location.href = "/login";
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
