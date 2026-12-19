"use client";

import { BellRing, BellOff, Smartphone } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { disablePush, enablePush, testPush } from "@/app/admin/(panel)/notifications";

const toBytes = (base64: string) => Uint8Array.from(atob(base64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

type State = "checking" | "unsupported" | "install" | "off" | "on" | "blocked";

/** Turns on notifications for this phone or computer. On iPhone, only the installed app can. */
export function Notifications({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("checking");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    (async () => {
      const iphone = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const installed = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState(iphone && !installed ? "install" : "unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const registration = await navigator.serviceWorker.register("/hub-sw.js", { scope: "/admin", updateViaCache: "none" });
      setState((await registration.pushManager.getSubscription()) ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const enable = () =>
    start(async () => {
      try {
        // The permission prompt must come straight from the tap.
        if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) });
        const saved = await enablePush(subscription.toJSON());
        setState(saved ? "on" : "off");
        setMessage(saved ? "Notifications activées sur cet appareil." : "L’activation a échoué.");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "L’activation a échoué.");
      }
    });

  const disable = () =>
    start(async () => {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await disablePush(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setState("off");
      setMessage("Notifications désactivées sur cet appareil.");
    });

  return (
    <div className="grid gap-3 text-sm">
      <p className="adm-muted">Nouvelle commande, demande de devis, devis accepté ou refusé, message du site.</p>
      {state === "install" && (
        <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-900">
          <Smartphone className="size-5 shrink-0" />
          Sur iPhone, installez d’abord le Hub : bouton Partager dans Safari, puis « Sur l’écran d’accueil ». Ouvrez-le depuis l’écran d’accueil et revenez ici.
        </p>
      )}
      {state === "unsupported" && <p className="adm-muted">Ce navigateur ne reçoit pas de notifications.</p>}
      {state === "blocked" && <p className="rounded-xl bg-rose-50 p-3 text-rose-900">Les notifications sont bloquées. Autorisez-les dans les réglages du téléphone ou du navigateur pour cette application.</p>}
      <div className="flex flex-wrap gap-2">
        {state === "off" && (
          <button type="button" className="adm-btn adm-btn-primary" disabled={pending} onClick={enable}>
            <BellRing className="size-4" />
            Activer les notifications
          </button>
        )}
        {state === "on" && (
          <>
            <button
              type="button"
              className="adm-btn"
              disabled={pending}
              onClick={() => start(async () => setMessage((await testPush()) ? "Envoyée : elle arrive dans quelques secondes." : "Aucun appareil joint."))}
            >
              <BellRing className="size-4" />
              Essayer
            </button>
            <button type="button" className="adm-btn" disabled={pending} onClick={disable}>
              <BellOff className="size-4" />
              Désactiver ici
            </button>
          </>
        )}
      </div>
      {message && (
        <p role="status" className="font-medium">
          {message}
        </p>
      )}
    </div>
  );
}
