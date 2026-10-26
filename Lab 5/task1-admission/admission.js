// Task 1 - Admission Decision and Data Sanitization Engine
//
// Status rules (defined by us, as the task asks):
//   INVALID DATA - any required value is missing, not a number, out of range, or the program is unsupported
//   REJECTED     - data is valid but the applicant is not eligible
//                  (eligible = merit >= 70 AND entry test >= 60 AND intermediate >= 60)
//   SELECTED     - eligible, fee paid, and merit reaches the program's closing merit
//   WAITING      - eligible but merit is below the program's closing merit, or the fee is not paid yet

export const SUPPORTED_PROGRAMS = ['BSCS', 'BSSE', 'BSAI', 'BSIT'];
export const STATUS = Object.freeze({
  SELECTED: 'SELECTED',
  WAITING: 'WAITING',
  REJECTED: 'REJECTED',
  INVALID: 'INVALID DATA'
});

const WEIGHTS = { matric: 0.2, intermediate: 0.3, entryTest: 0.5 };
const MARK_FIELDS = ['matricMarks', 'intermediateMarks', 'entryTest'];

// closing merit for each program (switch statement, as required)
export function closingMerit(program) {
  switch (program) {
    case 'BSCS':
      return 80;
    case 'BSAI':
      return 82;
    case 'BSSE':
      return 78;
    case 'BSIT':
      return 75;
    default:
      return null; // unsupported program
  }
}

// Explicit conversion from a form value (normally a string) to a number.
// Returns { value } on success or { error } describing the problem.
export function toNumber(raw, field) {
  // guard clauses: undefined / null / empty or whitespace-only strings are "missing"
  if (raw === undefined || raw === null) return { error: `${field} is missing` };
  if (typeof raw === 'string' && raw.trim() === '') return { error: `${field} is missing` };
  if (typeof raw === 'boolean') return { error: `${field} must be a number, got a boolean` };

  const value = Number(raw); // explicit conversion; Number('twenty') -> NaN
  if (Number.isNaN(value)) return { error: `${field} "${raw}" is not a valid number` };
  if (!Number.isFinite(value)) return { error: `${field} must be a finite number` };
  return { value };
}

// 'true' / 'false' strings (or real booleans) -> boolean, anything else is invalid
export function toBoolean(raw, field) {
  if (raw === true || raw === false) return { value: raw };
  if (typeof raw === 'string') {
    const text = raw.trim().toLowerCase();
    if (text === 'true') return { value: true };
    if (text === 'false') return { value: false };
  }
  return { error: `${field} must be "true" or "false"` };
}

// Checks every field and returns { valid, errors, clean } without changing the input object
export function validateApplicant(applicant) {
  const errors = [];
  if (applicant === null || typeof applicant !== 'object' || Array.isArray(applicant)) {
    return { valid: false, errors: ['applicant must be an object'], clean: null };
  }

  const id = typeof applicant.id === 'string' ? applicant.id.trim() : '';
  const name = typeof applicant.name === 'string' ? applicant.name.trim() : '';
  if (!id) errors.push('id is missing');
  if (!name) errors.push('name is missing');

  const age = toNumber(applicant.age, 'age');
  if (age.error) errors.push(age.error);
  else if (!Number.isInteger(age.value)) errors.push('age must be a whole number');
  else if (age.value < 17 || age.value > 30) errors.push(`age ${age.value} is outside 17-30`);

  const marks = {};
  for (const field of MARK_FIELDS) {
    const result = toNumber(applicant[field], field);
    if (result.error) {
      errors.push(result.error);
    } else if (result.value < 0 || result.value > 100) {
      errors.push(`${field} ${result.value} must be between 0 and 100`);
    } else {
      marks[field] = result.value;
    }
  }

  const program = typeof applicant.program === 'string' ? applicant.program.trim().toUpperCase() : '';
  if (!program) errors.push('program is missing');
  else if (closingMerit(program) === null) errors.push(`program "${applicant.program}" is not offered`);

  const fee = toBoolean(applicant.feePaid, 'feePaid');
  if (fee.error) errors.push(fee.error);

  const valid = errors.length === 0;
  const clean = valid
    ? { id, name, age: age.value, ...marks, program, feePaid: fee.value }
    : null;
  return { valid, errors, clean };
}

// Merit = Matric 20% + Intermediate 30% + Entry Test 50%, rounded to 2 decimals
export function calculateMerit({ matricMarks, intermediateMarks, entryTest }) {
  const merit = matricMarks * WEIGHTS.matric + intermediateMarks * WEIGHTS.intermediate + entryTest * WEIGHTS.entryTest;
  return Math.round((merit + Number.EPSILON) * 100) / 100; // EPSILON avoids 0.xx5 rounding errors
}

export function isEligible(merit, { entryTest, intermediateMarks }) {
  return merit >= 70 && entryTest >= 60 && intermediateMarks >= 60;
}

export function decideStatus(merit, clean) {
  if (!isEligible(merit, clean)) return STATUS.REJECTED;
  const meetsClosing = merit >= closingMerit(clean.program);
  // ternary: both conditions must hold for a seat, otherwise the applicant waits
  return meetsClosing && clean.feePaid ? STATUS.SELECTED : STATUS.WAITING;
}

function reasonFor(status, merit, clean) {
  switch (status) {
    case STATUS.SELECTED:
      return `Merit ${merit} meets the ${clean.program} closing merit of ${closingMerit(clean.program)}`;
    case STATUS.WAITING:
      return clean.feePaid
        ? `Eligible, but merit ${merit} is below the ${clean.program} closing merit of ${closingMerit(clean.program)}`
        : 'Eligible, but the admission fee has not been paid';
    case STATUS.REJECTED: {
      const reasons = [];
      if (merit < 70) reasons.push(`merit ${merit} < 70`);
      if (clean.entryTest < 60) reasons.push(`entry test ${clean.entryTest} < 60`);
      if (clean.intermediateMarks < 60) reasons.push(`intermediate ${clean.intermediateMarks} < 60`);
      return `Not eligible: ${reasons.join(', ')}`;
    }
    default:
      return '';
  }
}

// Processes one applicant. Validation happens before any merit is calculated.
export function processApplicant(applicant) {
  const { valid, errors, clean } = validateApplicant(applicant);
  if (!valid) {
    return {
      id: applicant?.id ?? null,
      name: applicant?.name ?? null,
      program: applicant?.program ?? null,
      merit: null,
      status: STATUS.INVALID,
      reason: errors.join('; '),
      errors
    };
  }
  const merit = calculateMerit(clean);
  const status = decideStatus(merit, clean);
  return { id: clean.id, name: clean.name, program: clean.program, merit, status, reason: reasonFor(status, merit, clean), errors: [] };
}

export function processApplicants(applicants) {
  if (!Array.isArray(applicants)) throw new TypeError('applicants must be an array');
  const decisions = [];
  for (const applicant of applicants) {
    decisions.push(processApplicant(applicant));
  }
  return decisions;
}

// Final summary for the admissions office
export function summarize(decisions) {
  let validCount = 0;
  let invalidCount = 0;
  let meritTotal = 0;
  let highest = null;
  let lowest = null;
  const perProgram = {};

  for (const d of decisions) {
    const programKey = typeof d.program === 'string' && d.program.trim() !== '' ? d.program.trim().toUpperCase() : 'UNKNOWN';
    perProgram[programKey] = (perProgram[programKey] || 0) + 1;

    if (d.status === STATUS.INVALID) {
      invalidCount++;
      continue;
    }
    validCount++;
    meritTotal += d.merit;
    if (highest === null || d.merit > highest.merit) highest = d;
    if (lowest === null || d.merit < lowest.merit) lowest = d;
  }

  return {
    total: decisions.length,
    validApplicants: validCount,
    invalidApplicants: invalidCount,
    highestMerit: highest ? { id: highest.id, name: highest.name, merit: highest.merit } : null,
    lowestValidMerit: lowest ? lowest.merit : null,
    averageMerit: validCount > 0 ? Math.round((meritTotal / validCount + Number.EPSILON) * 100) / 100 : null,
    applicantsPerProgram: perProgram,
    statusCounts: decisions.reduce((counts, d) => ({ ...counts, [d.status]: (counts[d.status] || 0) + 1 }), {})
  };
}
