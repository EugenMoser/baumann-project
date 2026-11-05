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
