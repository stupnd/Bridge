/** Letters run together ("HI"); words and phrases get spaces around them. */
export function appendSign(text: string, label: string): string {
  if (label.length === 1) return text + label;
  const sep = text && !text.endsWith(" ") ? " " : "";
  return `${text}${sep}${label} `;
}
