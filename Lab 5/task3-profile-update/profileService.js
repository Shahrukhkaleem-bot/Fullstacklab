// Task 3 - Safe Student Profile Update Service
// Returns a NEW student object; the original is never modified.

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Drops keys whose value is undefined, so "not sent" never overwrites real data.
// 0, false and '' are real values and are kept.
function definedOnly(source = {}) {
  return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined));
}

export function updateStudentProfile(original, update = {}) {
  if (!isPlainObject(original)) throw new TypeError('original student must be an object');
  if (!isPlainObject(update)) throw new TypeError('update must be an object');

  // object destructuring + renaming + default values + object rest
  const { address: currentAddress = {}, contact: currentContact = {}, ...currentRest } = original;
  // id is pulled out (renamed to _ignoredId) so an update can never change the student's id
  const { address: addressChanges = {}, contact: contactChanges = {}, id: _ignoredId, ...otherChanges } = update;

  if (!isPlainObject(addressChanges)) throw new TypeError('update.address must be an object');
  if (!isPlainObject(contactChanges)) throw new TypeError('update.contact must be an object');

  // nested objects are rebuilt with spread, so the updated copy has its own address/contact
  const address = { ...currentAddress, ...definedOnly(addressChanges) };
  const contact = { ...currentContact, ...definedOnly(contactChanges) };

  // property shorthand: { address, contact } instead of { address: address, contact: contact }
  return { ...currentRest, ...definedOnly(otherChanges), address, contact };
}

// rest parameters: apply any number of partial updates in order
export function applyUpdates(original, ...updates) {
  return updates.reduce((student, change) => updateStudentProfile(student, change), original);
}

// nested destructuring with renaming, defaults, optional chaining and nullish coalescing
export function describeStudent(student) {
  const {
    name,
    marks,
    scholarship,
    address: { city: town = 'unknown city', sector } = {},
    contact: { email, phone: mobile } = {}
  } = student;

  // array destructuring of the name
  const [firstName, ...otherNames] = String(name ?? '').trim().split(/\s+/);

  return {
    firstName,
    lastName: otherNames.join(' ') || null,
    marks: marks ?? 'not recorded',          // ?? keeps 0
    marksWithOr: marks || 'not recorded',    // || wrongly replaces 0 (shown for comparison)
    scholarship: scholarship ?? 'unknown',   // ?? keeps false
    town,
    sector: sector ?? 'not given',
    email: email ?? 'no email',
    phone: mobile ?? 'no phone',
    postalCode: student.address?.postalCode ?? 'not given', // optional chaining: no crash if address is missing
    emergencyContact: student.contact?.emergency?.name ?? 'none'
  };
}

// Reference challenge: which objects are shared and which are new?
export function compareReferences(original, updated) {
  return {
    student: { same: original === updated, why: 'updateStudentProfile builds a new outer object with spread {...}' },
    address: { same: original.address === updated.address, why: 'address is rebuilt as a new object because it was merged with the changes' },
    contact: { same: original.contact === updated.contact, why: 'contact is rebuilt as a new object because it was merged with the changes' }
  };
}
