/** Usa o texto já renderizado, inclusive nas tabelas, sem expor o Markdown. */
export function textoRoteiro(container: HTMLElement) {
  const lines: string[] = [];
  for (const element of container.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,tr,pre")) {
    if (element.closest("li, tr, pre") !== null && !element.matches("li,tr,pre")) continue;
    if (element.matches("tr")) {
      const cells = Array.from(element.querySelectorAll("th,td"), cell => cell.textContent.trim()).filter(Boolean);
      if (cells.length) lines.push([...new Set(cells)].join(" — "));
    } else if (element.matches("li")) {
      const item = element.cloneNode(true) as HTMLElement;
      item.querySelectorAll("ul,ol").forEach(list => list.remove());
      const text = item.textContent.trim();
      if (text) lines.push(`• ${text}`);
    } else {
      lines.push("", element.textContent.trim());
    }
  }
  return lines.join("\n").trim();
}
