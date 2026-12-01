"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { ChevronDown, Lightbulb, LogOut, ShieldCheck, User } from "lucide-react";
import { useOpenSuggestion } from "@/components/layout/suggestion-button";
import { useDismiss } from "@/lib/hooks/use-dismiss";

export function ProfileMenu({
  name,
  departmentName,
  photoUrl,
  profileLabel,
  adminLabel,
  suggestLabel,
  signOutLabel,
}: {
  name: string;
  departmentName: string | null;
  photoUrl: string | null;
  profileLabel: string;
  /** "Админ-панель" for ADMIN and HR, null for everybody else. Only in the menu on phones - wider screens have it in the header. */
  adminLabel: string | null;
  /** "Предложить улучшение": only in the menu on phones - wider screens have the lightbulb in the header. */
  suggestLabel: string;
  signOutLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const openSuggestion = useOpenSuggestion();
  const [isOpen, setIsOpen] = useState(false);

  // A click outside or Escape closes the menu.
  useDismiss(isOpen, () => setIsOpen(false), containerRef, triggerRef);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="flex items-center gap-2 rounded-full px-1.5 py-1 transition hover:bg-gray-50"
      >
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" className="h-8 w-8 rounded-full border border-gray-200 object-cover" />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-xs font-medium text-gray-500">
            {(name || "?").charAt(0)}
          </div>
        )}
        {/* From lg up, one line each (a long department name ends in "…"): narrower headers have no room for it
            next to the search and the buttons. The open menu shows both in full. */}
        <span className="hidden max-w-[12rem] text-left leading-tight lg:block">
          <span className="block truncate text-sm text-gray-700">{name}</span>
          {departmentName && (
            <span className="block truncate text-xs text-gray-500" title={departmentName}>
              {departmentName}
            </span>
          )}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-gray-400 transition ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="popover-enter absolute right-0 top-full z-30 mt-1 w-64 origin-top-right overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
          {(name || departmentName) && (
            <div className="border-b border-gray-100 px-3 py-2.5">
              {name && <p className="break-words text-sm font-medium text-gray-900">{name}</p>}
              {departmentName && <p className="mt-0.5 break-words text-xs text-gray-500">{departmentName}</p>}
            </div>
          )}
          <Link
            href="/profile"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <User className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
            {profileLabel}
          </Link>
          {adminLabel && (
            <Link
              href="/admin"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 sm:hidden"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
              {adminLabel}
            </Link>
          )}
          {openSuggestion && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                openSuggestion();
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 sm:hidden"
            >
              <Lightbulb className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
              {suggestLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
          >
            <LogOut className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
            {signOutLabel}
          </button>
        </div>
      )}
    </div>
  );
}
