import webpush from "web-push";
import { prisma } from "./prisma";

// Configuração das chaves VAPID
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:contato@meuimob.com.br",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

export interface PushPayload {
  titulo: string;
  corpo: string;
  link?: string;
  icon?: string;
}

// Envia notificação push a todos os dispositivos registrados de um usuário.
// Fire-and-forget: erros são silenciosos para não bloquear o fluxo principal.
export async function sendPush(userId: string, payload: PushPayload): Promise<void> {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return;

  try {
    const subs = await prisma.pushSubscription.findMany({ where: { userId } });
    if (subs.length === 0) return;

    const data = JSON.stringify({
      titulo: payload.titulo,
      corpo: payload.corpo,
      link: payload.link ?? "/feed",
      icon: payload.icon ?? "/icons/icon-192.png",
    });

    await Promise.allSettled(
      subs.map((sub) =>
        webpush
          .sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            data
          )
          .catch(async (err: any) => {
            // Assinatura expirada ou inválida — remove do banco
            if (err.statusCode === 410 || err.statusCode === 404) {
              await prisma.pushSubscription
                .delete({ where: { id: sub.id } })
                .catch(() => {});
            }
          })
      )
    );
  } catch {
    // Silencioso — push não é crítico
  }
}
