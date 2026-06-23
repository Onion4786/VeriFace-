function cleanLine(value) {
  return String(value || "")
    .replace(/[^a-zA-Z0-9/ -]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findValueAfterLabel(lines, labelPattern) {
  const labelIndex = lines.findIndex((line) => labelPattern.test(line));

  if (labelIndex === -1) {
    return null;
  }

  for (let index = labelIndex + 1; index < lines.length; index += 1) {
    const candidate = cleanLine(lines[index]);

    if (candidate && /[a-zA-Z]/.test(candidate)) {
      return candidate;
    }
  }

  return null;
}

function normalizeDate(value) {
  const match = String(value || "").match(
    /\b(\d{1,4})[/-](\d{1,2})[/-](\d{1,4})\b/
  );

  if (!match) {
    return null;
  }

  let year;
  let month;
  let day;

  if (match[1].length === 4) {
    [, year, month, day] = match;
  } else if (match[3].length === 4) {
    [, day, month, year] = match;
  } else {
    return null;
  }

  const normalizedMonth = month.padStart(2, "0");
  const normalizedDay = day.padStart(2, "0");
  const date = new Date(`${year}-${normalizedMonth}-${normalizedDay}T00:00:00`);

  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() + 1 !== Number(month) ||
    date.getUTCDate() !== Number(day)
  ) {
    return null;
  }

  return `${year}-${normalizedMonth}-${normalizedDay}`;
}

function extractIdData(ocrText) {
  const lines = String(ocrText || "")
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);
  const fullText = lines.join("\n");

  const surname = findValueAfterLabel(
    lines,
    /\b(?:surname|sumame|surmame)\b/i
  );
  const otherNames = findValueAfterLabel(
    lines,
    /\b(?:other\s*names?|othermnames?|othemnames?|given\s*names?|first\s*names?)\b/i
  );
  const dateMatch = fullText.match(
    /\b(?:19|20)\d{2}[/-]\d{1,2}[/-]\d{1,2}\b|\b\d{1,2}[/-]\d{1,2}[/-](?:19|20)\d{2}\b/
  );
  const genderMatch = fullText.match(/\b(female|male)\b/i);

  const data = {
    firstName: otherNames ? otherNames.split(/\s+/)[0] : null,
    surname: surname ? surname.split(/\s+/)[0] : null,
    dateOfBirth: normalizeDate(dateMatch?.[0]),
    gender: genderMatch ? genderMatch[1].toLowerCase() : null
  };

  const missingFields = Object.entries(data)
    .filter(([, value]) => !value)
    .map(([field]) => field);

  return {
    data,
    missingFields,
    complete: missingFields.length === 0
  };
}

module.exports = {
  extractIdData
};
