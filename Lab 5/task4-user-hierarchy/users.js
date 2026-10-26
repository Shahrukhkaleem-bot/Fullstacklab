// Task 4 - University User Hierarchy and Dynamic this
//
//   Person
//     +-- Student
//     +-- FacultyMember

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Person {
  // constructor runs when we write `new Person(...)`; `this` is the new object being built
  constructor(name, email) {
    if (typeof name !== 'string' || name.trim() === '') throw new TypeError('name is required');
    if (typeof email !== 'string' || !EMAIL.test(email)) throw new TypeError(`"${email}" is not a valid email`);
    this.name = name.trim();
    this.email = email.trim().toLowerCase();
  }

  // `this` is decided when the method is CALLED, not where it is written
  introduce() {
    return `Hi, I am ${this.name} (${this.email}).`;
  }

  get role() {
    return 'Person';
  }
}

export class Student extends Person {
  constructor(name, email, rollNo, marks) {
    super(name, email); // must run before `this` can be used in a subclass
    if (typeof rollNo !== 'string' || !/^\d{4,10}$/.test(rollNo)) throw new TypeError(`rollNo "${rollNo}" must be 4-10 digits`);
    if (typeof marks !== 'number' || Number.isNaN(marks)) throw new TypeError('marks must be a number');
    if (marks < 0 || marks > 100) throw new RangeError(`marks ${marks} must be between 0 and 100`);
    this.rollNo = rollNo;
    this.marks = marks;
  }

  // overrides Person.introduce but reuses it through super
  introduce() {
    return `${super.introduce()} I am a student, roll no ${this.rollNo}.`;
  }

  getResult() {
    const m = this.marks;
    let grade;
    if (m >= 85) grade = 'A';
    else if (m >= 80) grade = 'A-';
    else if (m >= 75) grade = 'B+';
    else if (m >= 70) grade = 'B';
    else if (m >= 65) grade = 'B-';
    else if (m >= 60) grade = 'C+';
    else if (m >= 50) grade = 'C';
    else grade = 'F';
    return { rollNo: this.rollNo, marks: m, grade, status: m >= 50 ? 'PASS' : 'FAIL' };
  }

  get role() {
    return 'Student';
  }
}

export class FacultyMember extends Person {
  constructor(name, email, employeeId, department) {
    super(name, email);
    if (typeof employeeId !== 'string' || employeeId.trim() === '') throw new TypeError('employeeId is required');
    if (typeof department !== 'string' || department.trim() === '') throw new TypeError('department is required');
    this.employeeId = employeeId.trim();
    this.department = department.trim();
  }

  introduce() {
    return `${super.introduce()} I teach in the ${this.department} department (employee ${this.employeeId}).`;
  }

  get role() {
    return 'Faculty';
  }
}
