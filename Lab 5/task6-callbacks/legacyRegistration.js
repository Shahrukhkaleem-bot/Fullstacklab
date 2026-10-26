// Task 6 - Legacy Course Registration Service Using Callbacks
//
// Every operation uses the error-first convention: callback(error, value)
// and calls its callback EXACTLY ONCE through setTimeout(callback, delay, error, value).
// Passing the arguments to setTimeout means no wrapper/inner function is needed.
// No Promises and no async/await are used anywhere in this file.

const DELAY = 50; // ms, simulates the slow legacy system

export class RegistrationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RegistrationError';
    this.code = code;
  }
}

export function createSampleDatabase() {
  return {
    students: {
      101: { id: 101, name: 'Ali', completedCourses: ['CS301', 'CS302'] },
      102: { id: 102, name: 'Sara', completedCourses: ['CS301'] },
      103: { id: 103, name: 'Usman', completedCourses: ['CS301', 'CS302'] },
      104: { id: 104, name: 'Hina', completedCourses: ['CS301', 'CS302'] },
      105: { id: 105, name: 'Zoya', completedCourses: ['CS301', 'CS302'] }
    },
    courses: {
      CS401: { code: 'CS401', title: 'Web Engineering', prerequisites: ['CS301', 'CS302'], capacity: 3, registered: [104] },
      CS402: { code: 'CS402', title: 'Cloud Computing', prerequisites: ['CS301'], capacity: 1, registered: [104] },
      CS201: { code: 'CS201', title: 'Discrete Maths', prerequisites: [], capacity: 40, registered: [] }
    }
  };
}

export class LegacyRegistrationSystem {
  constructor(db = createSampleDatabase(), delay = DELAY) {
    this.db = db;
    this.delay = delay;
  }

  static checkCallback(callback) {
    // a missing callback is a programming error, so it is thrown immediately (it cannot be "called back")
    if (typeof callback !== 'function') throw new TypeError('callback must be a function');
  }

  // Stage 1
  loadStudent(studentId, callback) {
    LegacyRegistrationSystem.checkCallback(callback);
    const student = this.db.students[studentId];
    if (!student) {
      setTimeout(callback, this.delay, new RegistrationError('STUDENT_NOT_FOUND', `Student ${studentId} does not exist`));
      return;
    }
    setTimeout(callback, this.delay, null, { ...student, completedCourses: [...student.completedCourses] });
  }

  // Stage 2
  checkPrerequisites(student, courseCode, callback) {
    LegacyRegistrationSystem.checkCallback(callback);
    const course = this.db.courses[courseCode];
    if (!course) {
      setTimeout(callback, this.delay, new RegistrationError('COURSE_NOT_FOUND', `Course ${courseCode} does not exist`));
      return;
    }
    const missing = course.prerequisites.filter((code) => !student.completedCourses.includes(code));
    if (missing.length > 0) {
      setTimeout(callback, this.delay, new RegistrationError('PREREQUISITE_MISSING',
        `${student.name} has not completed the prerequisite(s) for ${courseCode}: ${missing.join(', ')}`));
      return;
    }
    setTimeout(callback, this.delay, null, { student, courseCode });
  }

  // Stage 3
  checkAvailableSeats(courseCode, callback) {
    LegacyRegistrationSystem.checkCallback(callback);
    const course = this.db.courses[courseCode];
    const seatsLeft = course.capacity - course.registered.length;
    if (seatsLeft <= 0) {
      setTimeout(callback, this.delay, new RegistrationError('COURSE_FULL', `${courseCode} is full (${course.capacity}/${course.capacity} seats taken)`));
      return;
    }
    setTimeout(callback, this.delay, null, { courseCode, seatsLeft });
  }

  // Stage 4 - this stage is meant to change the data (it records the registration)
  registerCourse(studentId, courseCode, callback) {
    LegacyRegistrationSystem.checkCallback(callback);
    const course = this.db.courses[courseCode];
    if (course.registered.includes(studentId)) {
      setTimeout(callback, this.delay, new RegistrationError('ALREADY_REGISTERED', `Student ${studentId} is already registered in ${courseCode}`));
      return;
    }
    course.registered.push(studentId);
    setTimeout(callback, this.delay, null, {
      studentId,
      course: courseCode,
      status: 'REGISTERED',
      seatsLeft: course.capacity - course.registered.length
    });
  }

  // The full dependent sequence. Each stage starts only inside the callback of the previous one,
  // and the first error is passed to `done` with `return`, so nothing after it runs.
  registerForCourse(studentId, courseCode, done) {
    LegacyRegistrationSystem.checkCallback(done);

    this.loadStudent(studentId, (loadError, student) => {
      if (loadError) return done(loadError);

      this.checkPrerequisites(student, courseCode, (prereqError) => {
        if (prereqError) return done(prereqError);

        this.checkAvailableSeats(courseCode, (seatError) => {
          if (seatError) return done(seatError);

          this.registerCourse(student.id, courseCode, (registerError, confirmation) => {
            if (registerError) return done(registerError);
            return done(null, confirmation);
          });
        });
      });
    });
  }
}

export const CALLBACK_EXPLANATION = `
Why dependent callback workflows get hard to maintain:
1. Nesting ("callback hell" / pyramid of doom): each stage can only start inside the callback of the
   previous stage, so every new step adds another level of indentation. Four steps are readable;
   ten steps push the real logic far to the right and make the order of operations hard to follow.
2. Repeated error handling: every level needs its own "if (error) return done(error)". Forgetting one
   check (or the return) lets the workflow continue after a failure, or calls done twice.
3. No single place to catch errors: try/catch around the outer call cannot catch errors thrown later
   inside a setTimeout callback, so each callback must handle and forward its own errors.
4. "Exactly once" is a manual promise: nothing stops a buggy function from calling its callback zero
   times (the workflow hangs) or twice (the next stage runs twice). The programmer must guarantee it.
5. Hard to change: inserting, removing or reordering a stage means re-indenting and rewiring the
   whole pyramid, and running independent steps in parallel needs hand-written counters.
Promises (Task 7) and async/await (Task 8) flatten this into a straight chain with one catch.`;
