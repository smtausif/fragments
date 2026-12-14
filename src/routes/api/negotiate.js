// Use the most specific range for each representation so that explicit q=0
// exclusions remain effective alongside wildcards.
module.exports = (accept, available, original) => {
  const ranges = (accept || '*/*').split(',').map((entry, order) => {
    const [media, ...parameters] = entry.trim().toLowerCase().split(';');
    const [type, subtype] = media.trim().split('/');
    const quality = parameters.find((parameter) => /^\s*q\s*=/.test(parameter));
    const q = quality === undefined ? 1 : Number(quality.split('=')[1].trim());
    if (!type || !subtype || (type === '*' && subtype !== '*') || !Number.isFinite(q) || q < 0 || q > 1) {
      return null;
    }
    return { type, subtype, q, order, specificity: type === '*' ? 0 : subtype === '*' ? 1 : 2 };
  }).filter(Boolean);

  const candidates = available.map((format) => {
    const [type, subtype] = format.split('/');
    const matches = ranges.filter((range) =>
      (range.type === '*' || range.type === type) &&
      (range.subtype === '*' || range.subtype === subtype)
    ).sort((a, b) => b.specificity - a.specificity || b.q - a.q || a.order - b.order);
    return matches.length ? { format, ...matches[0] } : null;
  }).filter((candidate) => candidate && candidate.q > 0);

  candidates.sort((a, b) => b.q - a.q || b.specificity - a.specificity ||
    a.order - b.order || Number(b.format === original) - Number(a.format === original));
  return candidates[0]?.format;
};
