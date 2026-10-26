// Run: npm run task3
import { updateStudentProfile, applyUpdates, describeStudent, compareReferences } from './profileService.js';

const student = {
  id: 101,
  name: 'Ali',
  marks: 0,
  scholarship: false,
  address: { city: 'Islamabad', sector: 'F-10' },
  contact: { email: 'ali@university.edu' }
};

const update = {
  name: 'Ali Khan',
  address: { city: 'Rawalpindi' },
  contact: { phone: '03001234567' }
};

// freeze the original deeply: any attempt to change it would throw in strict mode (ES modules are strict)
Object.freeze(student);
Object.freeze(student.address);
Object.freeze(student.contact);

const updated = updateStudentProfile(student, update);

console.log('=== Original (unchanged) ===');
console.log(student);
console.log('\n=== Updated copy ===');
console.log(updated);

console.log('\nChecks:');
console.log(' name changed           ', updated.name === 'Ali Khan');
console.log(' city changed           ', updated.address.city === 'Rawalpindi');
console.log(' sector kept            ', updated.address.sector === 'F-10');
console.log(' email kept             ', updated.contact.email === 'ali@university.edu');
console.log(' phone added            ', updated.contact.phone === '03001234567');
console.log(' marks 0 kept           ', updated.marks === 0);
console.log(' scholarship false kept ', updated.scholarship === false);

console.log('\n=== Reference challenge ===');
const refs = compareReferences(student, updated);
for (const [part, { same, why }] of Object.entries(refs)) {
  console.log(`${part.padEnd(8)} ${same ? 'SAME reference' : 'DIFFERENT reference'} - ${why}`);
}
// when an update does not touch a nested object, the spread copy still makes a new one,
// but the VALUES inside are the same primitives
const onlyName = updateStudentProfile(student, { name: 'Ali Raza' });
console.log('address after a name-only update is a new object:', onlyName.address !== student.address,
  '| but has the same values:', JSON.stringify(onlyName.address) === JSON.stringify(student.address));

console.log('\n=== Falsy values are real values (0, false, "") ===');
const falsy = updateStudentProfile(student, { marks: 0, scholarship: false, name: '', address: { sector: '' } });
console.log({ marks: falsy.marks, scholarship: falsy.scholarship, name: JSON.stringify(falsy.name), sector: JSON.stringify(falsy.address.sector) });
console.log('undefined means "not sent" and does not overwrite:', updateStudentProfile(student, { name: undefined }).name);

console.log('\n=== Destructuring, ?? vs ||, optional chaining ===');
console.log(describeStudent(updated));
console.log(describeStudent({ name: 'Sara Ahmed Khan' })); // no address or contact at all

console.log('\n=== Rest parameters: several updates in a row ===');
const final = applyUpdates(student, { marks: 78 }, { scholarship: true }, { contact: { email: 'ali.khan@university.edu' } });
console.log(final);

console.log('\n=== Boundary and invalid input ===');
console.log('empty update gives an equal copy:', JSON.stringify(updateStudentProfile(student, {})) === JSON.stringify(student));
console.log('id in the update is ignored, id stays:', updateStudentProfile(student, { id: 999 }).id);
for (const bad of [[null, update], [student, 'name=Ali'], [student, { address: 'Lahore' }]]) {
  try {
    updateStudentProfile(...bad);
  } catch (err) {
    console.log(`${err.name}: ${err.message}`);
  }
}
