// Default export: the Student class used by the transcript service

import { calculateAverage, calculateGPA, calculateGrade } from './gradeUtils.js';

export default class Student {
  constructor(id, name, courses = []) {
    this.id = id;
    this.name = name;
    this.courses = courses.map(({ code, marks, creditHours = 3 }) => ({ code, marks, creditHours }));
  }

  get average() {
    return calculateAverage(this.courses.map((c) => c.marks));
  }

  get gpa() {
    return calculateGPA(this.courses);
  }

  toReport() {
    return {
      id: this.id,
      name: this.name,
      courses: this.courses.map((c) => ({ ...c, grade: calculateGrade(c.marks) })),
      average: this.average,
      gpa: this.gpa
    };
  }
}
