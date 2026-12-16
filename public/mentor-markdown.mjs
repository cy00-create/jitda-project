function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

export function formatMentorInline(text) {
  const links = [];
  const redPhrases = [];
  let source = String(text ?? '').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
    const index = links.push({ label, url }) - 1;
    return `MENTORLINKTOKEN${index}END`;
  });
  source = source.replace(/\[\[RED\]\]([\s\S]+?)\[\[\/RED\]\]/g, (_, phrase) => {
    const index = redPhrases.push(phrase) - 1;
    return `MENTORREDTOKEN${index}END`;
  });

  let output = escapeHtml(source)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\s)\*(.+?)\*(?=\s|$)/g, '$1<em>$2</em>');

  output = output.replace(/MENTORREDTOKEN(\d+)END/g, (_, rawIndex) => {
    const phrase = redPhrases[Number(rawIndex)] ?? '';
    return `<strong class="mentor-critical-warning">${escapeHtml(phrase)}</strong>`;
  });
  output = output.replace(/MENTORLINKTOKEN(\d+)END/g, (_, rawIndex) => {
    const link = links[Number(rawIndex)];
    if (!link) return '';
    return `<a class="mentor-source-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`;
  });
  return output;
}
