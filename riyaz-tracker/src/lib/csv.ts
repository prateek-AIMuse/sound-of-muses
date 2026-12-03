/* Small CSV reader and writer for roster imports and report exports. */

/* Parses CSV text (commas, semicolons or tabs; quoted fields; Windows line endings; a leading BOM) */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const delim = firstLine.includes("\t") ? "\t" : !firstLine.includes(",") && firstLine.includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === delim) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.map((r) => r.map((f) => f.trim()));
}

export type RosterRow = { line: number; full_name: string; email: string };
export type RosterParse = { rows: RosterRow[]; errors: string[] };

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/* Roster CSV: a name column and an email column. A header row is optional; with one, columns can be in any
   order and "first name" + "last name" columns are joined. Without one, the column holding emails is found. */
export function parseRosterCsv(text: string): RosterParse {
  const table = parseCsv(text);
  while (table.length && table[0].every((f) => f === "")) table.shift();
  const errors: string[] = [];
  const rows: RosterRow[] = [];
  if (!table.length) return { rows, errors: ["The file is empty."] };

  const head = table[0].map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const find = (...names: string[]) => head.findIndex((h) => names.includes(h));
  let emailCol = find("email", "emailaddress", "mail", "studentemail", "parentemail");
  let nameCol = find("name", "fullname", "studentname", "student");
  const firstCol = find("firstname", "givenname"), lastCol = find("lastname", "surname", "familyname");
  const hasHeader = emailCol >= 0 && (nameCol >= 0 || firstCol >= 0);
  if (!hasHeader) {
    emailCol = table[0].findIndex((f) => EMAIL.test(f));
    if (emailCol < 0) return { rows, errors: ["Couldn't find an email column. Use a header row with “name” and “email”."] };
    nameCol = emailCol === 0 ? 1 : 0;
  }

  table.slice(hasHeader ? 1 : 0).forEach((r, i) => {
    const line = i + (hasHeader ? 2 : 1);
    if (r.every((f) => f === "")) return;
    const email = (r[emailCol] ?? "").toLowerCase();
    const name = (hasHeader && nameCol < 0 ? [r[firstCol], r[lastCol]].filter(Boolean).join(" ") : r[nameCol] ?? "").replace(/\s+/g, " ").trim();
    if (!name && !email) return;
    if (!name) { errors.push(`Line ${line}: no name.`); return; }
    if (!EMAIL.test(email)) { errors.push(`Line ${line}: “${r[emailCol] ?? ""}” isn't an email address.`); return; }
    if (name.length > 120) { errors.push(`Line ${line}: the name is longer than 120 characters.`); return; }
    rows.push({ line, full_name: name, email });
  });
  return { rows, errors };
}

/* One CSV cell. Cells that a spreadsheet would run as a formula are prefixed with an apostrophe. */
function cell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(header: string[], rows: unknown[][]): string {
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
