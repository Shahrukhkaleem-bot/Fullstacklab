// Run: npm run task4
import { Person, Student, FacultyMember } from './users.js';

console.log('=== new + constructor: building objects ===');
const ali = new Student('Ali Raza', 'ali@au.edu.pk', '241828', 82);
const sara = new Student('Sara Ahmed', 'sara@au.edu.pk', '241790', 47);
const obaid = new FacultyMember('Mr Hafiz Obaid Ullah Khan', 'obaid@au.edu.pk', 'EMP-1021', 'Computer Science');
const mehdi = new FacultyMember('Dr Mehdi Hassan', 'mehdi@au.edu.pk', 'EMP-0934', 'Computer Science');
const visitor = new Person('Visitor Pass', 'visitor@au.edu.pk');

const users = [ali, obaid, sara, mehdi, visitor];
console.log(`created ${users.length} users:`, users.map((u) => `${u.constructor.name}(${u.name})`).join(', '));

console.log('\n=== Runtime polymorphism: same call, the right introduce() for each object ===');
users.forEach((user) => console.log(user.introduce()));

console.log('\n=== instanceof and the prototype chain ===');
users.forEach((user) => {
  console.log(`${user.name.padEnd(26)} ${user.role.padEnd(8)} Person:${user instanceof Person} Student:${user instanceof Student} Faculty:${user instanceof FacultyMember}`);
});
console.log('Student.prototype inherits from Person.prototype:', Object.getPrototypeOf(Student.prototype) === Person.prototype);
console.log('ali.introduce comes from Student.prototype:', ali.introduce === Student.prototype.introduce);
console.log('ali.introduce is not Person.prototype.introduce (it is overridden):', ali.introduce !== Person.prototype.introduce);

console.log('\n=== getResult() only exists on students ===');
users
  .filter((user) => user instanceof Student)
  .forEach((s) => console.log(s.name, s.getResult()));
console.log('FacultyMember has getResult?', typeof obaid.getResult === 'function');

console.log('\n=== call(): borrow Person.introduce with guest as `this` ===');
const guest = { name: 'Dr. Ahmed', email: 'ahmed@example.com' };
console.log(Person.prototype.introduce.call(guest));
// guest is a plain object, not a Person, yet the method works because it only reads this.name / this.email
console.log('guest instanceof Person:', guest instanceof Person);

console.log('\n=== Detached method: const fn = student.introduce ===');
const fn = ali.introduce;
try {
  console.log(fn());
} catch (err) {
  // class bodies and ES modules are strict mode, so a plain call fn() has this === undefined
  console.log(`fn() failed -> ${err.name}: ${err.message}`);
  console.log('Why: fn() is called without an object before the dot, so `this` is undefined, and reading this.name throws.');
}

console.log('\n=== bind(): a safely bound copy ===');
const boundIntroduce = ali.introduce.bind(ali);
console.log(boundIntroduce());
// bind fixes `this` permanently: even call() with another object cannot change it
console.log('bound + call(guest) still uses ali:', boundIntroduce.call(guest).startsWith('Hi, I am Ali Raza'));
// call() with each student as `this`, through map's thisArg (no extra functions needed)
const introductions = [ali, sara].map(Function.prototype.call, Student.prototype.introduce);
console.log('map + call, each student becomes `this`:', introductions);

console.log('\n=== Invalid objects are rejected by the constructors ===');
const attempts = [
  () => new Student('', 'x@au.edu.pk', '1234', 50),
  () => new Student('Bad Email', 'not-an-email', '1234', 50),
  () => new Student('Bad Roll', 'b@au.edu.pk', 'AB12', 50),
  () => new Student('Bad Marks', 'm@au.edu.pk', '123456', 120),
  () => new FacultyMember('No Dept', 'd@au.edu.pk', 'EMP-1', '')
];
attempts.forEach((make) => {
  try {
    make();
  } catch (err) {
    console.log(`${err.name}: ${err.message}`);
  }
});

console.log('\n=== Boundary marks ===');
console.log(new Student('Low', 'low@au.edu.pk', '0001', 0).getResult());
console.log(new Student('Edge', 'edge@au.edu.pk', '0002', 50).getResult());
console.log(new Student('Top', 'top@au.edu.pk', '0003', 100).getResult());
