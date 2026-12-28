import { Link } from "@tanstack/react-router";
import { Fingerprint, KeyRound, Lock, Mic, ShieldCheck } from "lucide-react";
import { TECH_MODULES, getPillar } from "@/lib/shadow-domain";
import { useShadow } from "@/lib/shadow-store";
import { Badge, Note, PageHead, Panel } from "@/components/shadow/shared";

/**
 * Sejf (VAULT) — ekran informacyjny.
 * Odblokowanie sejfu odbywa się przez Voiceprint / ECHO-VOICEGUARD w aplikacji
 * mobilnej (POST /api/vault/unlock, /api/vault/unlock-voice). Web nie zbiera
 * odcisków głosu ani sekretów; nie wysyła też żadnych poświadczeń.
 */
export function VaultPage() {
  const { isLoggedIn } = useShadow();
  const rules = [
    {
      icon: ShieldCheck,
      title: "EchoVoiceGuard",
      text: "Odcisk głosu i sesje sejfu pilnuje moduł techniczny Echo (KENTRON). Próg dopasowania głosu ustawiany jest w backendzie voiceprint.",
    },
    {
      icon: Fingerprint,
      title: "Sejf tylko przez backend",
      text: "Klucze i sekrety nie opuszczają serwera. Przeglądarka nigdy nie przechowuje haseł ani tokenów innych niż własna sesja operatora.",
    },
    {
      icon: KeyRound,
      title: "Odblokowanie głosem",
      text: "W aplikacji Android: ekran Sejf → „Odblokuj głosem” (POST /api/vault/unlock-voice) lub hasło sejfu. W web API sejfu jest wyłączone dla przeglądarki.",
    },
  ];

  return (
    <div>
      <PageHead
        eyebrow="Moduł · VAULT"
        title="Sejf SHADOW"
        subtitle="Bezpieczne przechowywanie sekretów i danych wrażliwych. Sejf otwierany jest głosem (Voiceprint) lub hasłem w aplikacji mobilnej — backend :8787 pozostaje jedynym strażnikiem kluczy."
        actions={
          <Badge tone={isLoggedIn ? "green" : "muted"}>
            {isLoggedIn ? "sesja operatora aktywna" : "brak sesji"}
          </Badge>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel className="panel-pad" glow>
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <div className="relative grid h-24 w-24 place-items-center rounded-[28px] border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
              <Lock className="h-10 w-10" aria-hidden="true" />
              <span className="absolute inset-0 rounded-[28px] opacity-60 blur-xl" style={{ background: "var(--glow)" }} aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-wide text-[var(--text)]">
                Sejf zamknięty w przeglądarce
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[var(--text-2)]">
                Ze względów bezpieczeństwa web nie oferuje odblokowywania sejfu ani przesyłania
                próbek głosu. Użyj aplikacji SHADOW na Androidzie — tam działa Voiceprint,
                biometria urządzenia i pełny ekran sejfu.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/voice" className="btn btn-outline">
                <Mic className="h-4 w-4" />
                Zobacz awatar głosowy
              </Link>
              <Link to="/integrations" className="btn btn-ghost">
                Diagnostyka modułów
              </Link>
            </div>
          </div>
        </Panel>

        <div className="flex flex-col gap-3">
          {rules.map((r) => {
            const Icon = r.icon;
            return (
              <Panel key={r.title} className="panel-pad">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border-strong)] bg-[rgba(255,255,255,.03)] text-[var(--primary-3)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-ui text-[14px] font-bold uppercase tracking-[0.12em] text-[var(--text)]">
                      {r.title}
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-2)]">{r.text}</p>
                  </div>
                </div>
              </Panel>
            );
          })}
          <Note tone="amber">
            Nigdy nie podawaj hasła sejfu ani kodów odblokowujących w czacie. SHADOW nie prosi o
            sekrety — prośby o nie traktuj jako próbę phishingu.
          </Note>
        </div>
      </div>

      <section className="mt-6">
        <div className="section-label mb-2">Moduły techniczne chroniące sejf i system</div>
        <div className="grid gap-3 md:grid-cols-3">
          {TECH_MODULES.map((mod) => {
            const owner = getPillar(mod.ownerPillarId);
            return (
              <Panel key={mod.id} className="panel-pad">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-ui text-[13px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">
                    {mod.name}
                  </span>
                  <Badge tone="blue">{mod.label}</Badge>
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--text-2)]">{mod.description}</p>
                <p className="mt-2 text-[11.5px] text-[var(--muted)]">
                  {owner?.name} · {mod.ownerNames.join(" + ")}
                </p>
              </Panel>
            );
          })}
        </div>
      </section>
    </div>
  );
}
