const monthNames = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC"
];

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
}

function textContainsValue(ocrText, formValue) {
  const normalizedValue = normalizeText(formValue);

  return Boolean(
    normalizedValue &&
    normalizeText(ocrText).includes(normalizedValue)
  );
}

function getDateVariants(dateOfBirth) {
  const [year, month, day] = dateOfBirth.split("-");
  const monthName = monthNames[Number(month) - 1];

  return [
    `${year}${month}${day}`,
    `${day}${month}${year}`,
    `${month}${day}${year}`,
    `${day}${monthName}${year}`,
    `${monthName}${day}${year}`
  ];
}

function dateMatches(ocrText, dateOfBirth) {
  const normalizedOcrText = normalizeText(ocrText);

  return getDateVariants(dateOfBirth).some((variant) =>
    normalizedOcrText.includes(variant)
  );
}

function genderMatches(ocrText, gender) {
  const words = String(ocrText || "")
    .toUpperCase()
    .match(/[A-Z]+/g) || [];

  if (gender === "male") {
    return words.includes("MALE") || words.includes("M");
  }

  if (gender === "female") {
    return words.includes("FEMALE") || words.includes("F");
  }

  return false;
}

function matchIdInformation(personalInformation, ocrText) {
  const fields = {
    firstName: textContainsValue(ocrText, personalInformation.firstName),
    surname: textContainsValue(ocrText, personalInformation.surname),
    dateOfBirth: dateMatches(ocrText, personalInformation.dateOfBirth),
    gender: genderMatches(ocrText, personalInformation.gender)
  };

  return {
    fields,
    allFieldsMatch: Object.values(fields).every(Boolean)
  };
}

module.exports = {
  matchIdInformation
};
