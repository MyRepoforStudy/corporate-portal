"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TreePine } from "lucide-react";
import { PortalBackground } from "@/components/layout/portal-background";
import { NewYearHang } from "@/components/layout/new-year-hang";
import { useToast } from "@/components/ui/toast-provider";
import {
  DAYS_IN_MONTH,
  MONTHS_GENITIVE,
  formatMonthDay,
  isNewYearOn,
  resolveLayers,
  type Appearance,
  type NewYearDecor,
  type NewYearMode,
} from "@/lib/appearance";

type BackKey = "glow" | "mountains" | "tower" | "snow";
type NewYearKey = "garland" | "baubles" | "spruces" | "towerLights" | "greeting";

const BACKGROUND: { key: BackKey; title: string; text: string }[] = [
  {
    key: "glow",
    title: "Мягкое свечение",
    text: "Тёплые размытые пятна фирменных цветов медленно плывут за карточками.",
  },
  {
    key: "mountains",
    title: "Горы Алматы",
    text: "Силуэт гор с заснеженными вершинами внизу страницы; слои чуть смещаются друг относительно друга.",
  },
  {
    key: "tower",
    title: "Телебашня на Кок-Тобе",
    text: "Силуэт башни на холме слева: на широких мониторах в поле страницы, на обычных — под левым меню. Огонёк на шпиле мигает.",
  },
  {
    key: "snow",
    title: "Снег",
    text: "Падающий снег поверх страницы: для зимы и Нового года. На очень слабых компьютерах лучше выключить.",
  },
];

const NEW_YEAR: { key: NewYearKey; title: string; text: string }[] = [
  { key: "garland", title: "Гирлянда", text: "Огоньки висят под шапкой портала и мерцают по очереди." },
  {
    key: "baubles",
    title: "Ёлочные шары",
    text: "Висят в полях по бокам и чуть качаются. Видны только на широких мониторах (от 1800 пикселей).",
  },
  { key: "spruces", title: "Ели у подножия гор", text: "Заснеженные ели с огоньками внизу страницы." },
  {
    key: "towerLights",
    title: "Подсветка телебашни",
    text: "Цветные огоньки на площадках и стволе башни. Только если включена сама телебашня.",
  },
  {
    key: "greeting",
    title: "Поздравление на главной",
    text: "«С наступающим Новым годом!» на баннере главной страницы, после 1 января — «С Новым годом!». На языке сотрудника.",
  },
];

const MODES: { value: NewYearMode; label: string }[] = [
  { value: "off", label: "Выключено" },
  { value: "dates", label: "По датам" },
  { value: "on", label: "Включено всегда" },
];

function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
        on ? "bg-brand-600" : "bg-gray-300"
      }`}
    >
      <span
        className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-[#ffffff] shadow transition-transform ${
          on ? "translate-x-[22px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A calendar day without a year ("MM-DD") as two selects: day and month. */
function MonthDayPicker({ value, onChange, label }: { value: string; onChange: (next: string) => void; label: string }) {
  const [month, day] = value.split("-").map(Number);
  const days = DAYS_IN_MONTH[month - 1] ?? 31;
  const select =
    "rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";
  return (
    <span className="inline-flex items-center gap-1.5">
      <select
        aria-label={`${label}: число`}
        value={day}
        onChange={(event) => onChange(`${pad(month)}-${pad(Number(event.target.value))}`)}
        className={select}
      >
        {Array.from({ length: days }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}: месяц`}
        value={month}
        onChange={(event) => {
          const next = Number(event.target.value);
          onChange(`${pad(next)}-${pad(Math.min(day, DAYS_IN_MONTH[next - 1]))}`);
        }}
        className={select}
      >
        {MONTHS_GENITIVE.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </select>
    </span>
  );
}

/** Whether the New Year set is on now, in words. */
function newYearStatus(decor: NewYearDecor): { on: boolean; text: string } {
  if (decor.mode === "off") return { on: false, text: "Новогоднее оформление выключено." };
  if (decor.mode === "on") return { on: true, text: "Сейчас показывается: включено без ограничения по датам." };
  return isNewYearOn(decor)
    ? { on: true, text: `Сейчас показывается, до ${formatMonthDay(decor.to)} включительно.` }
    : { on: false, text: `Сейчас не показывается: включится ${formatMonthDay(decor.from)}.` };
}

/** Admin -> Оформление: the layers behind the pages of the portal and the New Year set, with a live preview. */
export function AppearanceAdmin({ initial }: { initial: Appearance }) {
  const router = useRouter();
  const showToast = useToast();
  const [saved, setSaved] = useState<Appearance>(initial);
  const [value, setValue] = useState<Appearance>(initial);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isChanged = JSON.stringify(value) !== JSON.stringify(saved);
  // The preview shows the New Year set whenever it is not switched off, even before its period starts.
  const layers = resolveLayers(value, new Date(), true);
  const ny = value.newYear;
  const status = newYearStatus(ny);
  const greeting = ny.mode !== "off" && ny.greeting;

  const setNewYear = (patch: Partial<NewYearDecor>) =>
    setValue((current) => ({ ...current, newYear: { ...current.newYear, ...patch } }));

  async function save() {
    setError(null);
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/appearance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          res.status >= 500
            ? "Не удалось сохранить: ошибка на сервере. Если портал только что обновили, проверьте, что выполнена миграция базы (таблица SiteSetting)."
            : (data?.error ?? "Не удалось сохранить")
        );
        return;
      }
      setSaved(data as Appearance);
      setValue(data as Appearance);
      showToast("Оформление сохранено. Остальные сотрудники увидят его после обновления страницы.", "success");
      router.refresh(); // the background of this very page follows at once
    } catch {
      setError("Нет связи с сервером");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Оформление</h1>
        <p className="text-sm text-gray-500">
          Фон страниц портала для всех сотрудников. Слои можно включать по отдельности и сочетать. Сотрудники увидят
          изменение после обновления страницы.
        </p>
      </div>

      <div className="relative isolate h-64 overflow-hidden rounded-lg border border-gray-200 bg-white">
        <PortalBackground layers={layers} contained />
        {/* a header for the garland and the ornaments to hang from */}
        <div className="relative z-[3]">
          <div className="flex h-8 items-center gap-2 border-b border-gray-200 bg-white px-3">
            <span className="h-3.5 w-3.5 rounded-sm bg-brand-600" />
            <span className="h-2 w-24 rounded bg-gray-200" />
            <span className="ml-auto h-3.5 w-28 rounded-full bg-gray-100" />
          </div>
          <NewYearHang garland={layers.garland} baubles={layers.baubles} contained />
        </div>
        <div className="absolute left-[26%] right-[15%] top-12 z-[1] grid grid-cols-[1.4fr_1fr] items-start gap-3">
          {greeting ? (
            <div className="relative space-y-2 overflow-hidden rounded-lg bg-gradient-to-br from-brand-600 to-brand-800 p-3">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-[10px] font-medium text-white">
                <TreePine className="h-3 w-3" aria-hidden="true" />С наступающим Новым годом!
              </span>
              <div className="h-2.5 w-3/5 rounded bg-white/70" />
              <div className="h-2 w-4/5 rounded bg-white/40" />
            </div>
          ) : (
            <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
              <div className="h-2.5 w-2/5 rounded bg-gray-300" />
              <div className="h-2 rounded bg-gray-200" />
              <div className="h-2 w-5/6 rounded bg-gray-200" />
              <div className="h-2 w-3/5 rounded bg-gray-200" />
            </div>
          )}
          <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
            <div className="h-2.5 w-1/2 rounded bg-gray-300" />
            <div className="h-2 rounded bg-gray-200" />
            <div className="h-2 w-2/3 rounded bg-gray-200" />
          </div>
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-900">Фон</h2>
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {BACKGROUND.map((option) => (
            <li key={option.key} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">{option.title}</p>
                <p className="text-xs text-gray-500">{option.text}</p>
              </div>
              <Switch
                on={value[option.key]}
                label={option.title}
                onChange={(next) => setValue((current) => ({ ...current, [option.key]: next }))}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-900">Новогоднее оформление</h2>
        <div className="space-y-3 rounded-lg border border-gray-200 bg-white px-4 py-3">
          <div role="radiogroup" aria-label="Когда показывать" className="inline-flex rounded-lg bg-gray-100 p-1">
            {MODES.map((mode) => (
              <button
                key={mode.value}
                type="button"
                role="radio"
                aria-checked={ny.mode === mode.value}
                onClick={() => setNewYear({ mode: mode.value })}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  ny.mode === mode.value ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
          {ny.mode === "dates" && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
              <span>Каждый год с</span>
              <MonthDayPicker label="Начало" value={ny.from} onChange={(from) => setNewYear({ from })} />
              <span>по</span>
              <MonthDayPicker label="Конец" value={ny.to} onChange={(to) => setNewYear({ to })} />
              <span>включительно</span>
            </div>
          )}
          <p className={`text-xs ${status.on ? "text-green-700 dark:text-green-400" : "text-gray-500"}`}>{status.text}</p>
        </div>
        <ul
          className={`divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white transition-opacity ${
            ny.mode === "off" ? "opacity-60" : ""
          }`}
        >
          {NEW_YEAR.map((option) => (
            <li key={option.key} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">{option.title}</p>
                <p className="text-xs text-gray-500">{option.text}</p>
              </div>
              <Switch
                on={ny[option.key]}
                label={option.title}
                onChange={(next) => setNewYear({ [option.key]: next } as Partial<NewYearDecor>)}
              />
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-gray-500">
        Если у сотрудника в системе включено «уменьшение движения», снег не показывается, а свечение, горы, огоньки и
        шары стоят на месте.
      </p>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void save()}
          disabled={isSaving || !isChanged}
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {isSaving ? "Сохранение..." : "Сохранить"}
        </button>
        <button
          type="button"
          onClick={() => {
            setValue(saved);
            setError(null);
          }}
          disabled={isSaving || !isChanged}
          className="rounded-md px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-50"
        >
          Отменить изменения
        </button>
      </div>
    </div>
  );
}
