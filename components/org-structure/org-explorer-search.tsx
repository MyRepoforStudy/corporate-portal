"use client";

import { forwardRef, useMemo, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { shortName, type EntityKey, type OrgModel } from "@/lib/org-explorer";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { Avatar, cx, type ExplorerDict } from "./org-explorer-chart";
import s from "./org-explorer.module.css";

const norm = (value: string) => value.toLowerCase().replace(/ё/g, "е");

interface Entry {
  key: EntityKey;
  name: string;
  sub: string;
  hay: string;
}

/** The first match of `query` in `text` in <mark>. */
function highlight(text: string, query: string): ReactNode {
  const at = norm(text).indexOf(query);
  if (at < 0 || !query) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

/** Search of people by name and units by name, over the data the chart already has (no requests). */
export const ExplorerSearch = forwardRef<
  HTMLInputElement,
  { model: OrgModel; dict: ExplorerDict; onChoose: (key: EntityKey) => void }
>(function ExplorerSearch({ model, dict, onChoose }, inputRef) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const index = useMemo(() => {
    const { units, people } = model.data;
    const unitEntries: Entry[] = Object.values(units)
      .filter((unit) => unit.id !== model.root.id || model.root.memberIds.length > 0)
      .map((unit) => {
        const trail = unit.id === model.root.id ? [] : model.trail(unit.id).map((id) => units[id].name);
        const curatorId = unit.parentId === model.root.id ? model.curatorOf(unit.id) : null;
        const sub = trail.length
          ? trail.join(" › ")
          : curatorId
            ? dict.curatedBy.replace("{name}", shortName(people[curatorId].name))
            : unit.id === model.root.id
              ? ""
              : model.root.name;
        return { key: `d:${unit.id}` as const, name: unit.name, sub, hay: norm(unit.name) };
      });
    const personEntries: Entry[] = Object.values(people).map((person) => {
      const unit = units[person.unitId];
      const parent = unit.parentId && unit.parentId !== model.root.id ? units[unit.parentId].name : null;
      const where = [parent, unit.name].filter(Boolean).join(" › ");
      return { key: `p:${person.id}` as const, name: person.name, sub: `${person.position} · ${where}`, hay: norm(person.name) };
    });
    return { units: unitEntries, people: personEntries };
  }, [model, dict.curatedBy]);

  const q = norm(query.trim());
  const results = useMemo(() => {
    if (!q) return { people: [] as Entry[], units: [] as Entry[] };
    const words = q.split(/\s+/);
    const score = (entry: Entry) => (entry.hay.startsWith(q) ? 0 : entry.hay.includes(` ${words[0]}`) ? 1 : 2);
    const find = (list: Entry[], limit: number) =>
      list
        .filter((entry) => words.every((word) => entry.hay.includes(word)))
        .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name, "ru"))
        .slice(0, limit);
    return { people: find(index.people, 8), units: find(index.units, 5) };
  }, [q, index]);
  const flat = [...results.people, ...results.units];
  const shown = open && q.length > 0;
  const firstWord = q.split(/\s+/)[0] ?? "";

  const choose = (key: EntityKey) => {
    setOpen(false);
    setQuery("");
    (document.activeElement as HTMLElement | null)?.blur();
    onChoose(key);
  };

  const item = (entry: Entry, i: number) => {
    const id = entry.key.slice(2);
    return (
      <button
        key={entry.key}
        type="button"
        role="option"
        aria-selected={i === active}
        className={cx(s.rItem, i === active && s.rActive)}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => setActive(i)}
        onClick={() => choose(entry.key)}
      >
        {entry.key.startsWith("p:") ? (
          <Avatar person={model.person(id)} size={32} />
        ) : (
          <DepartmentIcon department={model.unit(id)} size={32} />
        )}
        <span className={s.rText}>
          <span className={s.rName}>{highlight(entry.name, firstWord)}</span>
          {entry.sub && <span className={s.rSub}>{entry.sub}</span>}
        </span>
      </button>
    );
  };

  return (
    <div className={s.search} data-search>
      <Search className={s.searchIcon} aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        placeholder={dict.searchPlaceholder}
        aria-label={dict.searchPlaceholder}
        role="combobox"
        aria-expanded={shown}
        aria-controls="org-explorer-results"
        aria-autocomplete="list"
        autoComplete="off"
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            event.stopPropagation();
            return;
          }
          if (!shown || flat.length === 0) return;
          if (event.key === "ArrowDown") {
            setActive((active + 1) % flat.length);
            event.preventDefault();
          } else if (event.key === "ArrowUp") {
            setActive((active - 1 + flat.length) % flat.length);
            event.preventDefault();
          } else if (event.key === "Enter") {
            choose(flat[Math.min(active, flat.length - 1)].key);
            event.preventDefault();
          }
        }}
      />
      {shown && (
        <div className={s.results} id="org-explorer-results" role="listbox">
          {flat.length === 0 ? (
            <div className={s.rEmpty}>{dict.searchEmpty}</div>
          ) : (
            <>
              {results.people.length > 0 && <div className={s.rHead}>{dict.searchPeople}</div>}
              {results.people.map((entry, i) => item(entry, i))}
              {results.units.length > 0 && <div className={s.rHead}>{dict.searchUnits}</div>}
              {results.units.map((entry, i) => item(entry, results.people.length + i))}
            </>
          )}
        </div>
      )}
    </div>
  );
});
