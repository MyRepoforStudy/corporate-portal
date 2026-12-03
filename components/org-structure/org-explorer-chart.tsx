"use client";

import { forwardRef, memo, useState, type CSSProperties } from "react";
import { Briefcase, ChevronDown, Users } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatCount } from "@/lib/i18n/format";
import { initials, type EntityKey, type LevelContent, type OrgModel, type OrgPerson } from "@/lib/org-explorer";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { absenceText } from "@/components/org-structure/absence-look";
import { MINI_MAX, STAFF_CAP, STAFF_CARD_W, type ChartLayout, type ChartNode } from "./org-explorer-layout";
import s from "./org-explorer.module.css";

export type ExplorerDict = Dictionary["orgStructure"]["explorer"];
export type ModalDict = Dictionary["orgStructure"]["employeeModal"];

export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

/** "В отпуске до 28 ноября" for a person of the chart (the absence comes from the server with ISO dates). */
export function awayText(person: OrgPerson, dict: ModalDict, locale: Locale): string | null {
  if (!person.absence) return null;
  return absenceText(
    { type: person.absence.type, until: person.absence.until ? new Date(person.absence.until) : null },
    dict,
    locale
  );
}

/** A photo, or the initials when there is none (or it does not load); leaders get a soft red ring. */
export function Avatar({
  person,
  size,
  ring = false,
  away = null,
}: {
  person: OrgPerson;
  size: number;
  ring?: boolean;
  /** The tooltip of the dot that marks someone away; null = no dot. */
  away?: string | null;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      className={cx(s.avatar, ring && s.avatarRing)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      aria-hidden="true"
    >
      {person.photoUrl && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.photoUrl} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} />
      ) : (
        initials(person.name)
      )}
      {away && person.absence && <span className={cx(s.away, s[`away${person.absence.type}`])} title={away} />}
    </span>
  );
}

export interface ChartActions {
  /** A card: "p:", "d:" or "h:" (the head under a unit). */
  node(key: string): void;
  /** Someone in the box of people of the unit. */
  member(personId: string): void;
  expand(unitId: string): void;
  more(): void;
  /** A row of the list of sub-units under a card (or «Все N» = the unit itself). */
  mini(unitId: string, from: HTMLElement): void;
  /** Hovering a card lights the line that leads to it. */
  hot(key: string, on: boolean): void;
}

interface ChartProps {
  model: OrgModel;
  content: LevelContent;
  chart: ChartLayout;
  /** The title of the box of people: «Сотрудники подразделения», or the name of the top unit on the top screen. */
  staffTitle: string;
  /** What the side panel shows (null while it is closed): its cards are marked. */
  selected: EntityKey | null;
  expanded: ReadonlySet<string>;
  /** Draw every entry of the box (it shows all, or is closing back to STAFF_CAP). */
  staffEverything: boolean;
  /** The entries past STAFF_CAP have just been added: they come in one by one. */
  staffAnimate: boolean;
  actions: ChartActions;
  locale: Locale;
  dict: ExplorerDict;
  modalDict: ModalDict;
}

const place = (node: ChartNode): CSSProperties => ({ left: node.x, top: node.y, width: node.w, height: node.h });

/** One level of the chart: its lines and cards at the places layoutLevel() gave them. */
export const ChartLayer = memo(
  forwardRef<HTMLDivElement, ChartProps>(function ChartLayer(props, ref) {
    const { chart } = props;
    return (
      <div ref={ref} className={s.layer} style={{ width: chart.width, height: chart.height }}>
        <svg className={s.links} width={chart.width} height={chart.height} aria-hidden="true">
          {chart.links.map((link) => (
            <path
              key={link.key}
              data-link={link.key}
              d={link.d}
              pathLength={1}
              // The inline `d` lets the line glide to its new shape when the cards below move.
              style={{ d: `path("${link.d}")` } as CSSProperties}
            />
          ))}
        </svg>
        {chart.nodes.map((node) => (
          <ChartNodeView key={node.key} node={node} {...props} />
        ))}
      </div>
    );
  })
);

function ChartNodeView({ node, ...props }: ChartProps & { node: ChartNode }) {
  const { model, actions } = props;
  if (node.role === "staff") return <StaffBox node={node} {...props} />;
  if (node.role === "mini") return <MiniList node={node} {...props} />;
  const hover = {
    onMouseEnter: () => actions.hot(node.key, true),
    onMouseLeave: () => actions.hot(node.key, false),
  };
  if (node.role === "head") {
    const person = model.person(model.unit(node.unitId!).headId!);
    return <HeadCard node={node} person={person} hover={hover} {...props} />;
  }
  if (node.key.startsWith("p:")) {
    return <PersonCard node={node} person={model.person(node.key.slice(2))} hover={hover} {...props} />;
  }
  return <UnitCard node={node} hover={hover} {...props} />;
}

type Hover = { onMouseEnter: () => void; onMouseLeave: () => void };

/** The chairman and the leaders: photo, name, position; the direction and the number of people under them. */
function PersonCard({
  node,
  person,
  hover,
  model,
  selected,
  actions,
  dict,
  modalDict,
  locale,
}: ChartProps & { node: ChartNode; person: OrgPerson; hover: Hover }) {
  const subordinates = model.subordinates(person.id);
  return (
    <div
      className={cx(s.card, node.role === "focus" && s.focus, selected === node.key && s.selected)}
      style={place(node)}
      data-node={node.key}
      data-person={person.id}
      title={`${person.name} — ${person.position}`}
      {...hover}
    >
      <button type="button" className={s.hit} aria-label={`${person.name}, ${person.position}`} onClick={() => actions.node(node.key)} />
      <div className={s.personBody} aria-hidden="true">
        <Avatar person={person} size={48} ring away={awayText(person, modalDict, locale)} />
        <div className={s.personText}>
          <div className={s.name}>{person.name}</div>
          <div className={s.position}>{person.position}</div>
        </div>
      </div>
      <div className={s.foot} aria-hidden="true">
        <span className={s.area}>{person.area ?? ""}</span>
        {subordinates > 0 && (
          <span className={s.count} title={dict.subordinatesTitle}>
            <Users />
            {subordinates}
          </span>
        )}
      </div>
    </div>
  );
}

/** A unit: icon and name, how many people (with everything under it), open positions, its sub-units. */
function UnitCard({
  node,
  hover,
  model,
  expanded,
  selected,
  actions,
  dict,
  locale,
}: ChartProps & { node: ChartNode; hover: Hover }) {
  const unit = model.unit(node.key.slice(2));
  const people = model.headcount(unit.id);
  const vacancies = model.vacancyCount(unit.id);
  const subUnits = unit.childIds.length;
  const open = expanded.has(unit.id);
  const subUnitsText = formatCount(subUnits, dict.units, locale);
  return (
    <div
      className={cx(s.card, s.unit, node.role === "focus" && s.focus, selected === node.key && s.selected)}
      style={place(node)}
      data-node={node.key}
      title={unit.name}
      {...hover}
    >
      <button
        type="button"
        className={s.hit}
        aria-label={`${unit.name}, ${formatCount(people, dict.employees, locale)}`}
        onClick={() => actions.node(node.key)}
      />
      <div className={s.unitBody} aria-hidden="true">
        <DepartmentIcon department={unit} size={36} />
        <div className={s.unitName}>{unit.name}</div>
      </div>
      <div className={s.foot}>
        <span className={s.count} title={dict.headcountTitle} aria-hidden="true">
          <Users />
          {people}
        </span>
        {vacancies > 0 && (
          <span className={s.vacancyBadge} title={formatCount(vacancies, dict.vacancies, locale)} aria-hidden="true">
            <Briefcase />
            {vacancies}
          </span>
        )}
        <span className={s.grow} />
        {subUnits > 0 && node.role !== "focus" && (
          <button
            type="button"
            className={s.expand}
            aria-expanded={open}
            aria-label={`${open ? dict.collapse : dict.expand}: ${subUnitsText}`}
            onClick={() => actions.expand(unit.id)}
          >
            {subUnitsText}
            <ChevronDown aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

/** The head of a unit, on a card of their own right under the unit's card. */
function HeadCard({
  node,
  person,
  hover,
  selected,
  actions,
  dict,
  modalDict,
  locale,
}: ChartProps & { node: ChartNode; person: OrgPerson; hover: Hover }) {
  return (
    <div
      className={cx(s.card, selected === `p:${person.id}` && s.selected)}
      style={place(node)}
      data-node={node.key}
      data-person={person.id}
      title={`${person.name} — ${person.position}`}
      {...hover}
    >
      <button
        type="button"
        className={s.hit}
        aria-label={dict.headCardLabel.replace("{name}", person.name).replace("{position}", person.position)}
        onClick={() => actions.node(node.key)}
      />
      <div className={s.headBody} aria-hidden="true">
        <Avatar person={person} size={40} ring away={awayText(person, modalDict, locale)} />
        <span className={s.memberText}>
          <span className={s.memberName}>{person.name}</span>
          <span className={s.memberPosition}>{person.position}</span>
        </span>
      </div>
    </div>
  );
}

/** The sub-units of a unit under its head, opened with the button on the unit's card. */
function MiniList({ node, model, selected, actions, dict, locale }: ChartProps & { node: ChartNode }) {
  const unit = model.unit(node.unitId!);
  const shown = unit.childIds.slice(0, MINI_MAX);
  return (
    <div
      className={cx(s.mini, node.closing && s.miniClosing)}
      style={place(node)}
      data-node={node.key}
      role="group"
      aria-label={unit.name}
    >
      {shown.map((id, i) => {
        const child = model.unit(id);
        return (
          <button
            key={id}
            type="button"
            className={cx(s.miniItem, selected === `d:${id}` && s.selected)}
            style={{ animationDelay: `${90 + i * 35}ms` }}
            title={child.name}
            data-mini={id}
            onClick={(event) => actions.mini(id, event.currentTarget)}
          >
            <span>{child.name}</span>
            <span className={s.miniCount}>{model.headcount(id)}</span>
          </button>
        );
      })}
      {unit.childIds.length > MINI_MAX && (
        <button
          type="button"
          className={s.miniItem}
          style={{ animationDelay: `${90 + shown.length * 35}ms` }}
          data-mini={unit.id}
          onClick={(event) => actions.mini(unit.id, event.currentTarget)}
        >
          <span>{formatCount(unit.childIds.length, dict.allUnits, locale)}</span>
        </button>
      )}
    </div>
  );
}

/** The people of the unit (without the head, who has a card above) and its open positions. */
function StaffBox({
  node,
  model,
  content,
  staffTitle,
  selected,
  staffEverything,
  staffAnimate,
  actions,
  dict,
  modalDict,
  locale,
}: ChartProps & { node: ChartNode }) {
  const people = content.staff;
  const total = people.length + content.vacancies.length;
  const drawn = staffEverything ? total : Math.min(total, STAFF_CAP);
  const entries = [
    ...people.map((id) => ({ kind: "person" as const, id })),
    ...content.vacancies.map((vacancy) => ({ kind: "vacancy" as const, id: vacancy.id, vacancy })),
  ].slice(0, drawn);
  return (
    <div className={s.staff} style={place(node)} data-node="staff">
      <div className={s.staffHead}>
        <span className={s.staffTitle}>
          <Users aria-hidden="true" />
          <span>{staffTitle}</span>
        </span>
        <span className={s.pills}>
          {people.length > 0 && (
            <span className={s.pill} title={formatCount(people.length, dict.employees, locale)}>
              {people.length}
            </span>
          )}
          {content.vacancies.length > 0 && (
            <span
              className={cx(s.pill, s.pillBrand)}
              title={formatCount(content.vacancies.length, dict.vacancies, locale)}
            >
              {formatCount(content.vacancies.length, dict.vacancies, locale)}
            </span>
          )}
        </span>
      </div>
      <div className={s.staffGrid} style={{ gridTemplateColumns: `repeat(${node.cols}, ${STAFF_CARD_W}px)` }}>
        {entries.map((entry, i) => {
          const late = staffAnimate && i >= STAFF_CAP;
          const delay = late ? { animationDelay: `${60 + (i - STAFF_CAP) * 22}ms` } : undefined;
          if (entry.kind === "vacancy") {
            return (
              <div key={entry.id} className={cx(s.member, s.vacancy, late && s.memberNew)} style={delay}>
                <span className={s.vacancyIcon} aria-hidden="true">
                  <Briefcase />
                </span>
                <span className={s.memberText}>
                  <span className={s.vacancyLabel}>{dict.vacancy}</span>
                  <span className={s.memberName}>{entry.vacancy.position}</span>
                </span>
              </div>
            );
          }
          const person = model.person(entry.id);
          const away = awayText(person, modalDict, locale);
          return (
            <button
              key={entry.id}
              type="button"
              className={cx(s.member, late && s.memberNew, selected === `p:${person.id}` && s.selected)}
              style={delay}
              data-person={person.id}
              title={`${person.name} — ${person.position}${away ? ` · ${away}` : ""}`}
              onClick={() => actions.member(person.id)}
            >
              <Avatar person={person} size={40} away={away} />
              <span className={s.memberText}>
                <span className={s.memberName}>{person.name}</span>
                <span className={s.memberPosition}>{person.position}</span>
              </span>
            </button>
          );
        })}
      </div>
      {total > STAFF_CAP && (
        <button type="button" className={s.more} onClick={actions.more}>
          {staffEverything && node.shown === total ? dict.showLess : dict.showAll.replace("{n}", String(total))}
        </button>
      )}
    </div>
  );
}
