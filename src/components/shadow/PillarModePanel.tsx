import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  PILLAR_CHAT_MODES,
  clampPillarTemperature,
  type PillarDefinition,
} from "@/lib/shadow-domain";
import { Badge, Btn, Note, Panel } from "./ui";

/**
 * Panel trybu filaru (konfiguracja poglądowa / lokalna).
 * Pokazuje parametry domyślne filaru z rejestru backendu. Nie jest to
 * sterowanie modelem na żywo — routing wykonuje backend SHADOW.
 */
export function PillarModePanel({ pillar }: { pillar: PillarDefinition }) {
  const navigate = useNavigate();
  const defaults = pillar.defaultMode;
  const [temperature, setTemperature] = useState(defaults.temperature);
  const [maxTokens, setMaxTokens] = useState(defaults.maxTokens);
  const chatMode = PILLAR_CHAT_MODES[pillar.id];
  const dirty =
    Math.abs(temperature - defaults.temperature) > 0.001 || maxTokens !== defaults.maxTokens;

  const depthLabel =
    defaults.depth === "deep" ? "Głęboki" : defaults.depth === "concise" ? "Zwięzły" : "Standardowy";

  return (
    <Panel className="panel-pad" glow>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--purple-bg)] text-[var(--primary-3)]">
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-ui text-[15px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">
              Tryb filaru: {defaults.modeName}
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Parametry z rejestru backendu · konfiguracja poglądowa w tej przeglądarce
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">głębokość: {depthLabel}</Badge>
          <Badge tone="blue">limit: {maxTokens} tokenów</Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="panel-soft p-4">
          <div className="section-label mb-1.5">Skupienie</div>
          <p className="text-[13.5px] leading-relaxed text-[var(--text-2)]">{defaults.focus}</p>
        </div>
        <div className="panel-soft p-4">
          <div className="section-label mb-1.5">Ograniczenia</div>
          <p className="text-[13.5px] leading-relaxed text-[var(--text-2)]">{defaults.restrictions}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="field-label">Temperatura (podgląd)</span>
            <span className="code-chip">
              {temperature.toFixed(2)} · zakres {defaults.tempMin.toFixed(2)}–{defaults.tempMax.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            className="range"
            min={defaults.tempMin}
            max={defaults.tempMax}
            step={0.05}
            value={temperature}
            onChange={(e) => setTemperature(clampPillarTemperature(pillar.id, Number(e.target.value)))}
            aria-label="Temperatura filaru"
          />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="field-label">Budżet odpowiedzi (podgląd)</span>
            <span className="code-chip">{maxTokens} tokenów</span>
          </div>
          <input
            type="range"
            className="range"
            min={512}
            max={4096}
            step={128}
            value={maxTokens}
            onChange={(e) => setMaxTokens(Number(e.target.value))}
            aria-label="Maksymalna liczba tokenów"
          />
        </div>
      </div>

      {dirty ? (
        <Note tone="amber" className="mt-4">
          Wartości zostały zmienione lokalnie na potrzeby podglądu — backend używa własnych ustawień
          routingu dla tego filaru.
        </Note>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {chatMode ? (
          <Btn
            variant="primary"
            onClick={() => navigate({ to: "/chat", search: { mode: chatMode } })}
          >
            Zapytaj w trybie {pillar.name}
          </Btn>
        ) : (
          <Btn
            variant="primary"
            onClick={() => navigate({ to: "/chat", search: { mode: undefined } })}
          >
            Zapytaj SHADOW (routing automatyczny)
          </Btn>
        )}
        {dirty ? (
          <Btn
            variant="ghost"
            size="sm"
            icon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={() => {
              setTemperature(defaults.temperature);
              setMaxTokens(defaults.maxTokens);
            }}
          >
            Reset podglądu
          </Btn>
        ) : null}
        {!chatMode ? (
          <span className="text-xs text-[var(--muted)]">
            Ten filar nie ma osobnego trybu czatu — backend dobiera go automatycznie.
          </span>
        ) : null}
      </div>
    </Panel>
  );
}
