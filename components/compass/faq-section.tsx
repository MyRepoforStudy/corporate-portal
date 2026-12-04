"use client";

import { useState, type CSSProperties } from "react";

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

/** «Частые вопросы»: an answer glides open under its question, the "+" turns into a "×". */
export function FaqSection({ items, title, emptyText }: { items: FaqEntry[]; title: string; emptyText: string }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5">
      <h2 className="mb-3 font-medium text-gray-900">{title}</h2>
      {items.length === 0 && <p className="text-sm text-gray-500">{emptyText}</p>}
      <div className="divide-y divide-gray-100">
        {items.map((item, index) => {
          const isOpen = open.has(item.id);
          return (
            <div key={item.id} data-appear="" style={{ "--reveal-i": index } as CSSProperties} className="py-2.5">
              <button
                type="button"
                onClick={() => toggle(item.id)}
                aria-expanded={isOpen}
                aria-controls={`faq-answer-${item.id}`}
                className="flex w-full items-center justify-between gap-2 text-left text-sm font-medium text-gray-900"
              >
                {item.question}
                <span
                  aria-hidden="true"
                  className={`shrink-0 text-lg leading-none transition duration-300 ${
                    isOpen ? "rotate-45 text-brand-600" : "text-gray-400"
                  }`}
                >
                  +
                </span>
              </button>
              <div id={`faq-answer-${item.id}`} className="collapsible" data-open={isOpen}>
                <div>
                  <p className="pt-2 text-sm text-gray-600">{item.answer}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
