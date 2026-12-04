import type { CSSProperties, ReactNode } from "react";

/**
 * Text of "О нас" in a small Markdown subset - what HR types in the admin and
 * what the Welcome Book needs:
 *   ## Подзаголовок      - список (также "* " и "• ")      1. нумерованный список
 *   > выноска            | таблица | со строкой |---| после шапки      **жирный**   [текст](ссылка)
 *   ![подпись](/uploads/фото.jpg)   - фото, загруженное в портал (кнопка «Вставить фото» в админке)
 * Everything is rendered as React elements (no raw HTML is ever inserted), a link
 * is only made clickable for http(s), mailto, tel or a path on this site, and a
 * photo is only shown when it comes from this portal's own uploads (nothing is
 * requested from outside: an internal page must not let anyone track its readers).
 *
 * Photos: a photo on a line of its own that opens the text goes to the right of the
 * text, like on the slides of the book; several photos on one line make a row;
 * a photo inside a table cell is a small portrait (a list of people).
 *
 * `variant="book"` (the «О нас» page and the preview in the admin): bigger text, and two kinds of tables get
 * their own look - two columns with a year in every first cell become a timeline, and a table with one photo in
 * every row becomes cards of people (photo, then the other cells: the first one is the name). The markup carries
 * data-timeline / data-people attributes: the page animates them (components/about/about-book.module.css).
 */

type Photo = { alt: string; src: string };

type Block =
  | { type: "heading"; text: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "bullets"; items: string[] }
  | { type: "numbers"; items: string[] }
  | { type: "quote"; lines: string[] }
  | { type: "images"; items: Photo[] }
  | { type: "table"; header: string[] | null; rows: string[][] };

const BULLET = /^\s*(?:[-*•])\s+(.*)$/;
const NUMBER = /^\s*\d+[.)]\s+(.*)$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const IMAGE = /!\[([^\]\n]*)\]\(([^)\s]+)\)/g;
const IMAGES_ONLY = /^(?:\s*!\[[^\]\n]*\]\([^)\s]+\))+\s*$/;

function splitCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const heading = /^#{2,3}\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({ type: "heading", text: heading[1].trim() });
      i += 1;
      continue;
    }

    if (BULLET.test(line)) {
      const items: string[] = [];
      while (i < lines.length && BULLET.test(lines[i])) {
        items.push(BULLET.exec(lines[i])![1].trim());
        i += 1;
      }
      blocks.push({ type: "bullets", items });
      continue;
    }

    if (NUMBER.test(line)) {
      const items: string[] = [];
      while (i < lines.length && NUMBER.test(lines[i])) {
        items.push(NUMBER.exec(lines[i])![1].trim());
        i += 1;
      }
      blocks.push({ type: "numbers", items });
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "quote", lines: quote });
      continue;
    }

    if (/^\s*\|/.test(line)) {
      const tableLines: string[] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        tableLines.push(lines[i]);
        i += 1;
      }
      const hasHeader = tableLines.length > 1 && TABLE_SEPARATOR.test(tableLines[1]);
      const body = hasHeader ? tableLines.slice(2) : tableLines;
      blocks.push({
        type: "table",
        header: hasHeader ? splitCells(tableLines[0]) : null,
        rows: body.filter((row) => !TABLE_SEPARATOR.test(row)).map(splitCells),
      });
      continue;
    }

    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^#{2,3}\s/.test(lines[i]) &&
      !BULLET.test(lines[i]) &&
      !NUMBER.test(lines[i]) &&
      !/^\s*[>|]/.test(lines[i])
    ) {
      paragraph.push(lines[i].trim());
      i += 1;
    }

    const joined = paragraph.join(" ");
    if (IMAGES_ONLY.test(joined)) {
      blocks.push({ type: "images", items: [...joined.matchAll(IMAGE)].map((m) => ({ alt: m[1].trim(), src: m[2] })) });
    } else {
      blocks.push({ type: "paragraph", lines: paragraph });
    }
  }

  return blocks;
}

/** http(s), mailto, tel or a path on this site; anything else (javascript:, data:, ...) is not a link. */
export function safeHref(url: string): string | null {
  const href = url.trim();
  if (/^(https?:|mailto:|tel:)/i.test(href)) return href;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  return null;
}

/**
 * Only a picture uploaded to this portal: /uploads/<name>.<image extension>, or a picture of a knowledge-base page,
 * /api/kb/files/<id> (served only to those who may read that page). No other source is ever requested.
 */
export function safeImageSrc(url: string): string | null {
  const src = url.trim();
  if (/^\/uploads\/[A-Za-z0-9._-]+\.(?:png|jpe?g|webp|gif)$/i.test(src)) return src;
  return /^\/api\/kb\/files\/[a-z0-9]{8,40}$/.test(src) ? src : null;
}

function Picture({ src, alt, className }: { src: string; alt: string; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={className} />;
}

const INLINE = /(!\[[^\]\n]*\]\([^)\s]+\)|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\s]+\))/g;

/** `inCell`: a photo in a table cell is a small portrait; elsewhere inside a line it is a small inline picture. */
function renderInline(text: string, inCell = false): ReactNode[] {
  return text.split(INLINE).map((part, index) => {
    const image = /^!\[([^\]\n]*)\]\(([^)\s]+)\)$/.exec(part);
    if (image) {
      const src = safeImageSrc(image[2]);
      if (!src) return null;
      return (
        <Picture
          key={index}
          src={src}
          alt={image[1]}
          className={inCell ? "h-20 w-16 rounded-md object-cover object-top" : "inline-block max-h-40 rounded-md align-middle"}
        />
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index} className="font-semibold text-gray-900">{part.slice(2, -2)}</strong>;
    }
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const href = safeHref(link[2]);
      if (!href) return link[1];
      const external = /^https?:/i.test(href);
      return (
        <a
          key={index}
          href={href}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="text-brand-700 underline hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
        >
          {link[1]}
        </a>
      );
    }
    return part;
  });
}

function renderLines(lines: string[]): ReactNode[] {
  return lines.flatMap((line, index) => (index === 0 ? [renderInline(line)] : [<br key={`br${index}`} />, renderInline(line)]));
}

type TableBlock = Extract<Block, { type: "table" }>;

/** A cell that is only a year or a span of years: "2008", "2008 г.", "2010–2012". */
const YEAR_CELL = /^\s*(?:19|20)\d{2}(?:\s*[–—-]\s*(?:(?:19|20)\d{2}|\d{2}))?\s*(?:гг?\.?|год|жыл|년)?\s*$/i;
const PHOTO_CELL = /^\s*!\[([^\]\n]*)\]\(([^)\s]+)\)\s*$/;

/** Two columns, a year in every first cell (the header, if any, is left out): the history of the bank. */
function asTimeline(block: TableBlock): { date: string; text: string }[] | null {
  if (block.rows.length < 2 || (block.header && block.header.length !== 2)) return null;
  if (!block.rows.every((row) => row.length === 2 && YEAR_CELL.test(row[0]) && row[1].trim() !== "")) return null;
  return block.rows.map((row) => ({ date: row[0].trim(), text: row[1] }));
}

/** Exactly one photo in every row and some text next to it: a list of people (the header, if any, is left out). */
function asPeople(block: TableBlock): { photo: Photo; cells: string[] }[] | null {
  if (block.rows.length < 2) return null;
  const people: { photo: Photo; cells: string[] }[] = [];
  for (const row of block.rows) {
    const photos = row.map((cell) => PHOTO_CELL.exec(cell)).filter((m): m is RegExpExecArray => m !== null);
    const cells = row.filter((cell) => !PHOTO_CELL.test(cell) && cell.trim() !== "");
    const src = photos.length === 1 ? safeImageSrc(photos[0][2]) : null;
    if (!src || cells.length === 0) return null;
    people.push({ photo: { src, alt: photos[0][1].trim() }, cells });
  }
  return people;
}

const order = (i: number) => ({ "--i": i }) as CSSProperties;

function renderBlock(block: Block, index: number, book: boolean): ReactNode {
  switch (block.type) {
    case "heading":
      return (
        <h4 key={index} className={book ? "pt-2 text-base font-semibold text-gray-900" : "pt-1 text-sm font-semibold text-gray-900"}>
          {renderInline(block.text)}
        </h4>
      );
    case "paragraph":
      return <p key={index}>{renderLines(block.lines)}</p>;
    case "bullets":
      return (
        <ul key={index} className="list-disc space-y-1 pl-5 marker:text-brand-600">
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    case "numbers":
      return (
        <ol key={index} className="list-decimal space-y-1 pl-5 marker:font-medium marker:text-brand-600">
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    case "quote":
      return (
        <div
          key={index}
          className="rounded-md border-l-4 border-brand-600 bg-brand-50 px-3 py-2 text-brand-900 dark:bg-brand-950/40 dark:text-brand-100"
        >
          {renderLines(block.lines)}
        </div>
      );
    case "images": {
      const photos = block.items.flatMap((item) => {
        const src = safeImageSrc(item.src);
        return src ? [{ src, alt: item.alt }] : [];
      });
      if (photos.length === 0) return null;
      if (photos.length === 1) {
        return (
          <figure key={index} data-photo className="flex justify-center">
            <Picture src={photos[0].src} alt={photos[0].alt} className={`${book ? "max-h-96" : "max-h-80"} w-auto max-w-full rounded-lg object-contain`} />
          </figure>
        );
      }
      const columns = photos.length === 2 ? "grid-cols-2" : photos.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4";
      return (
        <div key={index} data-photo className={`grid gap-2 ${columns}`}>
          {photos.map((photo, i) => (
            <Picture key={i} src={photo.src} alt={photo.alt} className="aspect-[4/3] w-full rounded-lg object-cover" />
          ))}
        </div>
      );
    }
    case "table": {
      const timeline = book ? asTimeline(block) : null;
      if (timeline) {
        return (
          <ol key={index} data-timeline style={{ "--n": timeline.length } as CSSProperties} className="relative space-y-5 py-1 pl-9">
            <span aria-hidden="true" className="absolute bottom-3 left-[9px] top-3 w-0.5 overflow-hidden rounded-full bg-gray-200">
              <span data-timeline-fill className="absolute inset-0 origin-top bg-brand-600" />
            </span>
            {timeline.map((item, i) => (
              <li key={i} data-timeline-item style={order(i)} className="relative">
                <span
                  aria-hidden="true"
                  data-timeline-dot
                  className="absolute -left-9 top-1 h-[18px] w-[18px] rounded-full border-2 border-brand-600 bg-brand-600 shadow-[0_0_0_5px_rgb(216_0_16/0.12)]"
                />
                <div className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">{renderInline(item.date)}</div>
                <div className="mt-0.5">{renderInline(item.text)}</div>
              </li>
            ))}
          </ol>
        );
      }
      const people = book ? asPeople(block) : null;
      if (people) {
        return (
          <ul key={index} data-people className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
            {people.map((person, i) => (
              <li key={i} data-person style={order(i)} className="rounded-xl border border-gray-200 bg-white px-3 pb-4 pt-5 text-center">
                <Picture src={person.photo.src} alt={person.photo.alt} className="mx-auto mb-3 h-24 w-24 rounded-full object-cover object-top" />
                <div className="text-sm font-semibold leading-snug text-gray-900">{renderInline(person.cells[0])}</div>
                {person.cells.slice(1).map((cell, c) => (
                  <div key={c} className="mt-1 text-xs leading-snug text-gray-500">
                    {renderInline(cell)}
                  </div>
                ))}
              </li>
            ))}
          </ul>
        );
      }
      return (
        <div key={index} className="overflow-x-auto rounded-md border border-gray-200">
          <table className="w-full text-left text-sm">
            {block.header && (
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  {block.header.map((cell, i) => (
                    <th key={i} className="border-b border-gray-200 px-3 py-2 font-medium">
                      {renderInline(cell, true)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {block.rows.map((row, r) => {
                // a row with a photo is centered (a portrait next to a name); other rows start at the top
                const align = row.some((cell) => cell.includes("![")) ? "align-middle" : "align-top";
                return (
                  <tr key={r} className="border-b border-gray-100 last:border-b-0">
                    {row.map((cell, c) => (
                      <td key={c} className={`px-3 py-2 ${align}`}>
                        {renderInline(cell, true)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }
  }
}

export function RichText({
  text,
  className = "",
  variant = "compact",
}: {
  text: string;
  className?: string;
  /** "book": the «О нас» page (see the comment at the top). */
  variant?: "compact" | "book";
}) {
  const blocks = parseBlocks(text);
  if (blocks.length === 0) return null;

  const book = variant === "book";
  const textClass = `${book ? "space-y-4 text-[15px] leading-7" : "space-y-3 text-sm leading-relaxed"} text-gray-700 ${className}`;

  // A single photo that opens the text goes beside it (on a phone it stays above the text).
  const first = blocks[0];
  const lead = first.type === "images" && first.items.length === 1 ? safeImageSrc(first.items[0].src) : null;
  if (first.type === "images" && lead && blocks.length > 1) {
    return (
      <div className={`grid gap-4 ${book ? "sm:grid-cols-[minmax(0,1fr)_18rem] sm:gap-6" : "sm:grid-cols-[minmax(0,1fr)_16rem]"}`}>
        <figure data-photo className="sm:col-start-2 sm:row-start-1">
          <Picture src={lead} alt={first.items[0].alt} className="max-h-[26rem] w-full rounded-lg object-cover object-top" />
        </figure>
        <div className={`${textClass} sm:col-start-1 sm:row-start-1`}>
          {blocks.slice(1).map((block, index) => renderBlock(block, index, book))}
        </div>
      </div>
    );
  }

  return <div className={textClass}>{blocks.map((block, index) => renderBlock(block, index, book))}</div>;
}
