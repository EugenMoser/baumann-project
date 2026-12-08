function outsideFences(md: string): string[] {
  const lines: string[] = [];
  let fenced = false;
  for (const line of md.split("\n")) {
    if (line.startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    if (!fenced) lines.push(line);
  }
  return lines;
}

export function headings(md: string, level: number): string[] {
  const prefix = `${"#".repeat(level)} `;
  return outsideFences(md)
    .filter((line) => line.startsWith(prefix))
    .map((line) => line.slice(prefix.length).trim());
}

export function links(
  md: string
): { text: string; target: string; image: boolean }[] {
  const pattern = /(!?)\[([^\]]*)\]\(([^)\s]+)\)/g;
  return [...outsideFences(md).join("\n").matchAll(pattern)].map((m) => ({
    text: m[2],
    target: m[3].split("#")[0],
    image: m[1] === "!",
  }));
}

export function isRelative(target: string): boolean {
  return target !== "" && !/^(https?:|mailto:|#)/.test(target);
}

export function section(md: string, heading: string): string {
  const lines: string[] = [];
  let fenced = false;
  let inside = false;
  for (const line of md.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    if (!fenced && line.startsWith("## ")) {
      if (inside) break;
      inside = line.slice(3).trim() === heading;
      continue;
    }
    if (inside) lines.push(line);
  }
  return lines.join("\n").trim();
}

export function bullets(md: string): string[] {
  const items: string[] = [];
  let open = false;
  for (const line of outsideFences(md)) {
    if (line.startsWith("- ")) {
      items.push(line.slice(2).trim());
      open = true;
    } else if (open && /^\s+\S/.test(line)) {
      items[items.length - 1] += ` ${line.trim()}`;
    } else {
      open = false;
    }
  }
  return items;
}

export function fences(md: string, lang: string): number {
  const escaped = lang.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^\`\`\`${escaped}\\s*$`);
  return md.split("\n").filter((line) => pattern.test(line)).length;
}
