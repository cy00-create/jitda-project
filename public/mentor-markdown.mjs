function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

const MENTOR_SECTION_TITLES = [
  '참고할 수 있는 점',
  '연구윤리 안내',
  '연구 윤리',
  '연구윤리',
  '안전 사고',
  '안전 유의 사항',
  '적합한 점',
  '보완이 필요한 점',
  '다음 점검 질문'
];

export function normalizeMentorAnswerText(content) {
  let text = String(content ?? '').replace(/\r\n?/g, '\n').replace(/\\n/g, '\n');

  // Recover paragraph boundaries if the model put headings, source labels, and
  // bullets on the same line instead of emitting Markdown newlines.
  text = text.replace(/\[\[BOLD\]\](연구\s*윤리(?:\s*안내)?|적합한\s*점|보완이\s*필요한\s*점|다음\s*점검\s*질문)\[\[\/BOLD\]\]/gi, '\n\n### $1\n\n');
  text = text.replace(/\[\[BOLD\]\](\d+\.\s*20\d{2}년?\s*[·•-]\s*[^\[\n]+)\[\[\/BOLD\]\]/g, '\n\n### $1\n\n');
  text = text.replace(/\s*(\[\[BOLD\]\]연구\s*윤리\s*안내\[\[\/BOLD\]\])/g, '\n\n$1\n\n');
  text = text.replace(/(\[\[BOLD\]\]연구\s*윤리\s*안내\[\[\/BOLD\]\])\s*(?=\[\[BOLD\]\]\[\[RED\]\])/g, '$1\n\n');
  text = text.replace(/\[\[BOLD\]\](연구\s*윤리\s*안내|적합한\s*점|보완이\s*필요한\s*점|다음\s*점검\s*질문)\[\[\/BOLD\]\]/gi, '### $1');
  text = text.replace(/\[\[BOLD\]\](\d+\.\s*20\d{2}년?\s*[·•-]\s*[^\[\n]+)\[\[\/BOLD\]\]/g, '### $1');
  text = text.replace(/\s*(\[\[BOLD\]\]\d+\.\s*20\d{2}년?\s*[·•-]\s*[^\[\n]+?\[\[\/BOLD\]\])/g, '\n\n$1\n\n');
  text = text.replace(/(^|\s)(\d+)[.)]\s*(20\d{2})년?\s*(?:[·•\-]\s*)?(화학|물리|생물|지구및환경|환경|산업및에너지|식물|동물|지구과학|공업|농림수산|융합)\s*(?:[·•\-]\s*)?(대통령상|국무총리상|최우수상|우수상|장려상|노력상|특별상|특상|\d+등급(?:\([^)]*\))?)/g, (match, prefix, number, year, field, award, offset, whole) => {
    if (whole.slice(0, offset).trimEnd().endsWith('###')) return match;
    return `${prefix.trimEnd()}\n\n### ${number}. ${year}년 · ${field} · ${award}\n\n`;
  });
  text = text.replace(/\s+(?=(?:제목|공식\s*상세\s*설명|원문)\s*[:：])/g, '\n\n');
  text = text.replace(/(^|\n)[\t ]*[•·][\t ]*(?:\n[\t ]*)+(?=(?:\*\*)?원문\s*[:：])/g, '$1• ');
  text = text.replace(/(^|\n)(\s*)(제목|공식\s*상세\s*설명)\s*[:：]/g, '$1$2**$3:**');
  text = text.replace(/(?<!###)\s+(?=(?:[-*•]|\d+[.)])\s+)/g, '\n');

  const headingAliases = [
    { title: '새 연구 질문 방향', aliases: ['새 연구 질문 방향', '새로운 연구 질문 방향'] },
    { title: '일반고에서 가능한 발전 방향', aliases: ['일반고에서 가능한 발전 방향', '일반고 수준으로 발전시키기', '일반고 수준 발전 방향'] }
  ];
  for (const { title, aliases } of headingAliases) {
    const alternatives = aliases.map((alias) => alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const headingPattern = new RegExp(`(^|[.!?。！？]\\s+|\\n+|[•-]\\s*)(?:\\*\\*)?(?:${alternatives})(?:\\*\\*)?\\s*[:：]?`, 'g');
    text = text.replace(headingPattern, (_, prefix) => `${prefix.trimEnd()}\n\n### ${title}\n\n`);
  }

  for (const title of [...MENTOR_SECTION_TITLES, ...headingAliases.flatMap((item) => item.aliases)]) {
    const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const boldHeading = new RegExp(`\\s*\\*\\*(${escaped})\\*\\*\\s*`, 'g');
    text = text.replace(boldHeading, (_, matchedTitle) => `\n\n### ${matchedTitle}\n\n`);
  }

  const knownHeadings = [...new Set([...MENTOR_SECTION_TITLES, ...headingAliases.flatMap((item) => item.aliases)])];
  const knownHeadingLookup = new Map(knownHeadings.map((heading) => [heading.toLocaleLowerCase(), headingAliases.find((item) => item.aliases.includes(heading))?.title || heading]));
  text = text.split('\n').map((line) => {
    const trimmed = line.trim();
    const plain = trimmed.replace(/^#{1,6}\s*/, '').replace(/^\*\*|\*\*$/g, '').replace(/\[\[BOLD\]\]|\[\[\/BOLD\]\]/g, '').replace(/[:：]$/, '').trim();
    const canonical = knownHeadingLookup.get(plain.toLocaleLowerCase());
    if (canonical) return `### ${canonical}`;
    const startsWithBoldHeading = trimmed.match(/^\*\*([^*]+)\*\*\s+(.+)$/);
    const heading = startsWithBoldHeading && knownHeadingLookup.get(startsWithBoldHeading[1].replace(/[:：]$/, '').trim().toLocaleLowerCase());
    if (heading) return `### ${heading}\n\n${startsWithBoldHeading[2]}`;
    return line;
  }).join('\n');

  return text.replace(/(^|\n)#{1,6}[\t ]*(?=\n|$)/g, '$1')
    .replace(/\n[\t ]*\n(?:[\t ]*\n)+/g, '\n\n')
    .replace(/[\t ]+\n/g, '\n')
    .replace(/\n[\t ]+/g, '\n')
    .trim();
}

export function formatMentorInline(text) {
  const links = [];
  const redPhrases = [];
  const boldPhrases = [];
  let source = String(text ?? '').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
    const index = links.push({ label, url }) - 1;
    return `MENTORLINKTOKEN${index}END`;
  });
  source = source.replace(/\[\[RED\]\]([\s\S]+?)\[\[\/RED\]\]/g, (_, phrase) => {
    const index = redPhrases.push(phrase) - 1;
    return `MENTORREDTOKEN${index}END`;
  });
  source = source.replace(/\[\[BOLD\]\]([\s\S]+?)\[\[\/BOLD\]\]/g, (_, phrase) => {
    const index = boldPhrases.push(phrase) - 1;
    return `MENTORBOLDTOKEN${index}END`;
  });

  let output = escapeHtml(source)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\s)\*(.+?)\*(?=\s|$)/g, '$1<em>$2</em>');

  const renderTokens = (value) => value
    .replace(/MENTORREDTOKEN(\d+)END/g, (_, rawIndex) => `<strong class="mentor-critical-warning">${escapeHtml(redPhrases[Number(rawIndex)] ?? '')}</strong>`)
    .replace(/MENTORLINKTOKEN(\d+)END/g, (_, rawIndex) => {
      const link = links[Number(rawIndex)];
      return link ? `<a class="mentor-source-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a>` : '';
    })
    .replace(/MENTORBOLDTOKEN(\d+)END/g, (_, rawIndex) => {
      const renderedPhrase = renderTokens(escapeHtml(boldPhrases[Number(rawIndex)] ?? ''));
      return renderedPhrase.includes('mentor-critical-warning') ? renderedPhrase : `<strong>${renderedPhrase}</strong>`;
    });
  return renderTokens(output).replace(/<strong><strong class="mentor-critical-warning">/g, '<strong class="mentor-critical-warning">').replace(/<\/strong><\/strong>/g, '</strong>').replace(/\*\*/g, '');
}
