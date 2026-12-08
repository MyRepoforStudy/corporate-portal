"use client";

import { useEffect, useRef, useState } from "react";
import { Search, User, X } from "lucide-react";
import { inputClass } from "@/components/kb/kb-client";
import { useI18n } from "@/components/i18n-provider";
import { fill } from "@/lib/i18n/format";

export interface PickedUser {
  id: string;
  name: string;
}

interface Found extends PickedUser {
  department: string | null;
}

/** Chosen people as chips and a search field that adds more (portal accounts, by name). */
export function UserPicker({
  value,
  onChange,
  placeholder: givenPlaceholder,
}: {
  value: PickedUser[];
  onChange: (value: PickedUser[]) => void;
  placeholder?: string;
}) {
  const t = useI18n().dict.kbEditor;
  const placeholder = givenPlaceholder ?? t.typeSurname;
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setFound([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/kb/lookup?q=${encodeURIComponent(q)}`, { signal: controller.signal }).catch(() => null);
      if (res?.ok) setFound(((await res.json()) as { users: Found[] }).users);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    function outside(event: MouseEvent) {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);

  const chosen = new Set(value.map((user) => user.id));
  const options = found.filter((user) => !chosen.has(user.id));

  return (
    <div ref={box} className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((user) => (
            <span
              key={user.id}
              className="inline-flex items-center gap-1 rounded-full bg-gray-100 py-0.5 pl-2 pr-1 text-xs text-gray-800"
            >
              <User className="h-3 w-3 text-gray-500" aria-hidden="true" />
              {user.name}
              <button
                type="button"
                onClick={() => onChange(value.filter((item) => item.id !== user.id))}
                aria-label={fill(t.removeUser, { name: user.name })}
                className="rounded-full p-0.5 text-gray-500 hover:bg-gray-200 hover:text-gray-800"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className={`${inputClass} pl-9`}
          aria-label={placeholder}
        />
        {open && query.trim().length >= 2 && (
          <div className="popover-enter absolute left-0 right-0 top-full z-10 mt-1 max-h-60 overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg">
            {options.length === 0 ? (
              <p className="px-3 py-2 text-sm text-gray-500">{t.nobodyFound}</p>
            ) : (
              options.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => {
                    onChange([...value, { id: user.id, name: user.name }]);
                    setQuery("");
                    setOpen(false);
                  }}
                  className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-gray-50"
                >
                  <span className="text-gray-900">{user.name}</span>
                  {user.department && <span className="text-xs text-gray-500">{user.department}</span>}
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
