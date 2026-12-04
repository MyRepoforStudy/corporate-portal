/**
 * public/uploads/kb holds the files of the knowledge base (lib/kb-files.ts). They are served only by
 * /api/kb/files/<id>, which checks the reader's access to the page, so middleware.ts answers 404 for the folder
 * itself - also for spellings a file server would still map onto it: %-escapes (even repeated ones), other letter
 * case, doubled or back slashes, "." and ".." segments. Pure, so it runs in the middleware and in tests.
 */
export function isPrivateUpload(pathname: string): boolean {
  let path = pathname;
  // Decode until nothing changes (a few rounds at most): "%252F" -> "%2F" -> "/".
  for (let round = 0; round < 3; round += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      break; // a broken %-escape: check the address as it is
    }
    if (decoded === path) break;
    path = decoded;
  }

  const segments: string[] = [];
  for (const segment of path.replace(/\\/g, "/").toLowerCase().split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") segments.pop();
    else segments.push(segment);
  }
  return segments[0] === "uploads" && segments[1] === "kb";
}
