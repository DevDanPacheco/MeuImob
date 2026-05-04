import { useEffect, useRef } from "react";
import { pushService } from "../services/api";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

// Converte a chave pública VAPID de base64url para Uint8Array (exigido pela API do browser)
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export function usePushNotifications(isAuthenticated: boolean) {
  const registradoRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || registradoRef.current) return;
    if (!VAPID_PUBLIC_KEY) return;
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;

    // Não pede permissão de imediato em contextos sem HTTPS (ex.: http localhost no iOS)
    if (window.location.protocol !== "https:" && window.location.hostname !== "localhost") return;

    registradoRef.current = true;

    async function registrar() {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;

        const permissao = await Notification.requestPermission();
        if (permissao !== "granted") return;

        // Verifica se já existe assinatura ativa
        const assinaturaExistente = await registration.pushManager.getSubscription();
        if (assinaturaExistente) {
          // Já registrada — garante que o servidor tem os dados atuais
          const json = assinaturaExistente.toJSON() as any;
          await pushService
            .subscribe({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth })
            .catch(() => {});
          return;
        }

        const assinatura = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });

        const json = assinatura.toJSON() as any;
        await pushService.subscribe({
          endpoint: json.endpoint,
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        });
      } catch {
        // Silencioso — push não é crítico para o funcionamento do app
      }
    }

    registrar();
  }, [isAuthenticated]);
}
