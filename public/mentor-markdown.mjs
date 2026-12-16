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

  const emphasis = [
    /연구윤리\s*위반/g,
    /연구\s*윤리\s*위반/g,
    /안전\s*(?:유의|주의|확인)\s*사항/g,
    /안전\s*수칙/g,
    /교사\s*(?:의\s*)?사전\s*확인/g,
    /입상\s*제외/g,
    /취소\s*대상/g,
    /그대로\s*(?:복제|재현)(?:하는\s*것)?/g
  ];
  const boldUnmarkedText = (value) => {
    let output = '';
    let cursor = 0;
    for (const match of value.matchAll(/\*\*[\s\S]*?\*\*/g)) {
      output += emphasize(value.slice(cursor, match.index));
      output += match[0];
      cursor = match.index + match[0].length;
    }
    return output + emphasize(value.slice(cursor));
  };
  const emphasize = (value) => emphasis.reduce((result, pattern) => result.replace(pattern, (phrase) => `**${phrase}**`), value);
  source = boldUnmarkedText(source);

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
