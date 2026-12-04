"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FolderPlus, PencilLine, Settings2, UserCog } from "lucide-react";
import { KbDialog } from "@/components/kb/kb-dialog";
import { KbSectionDialog, type KbDepartmentOption, type KbSectionDraft } from "@/components/kb/kb-section-dialog";
import { UserPicker, type PickedUser } from "@/components/kb/user-picker";
import {
  captionClass,
  errorClass,
  inputClass,
  linkButton,
  primaryButton,
  secondaryButton,
  send,
} from "@/components/kb/kb-client";

const EMPTY_SECTION: KbSectionDraft = {
  title: "",
  description: "",
  order: 0,
  access: "DEPARTMENT",
  departmentIds: [],
  users: [],
};

/** The buttons under the name of a space: a new section, the description, the editors. */
export function KbSpaceTools({
  spaceId,
  spaceName,
  description,
  canEdit,
  canManageEditors,
  editors,
  departments,
  nextOrder,
}: {
  spaceId: string;
  spaceName: string;
  description: string | null;
  canEdit: boolean;
  canManageEditors: boolean;
  editors: PickedUser[];
  departments: KbDepartmentOption[];
  nextOrder: number;
}) {
  const [open, setOpen] = useState<"section" | "description" | "editors" | null>(null);
  const close = () => setOpen(null);

  return (
    <>
      <div className="flex flex-wrap gap-2" data-kb-tools>
        {canEdit && (
          <button type="button" onClick={() => setOpen("section")} className={secondaryButton}>
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            Добавить раздел
          </button>
        )}
        {canEdit && (
          <button type="button" onClick={() => setOpen("description")} className={secondaryButton}>
            <PencilLine className="h-4 w-4" aria-hidden="true" />
            Описание
          </button>
        )}
        {canManageEditors && (
          <button type="button" onClick={() => setOpen("editors")} className={secondaryButton}>
            <UserCog className="h-4 w-4" aria-hidden="true" />
            Редакторы
          </button>
        )}
      </div>

      {open === "section" && (
        <KbSectionDialog
          spaceId={spaceId}
          spaceName={spaceName}
          initial={{ ...EMPTY_SECTION, order: nextOrder }}
          departments={departments}
          onClose={close}
        />
      )}
      {open === "description" && <DescriptionDialog spaceId={spaceId} initial={description ?? ""} onClose={close} />}
      {open === "editors" && (
        <EditorsDialog spaceId={spaceId} spaceName={spaceName} initial={editors} onClose={close} />
      )}
    </>
  );
}

function DescriptionDialog({ spaceId, initial, onClose }: { spaceId: string; initial: string; onClose: () => void }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await send("PATCH", `/api/kb/spaces/${spaceId}`, { description: text.trim() || null });
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
    router.refresh();
  }

  return (
    <KbDialog title="Описание пространства" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <label className="block">
          <span className={captionClass}>Что здесь хранится — строка-две под названием</span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={3}
            maxLength={500}
            className={inputClass}
          />
        </label>
        {error && <p className={errorClass}>{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Сохранение..." : "Сохранить"}
        </button>
      </form>
    </KbDialog>
  );
}

export function EditorsDialog({
  spaceId,
  spaceName,
  initial,
  onClose,
  onSaved,
}: {
  spaceId: string;
  spaceName: string;
  initial: PickedUser[];
  onClose: () => void;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [users, setUsers] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await send("PUT", `/api/kb/spaces/${spaceId}/editors`, { userIds: users.map((user) => user.id) });
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
    onSaved?.();
    router.refresh();
  }

  return (
    <KbDialog title={`Редакторы — ${spaceName}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <p className="text-sm text-gray-600">
          Редакторы пишут и меняют страницы, разделы и доступ к ним и видят все разделы пространства, в том числе
          закрытые. Руководители подразделения могут это всегда.
        </p>
        <UserPicker value={users} onChange={setUsers} />
        {error && <p className={errorClass}>{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Сохранение..." : "Сохранить"}
        </button>
      </form>
    </KbDialog>
  );
}

/** The buttons of one section for its editors: a new page, the section's settings. */
export function KbSectionActions({
  spaceId,
  spaceName,
  section,
  departments,
}: {
  spaceId: string;
  spaceName: string;
  section: KbSectionDraft & { id: string };
  departments: KbDepartmentOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<"page" | "settings" | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function createPage(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await send<{ id: string }>("POST", `/api/kb/sections/${section.id}/pages`, { title });
    if (result.error !== undefined || !result.data?.id) {
      setBusy(false);
      setError(result.error ?? "Не удалось создать страницу");
      return;
    }
    router.push(`/kb/page/${result.data.id}/edit`);
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-3">
        <button type="button" onClick={() => setOpen("page")} className={`${linkButton} inline-flex items-center gap-1`}>
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
          Страница
        </button>
        <button
          type="button"
          onClick={() => setOpen("settings")}
          className={`${linkButton} inline-flex items-center gap-1`}
          aria-label={`Настроить раздел «${section.title}»`}
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          Раздел
        </button>
      </div>

      {open === "page" && (
        <KbDialog title={`Новая страница — ${section.title}`} onClose={() => setOpen(null)}>
          <form onSubmit={createPage} className="space-y-3">
            <label className="block">
              <span className={captionClass}>Название страницы</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                minLength={2}
                maxLength={200}
                required
                className={inputClass}
              />
            </label>
            <p className="text-xs text-gray-500">Страница появится черновиком: её видят только редакторы, пока вы её не опубликуете.</p>
            {error && <p className={errorClass}>{error}</p>}
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Создание..." : "Создать и открыть редактор"}
            </button>
          </form>
        </KbDialog>
      )}
      {open === "settings" && (
        <KbSectionDialog
          spaceId={spaceId}
          spaceName={spaceName}
          initial={section}
          departments={departments}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
