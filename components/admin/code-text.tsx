import { Fragment } from "react";

/** A dictionary text where the parts between `backticks` (column names, file types) are shown as <code>. */
export function CodeText({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((part, index) => (
        <Fragment key={index}>{index % 2 === 1 ? <code>{part}</code> : part}</Fragment>
      ))}
    </>
  );
}
