"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FolderPlus, PencilLine, Settings2, UserCog } from "lucide-react";
import { fill } from "@/lib/i18n/format";
import { langValue, withTranslation, type EditLang, type Translations } from "@/lib/i18n/content";
import { useI18n } from "@/components/i18n-provider";
import { LangTabs } from "@/components/admin/lang-tabs";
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
  useKbApi,
} from "@/components/kb/kb-client";

const EMPTY_SECTION: KbSectionDraft = {
  title: "",
  description: "",
  translations: {},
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
  descriptionTranslations,
  canEdit,
  canManageEditors,
  editors,
  departments,
  nextOrder,
}: {
  spaceId: string;
  /** In the reader's language (window titles). */
  spaceName: string;
  /** The Russian description and its translations, as stored. */
  description: string | null;
  descriptionTranslations: Translations;
  canEdit: boolean;
  canManageEditors: boolean;
  editors: PickedUser[];
  departments: KbDepartmentOption[];
  nextOrder: number;
}) {
  const t = useI18n().dict.kbEditor;
  const { editors: editorsLabel } = useI18n().dict.kb;
  const [open, setOpen] = useState<"section" | "description" | "editors" | null>(null);
  const close = () => setOpen(null);

  return (
    <>
      <div className="flex flex-wrap gap-2" data-kb-tools>
        {canEdit && (
          <button type="button" onClick={() => setOpen("section")} className={secondaryButton}>
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            {t.addSection}
          </button>
        )}
        {canEdit && (
          <button type="button" onClick={() => setOpen("description")} className={secondaryButton}>
            <PencilLine className="h-4 w-4" aria-hidden="true" />
            {t.description}
          </button>
        )}
        {canManageEditors && (
          <button type="button" onClick={() => setOpen("editors")} className={secondaryButton}>
            <UserCog className="h-4 w-4" aria-hidden="true" />
            {editorsLabel}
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
      {open === "description" && (
        <DescriptionDialog
          spaceId={spaceId}
          initial={description ?? ""}
          initialTranslations={descriptionTranslations}
          onClose={close}
        />
      )}
      {open === "editors" && (
        <EditorsDialog spaceId={spaceId} spaceName={spaceName} initial={editors} onClose={close} />
      )}
    </>
  );
}

function DescriptionDialog({
  spaceId,
  initial,
  initialTranslations,
  onClose,
}: {
  spaceId: string;
  initial: string;
  initialTranslations: Translations;
  onClose: () => void;
}) {
  const router = useRouter();
  const { t, send } = useKbApi();
  const [text, setText] = useState(initial);
  const [translations, setTranslations] = useState(initialTranslations);
  const [lang, setLang] = useState<EditLang>("ru");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await send("PATCH", `/api/kb/spaces/${spaceId}`, { description: text.trim() || null, translations });
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
    router.refresh();
  }

  return (
    <KbDialog title={t.descriptionTitle} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <LangTabs value={lang} onChange={setLang} translations={translations} fields={["description"]} />
        <label className="block">
          <span className={captionClass}>{t.descriptionCaption}</span>
          <textarea
            value={langValue(translations, lang, "description", text)}
            onChange={(event) =>
              lang === "ru"
                ? setText(event.target.value)
                : setTranslations(withTranslation(translations, lang, "description", event.target.value))
            }
            placeholder={lang === "ru" ? undefined : text}
            rows={3}
            maxLength={500}
            className={inputClass}
          />
        </label>
        {error && <p className={errorClass}>{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? t.saving : t.save}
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
  const { t, send } = useKbApi();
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
    <KbDialog title={fill(t.editorsTitle, { name: spaceName })} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <p className="text-sm text-gray-600">{t.editorsHint}</p>
        <UserPicker value={users} onChange={setUsers} />
        {error && <p className={errorClass}>{error}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? t.saving : t.save}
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
  /** The section as stored (Russian texts and their translations), for its settings window. */
  section: KbSectionDraft & { id: string };
  departments: KbDepartmentOption[];
}) {
  const router = useRouter();
  const { t, send } = useKbApi();
  const { locale } = useI18n();
  const [open, setOpen] = useState<"page" | "settings" | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The section's name in the reader's language for the window titles.
  const shownTitle = locale === "ru" ? section.title : section.translations[locale]?.title || section.title;

  async function createPage(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await send<{ id: string }>("POST", `/api/kb/sections/${section.id}/pages`, { title });
    if (result.error !== undefined || !result.data?.id) {
      setBusy(false);
      setError(result.error ?? t.createPageFailed);
      return;
    }
    router.push(`/kb/page/${result.data.id}/edit`);
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-3">
        <button type="button" onClick={() => setOpen("page")} className={`${linkButton} inline-flex items-center gap-1`}>
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
          {t.pageButton}
        </button>
        <button
          type="button"
          onClick={() => setOpen("settings")}
          className={`${linkButton} inline-flex items-center gap-1`}
          aria-label={fill(t.sectionSettings, { title: shownTitle })}
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          {t.sectionButton}
        </button>
      </div>

      {open === "page" && (
        <KbDialog title={fill(t.newPageTitle, { section: shownTitle })} onClose={() => setOpen(null)}>
          <form onSubmit={createPage} className="space-y-3">
            <label className="block">
              <span className={captionClass}>{t.pageName}</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                minLength={2}
                maxLength={200}
                required
                className={inputClass}
              />
            </label>
            <p className="text-xs text-gray-500">{t.newPageDraftHint}</p>
            {error && <p className={errorClass}>{error}</p>}
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? t.creating : t.createAndEdit}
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
