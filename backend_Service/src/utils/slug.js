const slugifyText = (text = '') =>
  String(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const toScholarSlug = (scholar) => {
  if (!scholar || !scholar.id) return '';
  const namePart = slugifyText(
    [scholar.title, scholar.first_name, scholar.surname].filter(Boolean).join(' ')
  );
  return namePart ? `${scholar.id}-${namePart}` : String(scholar.id);
};

const parseScholarIdFromParam = (param) => {
  if (param === undefined || param === null) return null;
  const match = String(param).trim().match(/^(\d+)/);
  if (!match) return null;
  const parsed = parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

module.exports = {
  slugifyText,
  toScholarSlug,
  parseScholarIdFromParam
};
