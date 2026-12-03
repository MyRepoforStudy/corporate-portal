"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Briefcase,
  Check,
  ChevronRight,
  Clock,
  Copy,
  LocateFixed,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { formatCount, formatDateLong, formatTenure, pluralWord } from "@/lib/i18n/format";
import { tenureSince } from "@/lib/tenure";
import { shortName, type EntityKey, type OrgLevel, type OrgModel, type OrgPerson } from "@/lib/org-explorer";
import { ClickablePhoto } from "@/components/ui/photo-lightbox";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { ABSENCE_LOOK } from "@/components/org-structure/absence-look";
import { Avatar, awayText, cx, type ExplorerDict, type ModalDict } from "./org-explorer-chart";
import s from "./org-explorer.module.css";

export interface PanelActions {
  /** Show a person or a unit: select it and go to the level that has its card. */
  go(key: EntityKey): void;
  /** Go to a level (the top screen, a leader with their blocks). */
  level(level: OrgLevel, select?: EntityKey): void;
}

interface PanelProps {
  model: OrgModel;
  entity: EntityKey;
  actions: PanelActions;
  locale: Locale;
  dict: ExplorerDict;
  modalDict: ModalDict;
  /** The hidden copy that measures the width the content asks for: nothing in it reacts. */
  probe?: boolean;
}

/** What the side panel shows for the selected card. */
export function PanelContent(props: PanelProps) {
  return props.entity.startsWith("p:") ? (
    <PersonPanel {...props} person={props.model.person(props.entity.slice(2))} />
  ) : (
    <UnitPanel {...props} unitId={props.entity.slice(2)} />
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={s.section}>
    <h3>{title}</h3>
    {children}
  </section>
);

/** A row of facts. `nowrap`: a single line, measured for the width of the panel (an e-mail, a phone). */
const Fact = ({
  icon,
  label,
  nowrap = false,
  children,
}: {
  icon: ReactNode;
  label: string;
  nowrap?: boolean;
  children: ReactNode;
}) => (
  <div className={s.fact}>
    <span className={s.factKey}>
      {icon}
      {label}
    </span>
    <span className={cx(s.factValue, nowrap && s.nowrap)} data-nw={nowrap || undefined}>
      {children}
    </span>
  </div>
);

const NotSet = ({ children }: { children: ReactNode }) => <span className={s.notSet}>{children}</span>;

function PersonRow({ person, onClick }: { person: OrgPerson; onClick: () => void }) {
  return (
    <button type="button" className={s.row} onClick={onClick}>
      <Avatar person={person} size={38} />
      <span className={s.rowText}>
        <span className={s.rowName}>{person.name}</span>
        <span className={s.rowSub}>{person.position}</span>
      </span>
      <ChevronRight className={s.chevron} aria-hidden="true" />
    </button>
  );
}

function UnitRow({ model, unitId, onClick, locale, dict }: { model: OrgModel; unitId: string; onClick: () => void; locale: Locale; dict: ExplorerDict }) {
  const people = model.headcount(unitId);
  return (
    <button type="button" className={cx(s.row, s.unitRow)} onClick={onClick}>
      <span className={s.dot} aria-hidden="true" />
      <span className={cx(s.rowText, s.nowrap)} data-nw>
        {model.unit(unitId).name}
      </span>
      <span className={s.rowCount}>{formatCount(people, dict.employees, locale)}</span>
    </button>
  );
}

function CopyButton({ value, dict }: { value: string; dict: ExplorerDict }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = () => {
    const done = (next: "copied" | "failed") => {
      setState(next);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setState("idle"), 1500);
    };
    (navigator.clipboard ? navigator.clipboard.writeText(value) : Promise.reject()).then(
      () => done("copied"),
      () => done("failed")
    );
  };
  return (
    <button type="button" className={cx(s.btn, s.btnSm)} onClick={copy}>
      {state === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">
        {state === "copied" ? dict.copied : state === "failed" ? dict.copyFailed : dict.copyEmail}
      </span>
    </button>
  );
}

function PersonPanel({ model, person, actions, locale, dict, modalDict, probe }: PanelProps & { person: OrgPerson }) {
  const [photoOpen, setPhotoOpen] = useState(false);
  const unit = model.unit(person.unitId);
  const atTop = unit.id === model.root.id;
  const trail = atTop ? [] : model.trail(unit.id).map((id) => model.unit(id).name);
  const managerId = model.managerOf(person.id);
  const subordinates = model.subordinates(person.id);
  const led = model.ledUnits(person.id);
  const away = awayText(person, modalDict, locale);
  const look = person.absence ? ABSENCE_LOOK[person.absence.type] : null;
  const AwayIcon = look?.icon;
  const tenure = person.hireDate ? tenureSince(person.hireDate) : null;
  const workplace = [
    person.location,
    person.workplace &&
      [
        person.workplace.building,
        `${modalDict.floor} ${person.workplace.floor}`,
        person.workplace.room,
        `${modalDict.desk} ${person.workplace.desk}`,
      ]
        .filter(Boolean)
        .join(", "),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div className={s.personTop}>
        {person.photoUrl && !probe ? (
          <ClickablePhoto
            src={person.photoUrl}
            size={72}
            className={s.avatarRing}
            isOpen={photoOpen}
            onOpen={() => setPhotoOpen(true)}
            onClose={() => setPhotoOpen(false)}
            openLabel={modalDict.openPhoto}
            closeLabel={modalDict.close}
          />
        ) : (
          <Avatar person={person} size={72} ring />
        )}
        <div style={{ minWidth: 0 }}>
          <div className={s.bigName}>{person.name}</div>
          <div className={s.bigPosition}>{person.position}</div>
          {away && look && AwayIcon && (
            <span className={cx(s.chip, look.badge)}>
              <AwayIcon aria-hidden="true" />
              {away}
            </span>
          )}
        </div>
      </div>

      {(person.email || person.phone) && (
        <div className={s.actions}>
          {person.email && (
            <a className={cx(s.btn, s.btnSm)} href={`mailto:${person.email}`}>
              <Mail aria-hidden="true" />
              {dict.write}
            </a>
          )}
          {person.phone && (
            <a className={cx(s.btn, s.btnSm)} href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>
              <Phone aria-hidden="true" />
              {dict.call}
            </a>
          )}
          {person.email && <CopyButton value={person.email} dict={dict} />}
        </div>
      )}

      <Section title={dict.contacts}>
        <div className={s.facts}>
          <Fact icon={<Phone aria-hidden="true" />} label={dict.phone} nowrap>
            {person.phone ?? <NotSet>{dict.phoneNotSet}</NotSet>}
          </Fact>
          <Fact icon={<Mail aria-hidden="true" />} label={dict.email} nowrap>
            {person.email ? <a href={`mailto:${person.email}`}>{person.email}</a> : <NotSet>{dict.emailNotSet}</NotSet>}
          </Fact>
          <Fact icon={<MapPin aria-hidden="true" />} label={dict.workplace}>
            {workplace || <NotSet>{dict.workplaceNotSet}</NotSet>}
          </Fact>
        </div>
      </Section>

      <Section title={dict.unit}>
        <button
          type="button"
          className={s.row}
          onClick={() => (atTop ? actions.level({ t: "root" }) : actions.go(`d:${unit.id}`))}
        >
          <DepartmentIcon department={unit} size={30} />
          <span className={s.rowText}>
            <span className={cx(s.rowName, s.nowrap)} data-nw>
              {unit.name}
            </span>
            {trail.length > 0 && (
              <span className={cx(s.rowSub, s.nowrap)} data-nw>
                {trail.join(" › ")}
              </span>
            )}
          </span>
          <ChevronRight className={s.chevron} aria-hidden="true" />
        </button>
      </Section>

      {managerId && (
        <Section title={dict.manager}>
          <PersonRow person={model.person(managerId)} onClick={() => actions.go(`p:${managerId}`)} />
        </Section>
      )}

      {subordinates > 0 && (
        <Section title={dict.subordinates}>
          {led.length > 0 ? (
            <>
              <div className={cx(s.metrics, s.metrics2)}>
                <div className={s.metric}>
                  <b>{subordinates}</b>
                  <span>{pluralWord(subordinates, dict.employeesWord, locale)}</span>
                </div>
                <div className={s.metric}>
                  <b>{led.length}</b>
                  <span>{pluralWord(led.length, dict.directUnitsWord, locale)}</span>
                </div>
              </div>
              {led.map((id) => (
                <UnitRow key={id} model={model} unitId={id} onClick={() => actions.go(`d:${id}`)} locale={locale} dict={dict} />
              ))}
            </>
          ) : (
            <p className={s.text}>{formatCount(subordinates, dict.inUnit, locale)}</p>
          )}
        </Section>
      )}

      {(tenure || person.area || person.bio) && (
        <Section title={dict.more}>
          <div className={s.facts}>
            {tenure && person.hireDate && (
              <Fact icon={<Clock aria-hidden="true" />} label={dict.tenure}>
                {formatTenure(tenure.years, tenure.months, locale)}
                <small>{dict.since.replace("{date}", formatDateLong(person.hireDate, locale, true))}</small>
              </Fact>
            )}
            {person.area && (
              <Fact icon={<Briefcase aria-hidden="true" />} label={dict.area}>
                {person.area}
              </Fact>
            )}
          </div>
          {person.bio && (
            <p className={s.text} style={{ marginTop: 12 }}>
              {person.bio}
            </p>
          )}
        </Section>
      )}

      <button type="button" className={cx(s.btn, s.wide)} onClick={() => actions.go(`p:${person.id}`)}>
        <LocateFixed aria-hidden="true" />
        {dict.showInChart}
      </button>
    </>
  );
}

function UnitPanel({ model, unitId, actions, locale, dict }: PanelProps & { unitId: string }) {
  const unit = model.unit(unitId);
  const isTop = unit.id === model.root.id;
  const trail = isTop ? [] : model.trail(unit.id);
  const parentIsTop = !isTop && unit.parentId === model.root.id;
  const curatorId = isTop ? null : model.curatorOf(unit.id);
  const people = model.headcount(unit.id);
  const subUnits = model.descendants(unit.id);
  const vacancies = model.vacanciesUnder(unit.id);
  const head = unit.headId ? model.person(unit.headId) : null;
  const goToCurator = () => {
    if (curatorId && model.isLeader(curatorId)) actions.level({ t: "leader", id: curatorId }, `p:${curatorId}`);
    else actions.level({ t: "root" });
  };

  return (
    <>
      <div className={s.unitTop}>
        <DepartmentIcon department={unit} size={48} />
        <div style={{ minWidth: 0 }}>
          <div className={s.bigName}>{unit.name}</div>
          {trail.length > 0 ? (
            <div className={s.unitPath}>
              {trail.map((id, i) => (
                <span key={id}>
                  {i > 0 && " › "}
                  <button type="button" className={s.pathLink} onClick={() => actions.go(`d:${id}`)}>
                    {model.unit(id).name}
                  </button>
                </span>
              ))}
            </div>
          ) : (
            curatorId && (
              <div className={s.unitPath}>{dict.curatedBy.replace("{name}", shortName(model.person(curatorId).name))}</div>
            )
          )}
        </div>
      </div>

      <div className={s.metrics}>
        <div className={s.metric}>
          <b>{people}</b>
          <span>{pluralWord(people, dict.employeesWord, locale)}</span>
        </div>
        <div className={s.metric}>
          <b>{subUnits}</b>
          <span>{pluralWord(subUnits, dict.unitsWord, locale)}</span>
        </div>
        <div className={s.metric}>
          <b>{vacancies.length}</b>
          <span>{pluralWord(vacancies.length, dict.vacanciesWord, locale)}</span>
        </div>
      </div>

      <Section title={dict.head}>
        {head ? (
          <PersonRow person={head} onClick={() => actions.go(`p:${head.id}`)} />
        ) : (
          <p className={s.text}>
            <NotSet>{dict.noHead}</NotSet>
          </p>
        )}
      </Section>

      <Section title={dict.functions}>
        <p className={s.text}>{unit.description ?? <NotSet>{dict.functionsEmpty}</NotSet>}</p>
      </Section>

      <Section title={dict.directions}>
        {unit.directions.length > 0 ? (
          <ul className={s.directions}>
            {unit.directions.map((line, i) => (
              <li key={i}>
                <Check aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.text}>
            <NotSet>{dict.directionsEmpty}</NotSet>
          </p>
        )}
      </Section>

      <Section title={dict.contacts}>
        {unit.phone || unit.email || unit.location ? (
          <div className={s.facts}>
            {unit.phone && (
              <Fact icon={<Phone aria-hidden="true" />} label={dict.reception} nowrap>
                <a href={`tel:${unit.phone.replace(/[^\d+]/g, "")}`}>{unit.phone}</a>
              </Fact>
            )}
            {unit.email && (
              <Fact icon={<Mail aria-hidden="true" />} label={dict.email} nowrap>
                <a href={`mailto:${unit.email}`}>{unit.email}</a>
              </Fact>
            )}
            {unit.location && (
              <Fact icon={<MapPin aria-hidden="true" />} label={dict.location}>
                {unit.location}
              </Fact>
            )}
          </div>
        ) : (
          <p className={s.text}>
            <NotSet>{dict.contactsEmpty}</NotSet>
          </p>
        )}
      </Section>

      {!isTop && unit.parentId && (
        <Section title={dict.parent}>
          {parentIsTop ? (
            <button type="button" className={s.row} onClick={goToCurator}>
              <DepartmentIcon department={model.root} size={30} />
              <span className={s.rowText}>
                <span className={cx(s.rowName, s.nowrap)} data-nw>
                  {model.root.name}
                </span>
                {curatorId && (
                  <span className={cx(s.rowSub, s.nowrap)} data-nw>
                    {dict.curatedBy.replace("{name}", model.person(curatorId).name)}
                  </span>
                )}
              </span>
              <ChevronRight className={s.chevron} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className={s.row} onClick={() => actions.go(`d:${unit.parentId}`)}>
              <DepartmentIcon department={model.unit(unit.parentId)} size={30} />
              <span className={cx(s.rowText, s.rowName, s.nowrap)} data-nw>
                {model.unit(unit.parentId).name}
              </span>
              <ChevronRight className={s.chevron} aria-hidden="true" />
            </button>
          )}
        </Section>
      )}

      {unit.childIds.length > 0 && (
        <Section title={dict.composition.replace("{n}", String(unit.childIds.length))}>
          {unit.childIds.map((id) => (
            <UnitRow key={id} model={model} unitId={id} onClick={() => actions.go(`d:${id}`)} locale={locale} dict={dict} />
          ))}
        </Section>
      )}

      {vacancies.length > 0 && (
        <Section title={dict.openVacancies}>
          <div className={s.vacancyList}>
            {vacancies.map(({ vacancy, unitId: where }) => (
              <div key={vacancy.id} className={s.vacancyItem}>
                <Briefcase aria-hidden="true" />
                <span>
                  {vacancy.position}
                  {where !== unit.id && <small>{model.unit(where).name}</small>}
                  {vacancy.note && <small>{vacancy.note}</small>}
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <button type="button" className={cx(s.btn, s.btnPrimary, s.wide)} onClick={() => actions.go(`d:${unit.id}`)}>
        <LocateFixed aria-hidden="true" />
        {dict.showInChart}
      </button>
    </>
  );
}
