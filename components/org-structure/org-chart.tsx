"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Users } from "lucide-react";
import {
  buildLeaderRows,
  countEmployees,
  countVacancies,
  findNodePath,
  resolveHead,
  type DepartmentNode,
  type LeaderLayout,
  type VacancyWithPosition,
} from "@/lib/org-tree";
import { EmployeeCard } from "@/components/org-structure/employee-card";
import { VacancyCard } from "@/components/org-structure/vacancy-card";
import { OrgStructureSearch } from "@/components/org-structure/org-structure-search";
import { DepartmentIcon } from "@/components/org-structure/department-icon";
import { CountUp } from "@/components/ui/count-up";
import type { Dictionary, Locale } from "@/lib/i18n";

const ROOT_ID = "__root__";

function publishedChildren(node: DepartmentNode): DepartmentNode[] {
  return node.children.filter((child) => child.isPublished);
}

/** `delay`: when the numbers start counting up (ms) - after the card around them has appeared. */
function CountBadge({ node, delay = 0 }: { node: DepartmentNode; delay?: number }) {
  const employeeTotal = countEmployees(node);
  const vacancyTotal = countVacancies(node);
  return (
    <span className="flex items-center gap-2 text-xs text-gray-500">
      <span className="flex items-center gap-1">
        <Users className="h-3 w-3" aria-hidden="true" />
        <CountUp value={employeeTotal} delay={delay} />
      </span>
      {vacancyTotal > 0 && (
        <span className="flex items-center gap-1 text-brand-700 dark:text-brand-300">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-600" aria-hidden="true" />
          <CountUp value={vacancyTotal} delay={delay} />
        </span>
      )}
    </span>
  );
}

function RootBox({ node, delay }: { node: DepartmentNode; delay: number }) {
  const hasChildren = publishedChildren(node).length > 0;
  return (
    <div
      className="chart-node-enter relative flex min-w-[160px] flex-col items-center gap-1 rounded-xl border border-brand-700 bg-brand-600 px-5 py-3 text-center"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="truncate text-sm font-medium text-white">{node.name}</span>
      {hasChildren && (
        <ChevronDown
          className="absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border border-brand-700 bg-white p-0.5 text-brand-600"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

/** The current node's own card: a wide horizontal bar (icon, name, count in
 * one row) rather than the compact vertical cards used for its children -
 * it's alone at the top and can use the full width productively. The head is
 * not repeated here: their own card (with the photo) comes right below. */
function CurrentDeptBar({ node }: { node: DepartmentNode }) {
  return (
    <div className="chart-node-enter flex w-full items-center gap-4 rounded-lg border border-gray-200 border-l-4 border-l-brand-600 bg-white px-5 py-4 text-left">
      <DepartmentIcon department={node} size={52} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-gray-900">{node.name}</p>
      </div>
      <CountBadge node={node} delay={150} />
    </div>
  );
}

function DeptCard({
  node,
  onClick,
  delay,
}: {
  node: DepartmentNode;
  onClick: () => void;
  delay: number;
}) {
  const head = resolveHead(node);

  return (
    <button
      type="button"
      onClick={onClick}
      className="chart-node-enter group flex min-h-[9rem] w-full flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 border-t-[3px] border-t-brand-600 bg-white px-3 py-2.5 text-center transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
      style={{ animationDelay: `${delay}ms` }}
    >
      <DepartmentIcon department={node} size={40} />
      <div className="min-w-0 w-full">
        <p className="text-xs font-medium leading-snug text-gray-900">{node.name}</p>
        {head && <p className="truncate text-xs text-gray-500">{head.fullName}</p>}
      </div>
      <CountBadge node={node} delay={delay + 150} />
    </button>
  );
}

function TeamPill({
  node,
  onClick,
  delay = 0,
  layoutClass = "w-full",
}: {
  node: DepartmentNode;
  onClick: () => void;
  delay?: number;
  /** Sizing/placement inside the pill grid (a lone last pill is centered, see ChildrenGrid). */
  layoutClass?: string;
}) {
  const employeeTotal = countEmployees(node);
  return (
    <button
      type="button"
      onClick={onClick}
      title={node.name}
      style={{ animationDelay: `${delay}ms` }}
      className={`chart-pill-enter flex ${layoutClass} items-center justify-between gap-1.5 truncate rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs text-gray-600 transition hover:-translate-y-px hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 hover:shadow-sm dark:hover:bg-brand-900/30 dark:hover:text-brand-300`}
    >
      <span className="truncate">{node.name}</span>
      {employeeTotal > 0 && <span className="shrink-0 text-gray-500">{employeeTotal}</span>}
    </button>
  );
}

/** A block in a leader's row: a header card (icon, name, people) and its departments as pills below. */
function BlockColumn({ node, onOpen, delay }: { node: DepartmentNode; onOpen: (id: string) => void; delay: number }) {
  const head = resolveHead(node);
  const teams = publishedChildren(node);
  return (
    <div className="min-w-0 space-y-1.5">
      <button
        type="button"
        onClick={() => onOpen(node.id)}
        className="chart-node-enter flex w-full items-center gap-3 rounded-lg border border-gray-200 border-l-[3px] border-l-brand-600 bg-white px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
        style={{ animationDelay: `${delay}ms` }}
      >
        <DepartmentIcon department={node} size={36} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium leading-snug text-gray-900">{node.name}</span>
          {head && <span className="block truncate text-xs text-gray-500">{head.fullName}</span>}
        </span>
        <CountBadge node={node} delay={delay + 150} />
      </button>
      {teams.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-1.5">
          {teams.map((team, j) => (
            <TeamPill
              key={team.id}
              node={team}
              onClick={() => onOpen(team.id)}
              delay={delay + 120 + Math.min(j, 12) * 30}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The first page once blocks have curators (buildLeaderRows in lib/org-tree.ts): a row per leader - the
 * chairman, the deputies, the chief accountant... - with the blocks they oversee on the right. Rows enter one
 * after another from the top.
 */
function LeaderRows({
  layout,
  vacancies,
  locale,
  dict,
  highlightedEmployeeId,
  onOpen,
}: {
  layout: LeaderLayout;
  vacancies: VacancyWithPosition[];
  locale: Locale;
  dict: Dictionary["orgStructure"];
  highlightedEmployeeId: string | null;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="divide-y divide-gray-200">
      {layout.rows.map((row, i) => (
        <section
          key={row.leader.id}
          aria-label={row.leader.fullName}
          className="flex flex-col gap-4 py-6 first:pt-0 last:pb-0 lg:flex-row lg:items-start lg:gap-6"
        >
          <div className="chart-node-enter w-full shrink-0 lg:w-80" style={{ animationDelay: `${i * 90}ms` }}>
            <EmployeeCard
              employee={row.leader}
              locale={locale}
              dict={dict.employeeModal}
              highlighted={row.leader.id === highlightedEmployeeId}
            />
          </div>
          {row.blocks.length > 0 && (
            <div className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-x-5 gap-y-4">
              {row.blocks.map((block, j) => (
                <BlockColumn key={block.id} node={block} onOpen={onOpen} delay={i * 90 + 60 + j * 50} />
              ))}
            </div>
          )}
        </section>
      ))}

      {layout.others.length > 0 && (
        <section className="grid grid-cols-1 gap-2 py-6 last:pb-0 sm:grid-cols-2 lg:grid-cols-3">
          {layout.others.map((employee, i) => (
            <div
              key={employee.id}
              className="chart-node-enter"
              style={{ animationDelay: `${(layout.rows.length + i) * 90}ms` }}
            >
              <EmployeeCard
                employee={employee}
                locale={locale}
                dict={dict.employeeModal}
                highlighted={employee.id === highlightedEmployeeId}
              />
            </div>
          ))}
        </section>
      )}

      {vacancies.length > 0 && (
        <section className="py-6 last:pb-0">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">{dict.vacanciesTitle}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {vacancies.map((vacancy) => (
              <VacancyCard key={vacancy.id} vacancy={vacancy} label={dict.vacancyLabel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// useLayoutEffect warns when the component is rendered on the server.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The departments under the current node: equal-width columns (a card with its
 * team pills), wrapped into centered rows. Which columns share the first row is
 * measured in the browser, so the connector lines hang exactly on those cards
 * at any screen width; lower rows get no connectors (they would lead nowhere).
 * The entrance is staggered from the center outwards to keep it symmetric.
 */
function ChildrenGrid({ nodes, onOpen }: { nodes: DepartmentNode[]; onOpen: (id: string) => void }) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ columns: number; centers: number[] }>({ columns: 3, centers: [] });

  useIsomorphicLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const measure = () => {
      const items = Array.from(grid.querySelectorAll<HTMLElement>("[data-column]"));
      if (items.length === 0) return;
      const firstTop = items[0].offsetTop;
      const firstRow = items.filter((el) => Math.abs(el.offsetTop - firstTop) < 2);
      const next = {
        columns: firstRow.length,
        centers: firstRow.map((el) => Math.round(el.offsetLeft + el.offsetWidth / 2)),
      };
      setLayout((prev) =>
        prev.columns === next.columns &&
        prev.centers.length === next.centers.length &&
        prev.centers.every((c, i) => c === next.centers[i])
          ? prev
          : next
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [nodes.length]);

  const { columns, centers } = layout;
  const cardDelay = (index: number) => {
    const row = Math.floor(index / columns);
    const rowLength = Math.min(columns, nodes.length - row * columns);
    const fromCenter = Math.abs((index % columns) - (rowLength - 1) / 2);
    return 330 + row * 100 + fromCenter * 70;
  };

  return (
    <>
      <div className="chart-line-enter h-6 w-px bg-gray-300" />
      <div className="relative h-6 w-full" aria-hidden="true">
        {centers.length > 1 && (
          <div
            className="chart-bus-enter absolute top-0 h-px bg-gray-300"
            style={{ left: centers[0], width: centers[centers.length - 1] - centers[0], animationDelay: "120ms" }}
          />
        )}
        {centers.map((x, i) => (
          <div
            key={i}
            className="chart-line-enter absolute top-0 h-6 w-px bg-gray-300"
            style={{ left: x, animationDelay: `${230 + Math.abs(i - (centers.length - 1) / 2) * 45}ms` }}
          />
        ))}
      </div>

      <div ref={gridRef} className="relative flex w-full flex-wrap justify-center gap-x-8 gap-y-6">
        {nodes.map((child, i) => {
          const grandchildren = publishedChildren(child);
          const delay = cardDelay(i);
          return (
            <div key={child.id} data-column className="relative flex w-[360px] flex-col items-center gap-2.5">
              <div className="w-[230px]">
                <DeptCard node={child} onClick={() => onOpen(child.id)} delay={delay} />
              </div>
              {grandchildren.length > 0 && (
                <div className="grid w-[360px] grid-cols-2 gap-1.5">
                  {grandchildren.map((grandchild, j) => {
                    // An odd pill left alone in the last row sits in the middle under its card, not at the left.
                    const isLoneLast = grandchildren.length % 2 === 1 && j === grandchildren.length - 1;
                    const layoutClass = !isLoneLast
                      ? "w-full"
                      : grandchildren.length === 1
                        ? "col-span-2 w-[230px] justify-self-center"
                        : "col-span-2 w-[calc(50%_-_3px)] justify-self-center";
                    return (
                      <TeamPill
                        key={grandchild.id}
                        node={grandchild}
                        onClick={() => onOpen(grandchild.id)}
                        delay={delay + 170 + j * 40}
                        layoutClass={layoutClass}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function OrgChart({
  tree,
  currentId,
  locale,
  dict,
  highlightedEmployeeId = null,
}: {
  tree: DepartmentNode[];
  currentId: string | null;
  locale: Locale;
  dict: Dictionary["orgStructure"];
  highlightedEmployeeId?: string | null;
}) {
  const router = useRouter();

  function goTo(id: string | null, highlightEmployeeId?: string) {
    const base = id ? `/org-structure/${id}` : "/org-structure";
    router.push(highlightEmployeeId ? `${base}?highlight=${highlightEmployeeId}` : base);
  }

  useEffect(() => {
    if (!highlightedEmployeeId) return;
    document
      .getElementById(`org-employee-${highlightedEmployeeId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightedEmployeeId]);

  // With a single real top-level department, that department IS the top of
  // the chart - no need for a synthetic "BNK" wrapper level above it. Only
  // fall back to the wrapper if there's genuinely more than one root to list.
  const hasSingleRoot = tree.length === 1;
  const syntheticRoot: DepartmentNode = {
    id: ROOT_ID,
    name: "BNK",
    order: 0,
    isPublished: true,
    headEmployeeId: null,
    curatorEmployeeId: null,
    icon: null,
    employees: [],
    vacancies: [],
    children: tree,
  };
  const effectiveRoot = hasSingleRoot ? tree[0] : syntheticRoot;

  const path = currentId ? (findNodePath([effectiveRoot], currentId) ?? [effectiveRoot]) : [effectiveRoot];
  const currentNode = path[path.length - 1];
  const isSyntheticRoot = currentNode.id === ROOT_ID;
  const children = publishedChildren(currentNode);

  const head = isSyntheticRoot ? null : resolveHead(currentNode);
  const staff = isSyntheticRoot ? [] : currentNode.employees.filter((e) => e.id !== head?.id);
  // Three or more people under the head stand side by side, three to a row (e.g. the deputy chairmen of the
  // Board all on one level), in a wider block; a row that is not full is centered.
  const wideStaff = staff.length >= 3;
  // The first screen starts right with the chairman: no path line and no "Правление" bar above him (both only
  // repeated the name of the top department); inside a department both are back.
  const atTop = path.length === 1 && !isSyntheticRoot;
  // Once an admin has given blocks their curators, the first page is a row per leader (as on the bank's own
  // diagram); until then it keeps the tree look below. Pages of departments are the same either way.
  const leaderLayout = atTop ? buildLeaderRows(currentNode) : null;

  return (
    <div className="space-y-6">
      <OrgStructureSearch onSelect={goTo} dict={dict} />

      {path.length > 1 && (
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {path.map((node, i) => (
            <span key={node.id} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-gray-300" aria-hidden="true" />}
              {i === path.length - 1 ? (
                <span className="font-medium text-gray-900">{node.name}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo(node.id === effectiveRoot.id ? null : node.id)}
                  className="text-gray-500 hover:text-brand-700 hover:underline dark:hover:text-brand-300"
                >
                  {node.name}
                </button>
              )}
            </span>
          ))}
        </nav>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-8">
        {leaderLayout ? (
          <LeaderRows
            key={currentNode.id}
            layout={leaderLayout}
            vacancies={currentNode.vacancies}
            locale={locale}
            dict={dict}
            highlightedEmployeeId={highlightedEmployeeId}
            onOpen={(id) => goTo(id)}
          />
        ) : (
          <div key={currentNode.id} className="flex min-w-fit flex-col items-center">
            {!atTop && (
              <div className="w-full max-w-2xl">
                {isSyntheticRoot ? (
                  <RootBox node={currentNode} delay={0} />
                ) : (
                  <CurrentDeptBar node={currentNode} />
                )}
              </div>
            )}

            {head && (
              <div className={`w-full max-w-2xl ${atTop ? "" : "mt-4"}`}>
                {!atTop && (
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">{dict.headLabel}</p>
                )}
                <EmployeeCard
                  employee={head}
                  locale={locale}
                  dict={dict.employeeModal}
                  highlighted={head.id === highlightedEmployeeId}
                />
              </div>
            )}

            {(staff.length > 0 || currentNode.vacancies.length > 0) && (
              <div className={`mt-6 w-full ${wideStaff ? "max-w-5xl" : "max-w-2xl"} space-y-4 border-t border-gray-200 pt-6`}>
                {staff.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-2">
                    {staff.map((employee) => (
                      <div
                        key={employee.id}
                        className={`w-full sm:w-[calc(50%_-_0.25rem)] ${wideStaff ? "lg:w-[calc((100%_-_1rem)/3)]" : ""}`}
                      >
                        <EmployeeCard
                          employee={employee}
                          locale={locale}
                          dict={dict.employeeModal}
                          highlighted={employee.id === highlightedEmployeeId}
                        />
                      </div>
                    ))}
                  </div>
                )}
                {currentNode.vacancies.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">
                      {dict.vacanciesTitle}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {currentNode.vacancies.map((vacancy) => (
                        <VacancyCard key={vacancy.id} vacancy={vacancy} label={dict.vacancyLabel} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {children.length > 0 && <ChildrenGrid nodes={children} onOpen={(id) => goTo(id)} />}
          </div>
        )}
      </div>
    </div>
  );
}
