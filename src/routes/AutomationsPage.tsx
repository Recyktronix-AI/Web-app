import { useState, type FormEvent } from "react";
import { Bell, Plus, RefreshCw, Trash2, Workflow } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage, type AutomationItem } from "@/lib/shadow-api";
import { useShadow } from "@/lib/shadow-store";
import { useAsyncData } from "@/lib/hooks";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  Badge,
  Btn,
  EmptyState,
  Field,
  LoginGate,
  Note,
  PageHead,
  Panel,
  Spinner,
} from "@/components/shadow/shared";

const ACTIONS = [
  { value: "notify", label: "Powiadomienie" },
  { value: "email", label: "E-mail" },
  { value: "news_digest", label: "News digest" },
] as const;

const RECURS = [
  { value: "", label: "Jednorazowo" },
  { value: "daily", label: "Codziennie" },
  { value: "weekly", label: "Co tydzień" },
  { value: "monthly", label: "Co miesiąc" },
] as const;

function actionLabel(value?: string): string {
  return ACTIONS.find((a) => a.value === value)?.label ?? value ?? "notify";
}

export function AutomationsPage() {
  const { isLoggedIn } = useShadow();
  const [text, setText] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [action, setAction] = useState<string>("notify");
  const [recur, setRecur] = useState<string>("");
  const [recurSpec, setRecurSpec] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const list = useAsyncData((signal) => api.getAutomations(signal), [isLoggedIn], isLoggedIn);
  const items: AutomationItem[] = list.data?.items ?? [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      toast.error("Podaj treść automatyzacji.");
      return;
    }
    setSaving(true);
    try {
      const payload: { text: string; due_at?: string; recur?: string; recur_spec?: string; action?: string } = {
        text: trimmed,
        action,
      };
      if (dueAt) payload.due_at = new Date(dueAt).toISOString();
      if (recur) payload.recur = recur;
      if (recurSpec.trim()) payload.recur_spec = recurSpec.trim();
      await api.createAutomation(payload);
      toast.success("Automatyzacja dodana.");
      setText("");
      setDueAt("");
      setRecur("");
      setRecurSpec("");
      setAction("notify");
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item: AutomationItem) => {
    setBusyId(item.id);
    try {
      await api.toggleAutomation(item.id, !item.active);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: AutomationItem) => {
    setBusyId(item.id);
    try {
      await api.deleteAutomation(item.id);
      toast.success("Automatyzacja usunięta.");
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Moduł · automatyzacje"
        title="Automatyzacje SHADOW"
        subtitle="Zaplanowane działania: przypomnienia, powiadomienia, e-maile i cykliczny przegląd newsów. Wykonuje je scheduler backendu :8787."
        actions={
          isLoggedIn ? (
            <Btn
              variant="outline"
              size="sm"
              icon={<RefreshCw className={cn("h-3.5 w-3.5", list.loading && "animate-spin")} />}
              onClick={list.reload}
            >
              Odśwież
            </Btn>
          ) : null
        }
      />

      {!isLoggedIn ? (
        <LoginGate
          title="Automatyzacje wymagają logowania"
          text="Lista i tworzenie automatyzacji korzysta z /api/apk/automations przypisanego do Twojego konta."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
          <Panel className="panel-pad h-fit" glow>
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
                <Plus className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-ui text-[15px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">
                  Nowa automatyzacja
                </h2>
                <p className="text-xs text-[var(--muted)]">Zaplanuj działanie SHADOW</p>
              </div>
            </div>

            <form onSubmit={submit} className="flex flex-col gap-3.5">
              <Field label="Treść / polecenie" hint="Np. „Przygotuj dzienny przegląd newsów o AI”.">
                <textarea
                  className="textarea"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Co ma zrobić SHADOW?"
                  maxLength={1000}
                  required
                />
              </Field>

              <Field label="Akcja">
                <select className="select" value={action} onChange={(e) => setAction(e.target.value)}>
                  {ACTIONS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field label="Termin (opcjonalnie)">
                  <input
                    type="datetime-local"
                    className="input"
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                  />
                </Field>
                <Field label="Powtarzanie">
                  <select className="select" value={recur} onChange={(e) => setRecur(e.target.value)}>
                    {RECURS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {recur ? (
                <Field label="Szczegóły cyklu (opcjonalnie)" hint="Np. godzina „08:00” lub dzień tygodnia.">
                  <input
                    className="input"
                    value={recurSpec}
                    onChange={(e) => setRecurSpec(e.target.value)}
                    placeholder="08:00"
                    maxLength={120}
                  />
                </Field>
              ) : null}

              <Btn variant="primary" type="submit" loading={saving} icon={<Plus className="h-4 w-4" />}>
                Dodaj automatyzację
              </Btn>
            </form>
          </Panel>

          <div className="flex flex-col gap-3">
            {list.loading && !list.data ? (
              <Spinner label="Wczytuję automatyzacje…" />
            ) : list.error ? (
              <Note tone="red" icon={<Workflow className="h-4 w-4" />}>
                {list.error}
              </Note>
            ) : items.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-6 w-6" />}
                title="Brak automatyzacji"
                text="Dodaj pierwszą po lewej stronie — np. codzienny news digest o 8:00 albo przypomnienie o rachunku."
              />
            ) : (
              items.map((item) => (
                <Panel key={item.id} className={cn("panel-pad", item.active ? "" : "opacity-70")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] leading-relaxed text-[var(--text)]">{item.text}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone="primary">{actionLabel(item.action)}</Badge>
                        {item.recur ? (
                          <Badge tone="blue">
                            {item.recur}
                            {item.recur_spec ? ` · ${item.recur_spec}` : ""}
                          </Badge>
                        ) : (
                          <Badge tone="muted">jednorazowo</Badge>
                        )}
                        <Badge tone={item.active ? "green" : "amber"}>{item.active ? "aktywna" : "wstrzymana"}</Badge>
                        <span className="text-[11.5px] text-[var(--muted)]">
                          termin: {item.due_at ? formatDateTime(item.due_at) : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.active}
                        aria-label={item.active ? "Wstrzymaj automatyzację" : "Wznów automatyzację"}
                        disabled={busyId === item.id}
                        onClick={() => void toggle(item)}
                        className={cn("switch", item.active && "on")}
                      />
                      <Btn
                        variant="danger-soft"
                        size="sm"
                        disabled={busyId === item.id}
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => void remove(item)}
                      >
                        Usuń
                      </Btn>
                    </div>
                  </div>
                </Panel>
              ))
            )}
            <Note>
              Automatyzacje są zapisywane w backendzie i przetrwają wylogowanie. News digest i e-mail
              wymagają skonfigurowanych integracji po stronie serwera.
            </Note>
          </div>
        </div>
      )}
    </div>
  );
}
