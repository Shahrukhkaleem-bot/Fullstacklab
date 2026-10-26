// Task 7 - Promise-Based Multi-Service Registration Engine
// Every service returns a Promise created with new Promise((resolve, reject) => ...).
// Timers pass their values straight to resolve/reject: setTimeout(resolve, ms, value).

export class ServiceError extends Error {
  constructor(service, message) {
    super(message);
    this.name = 'ServiceError';
    this.service = service;
  }
}

export function createSampleData() {
  return {
    students: {
      101: { id: 101, name: 'Ali', email: 'ali@au.edu.pk', phone: '03001234567', completed: ['CS301', 'CS302'] },
      102: { id: 102, name: 'Sara', email: 'sara@au.edu.pk', phone: '', completed: ['CS301'] },
      103: { id: 103, name: 'Usman', email: 'usman@au.edu.pk', phone: '03111234567', completed: ['CS301', 'CS302'] }
    },
    courses: {
      CS401: { code: 'CS401', title: 'Web Engineering', prerequisites: ['CS301', 'CS302'], capacity: 2, registered: [] },
      CS402: { code: 'CS402', title: 'Cloud Computing', prerequisites: ['CS301'], capacity: 1, registered: [103] }
    },
    auditLog: [],
    outbox: []
  };
}

export class RegistrationServices {
  constructor(data = createSampleData(), { delay = 40 } = {}) {
    this.data = data;
    this.delay = delay;
  }

  getStudent(studentId) {
    return new Promise((resolve, reject) => {
      const student = this.data.students[studentId];
      if (!student) setTimeout(reject, this.delay, new ServiceError('getStudent', `Student ${studentId} does not exist`));
      else setTimeout(resolve, this.delay, { ...student });
    });
  }

  // takes the previous stage's result and adds the course to it
  getCourse({ student, courseCode }) {
    return new Promise((resolve, reject) => {
      const course = this.data.courses[courseCode];
      if (!course) setTimeout(reject, this.delay, new ServiceError('getCourse', `Course ${courseCode} does not exist`));
      else setTimeout(resolve, this.delay, { student, course });
    });
  }

  checkPrerequisites({ student, course }) {
    return new Promise((resolve, reject) => {
      const missing = course.prerequisites.filter((code) => !student.completed.includes(code));
      if (missing.length) {
        setTimeout(reject, this.delay, new ServiceError('checkPrerequisites', `${student.name} is missing ${missing.join(', ')} for ${course.code}`));
      } else {
        setTimeout(resolve, this.delay, { student, course });
      }
    });
  }

  checkSeats({ student, course }) {
    return new Promise((resolve, reject) => {
      const seatsLeft = course.capacity - course.registered.length;
      if (seatsLeft <= 0) setTimeout(reject, this.delay, new ServiceError('checkSeats', `${course.code} is full`));
      else setTimeout(resolve, this.delay, { student, course, seatsLeft });
    });
  }

  registerStudent({ student, course }) {
    return new Promise((resolve, reject) => {
      if (course.registered.includes(student.id)) {
        setTimeout(reject, this.delay, new ServiceError('registerStudent', `${student.name} is already registered in ${course.code}`));
        return;
      }
      course.registered.push(student.id);
      setTimeout(resolve, this.delay, { studentId: student.id, course: course.code, status: 'REGISTERED', student });
    });
  }

  // post-registration services
  sendEmail(confirmation) {
    return new Promise((resolve, reject) => {
      const { email } = confirmation.student;
      if (!email) setTimeout(reject, this.delay, new ServiceError('Email', 'student has no email address'));
      else {
        this.data.outbox.push({ type: 'email', to: email, course: confirmation.course });
        setTimeout(resolve, this.delay, `Email sent to ${email}`);
      }
    });
  }

  sendSMS(confirmation) {
    return new Promise((resolve, reject) => {
      const { phone } = confirmation.student;
      if (!/^03\d{9}$/.test(phone ?? '')) setTimeout(reject, this.delay * 2, new ServiceError('SMS', 'SMS gateway rejected the phone number'));
      else {
        this.data.outbox.push({ type: 'sms', to: phone, course: confirmation.course });
        setTimeout(resolve, this.delay * 2, `SMS sent to ${phone}`);
      }
    });
  }

  writeAuditLog(confirmation) {
    return new Promise((resolve) => {
      this.data.auditLog.push({ at: new Date().toISOString(), studentId: confirmation.studentId, course: confirmation.course, action: 'REGISTERED' });
      setTimeout(resolve, this.delay / 2, 'Audit entry written');
    });
  }

  // a course server for Part C: responds after `ms`, or fails after `ms`
  fetchCourseFromServer(serverName, courseCode, ms, shouldFail = false) {
    return new Promise((resolve, reject) => {
      const course = this.data.courses[courseCode];
      if (shouldFail || !course) setTimeout(reject, ms, new ServiceError(serverName, `${serverName} could not return ${courseCode}`));
      else setTimeout(resolve, ms, { server: serverName, course: { code: course.code, title: course.title } });
    });
  }
}

// Part A - the registration chain. Each .then RETURNS the next promise, so its result flows to the next stage.
export function registerWithChain(services, studentId, courseCode, log = []) {
  log.push(`start ${studentId} -> ${courseCode}`);
  return services.getStudent(studentId)
    .then((student) => {
      log.push(`got student ${student.name}`);
      return services.getCourse({ student, courseCode });
    })
    .then((ctx) => {
      log.push(`got course ${ctx.course.code}`);
      return services.checkPrerequisites(ctx);
    })
    .then((ctx) => {
      log.push('prerequisites ok');
      return services.checkSeats(ctx);
    })
    .then((ctx) => {
      log.push(`${ctx.seatsLeft} seat(s) left`);
      return services.registerStudent(ctx);
    })
    .catch((error) => {
      log.push(`failed at ${error.service ?? 'unknown stage'}: ${error.message}`);
      throw error; // keep the chain rejected so the caller knows it failed
    })
    .finally(() => {
      log.push('chain finished'); // runs after success and failure, receives no value
    });
}

// The common mistake: a .then with braces but no `return`.
// The next stage receives `undefined` instead of the promise result, so the chain breaks.
export function brokenChain(services, studentId, courseCode) {
  return services.getStudent(studentId)
    .then((student) => {
      services.getCourse({ student, courseCode }); // missing return!
    })
    .then((ctx) => services.checkPrerequisites(ctx)); // ctx is undefined here
}

// Part B - independent services, report every outcome even if one fails
export function runPostRegistration(services, confirmation) {
  const jobs = [
    ['Email', services.sendEmail(confirmation)],
    ['SMS', services.sendSMS(confirmation)],
    ['Audit', services.writeAuditLog(confirmation)]
  ];
  return Promise.allSettled(jobs.map(([, promise]) => promise)).then((outcomes) =>
    outcomes.map((outcome, i) => ({
      service: jobs[i][0],
      status: outcome.status,
      ...(outcome.status === 'fulfilled' ? { result: outcome.value } : { reason: outcome.reason.message })
    })));
}

// Part C - first SUCCESSFUL result wins
export function getCourseFromAnyServer(services, courseCode, primaryMs, backupMs, primaryFails = false, backupFails = false) {
  return Promise.any([
    services.fetchCourseFromServer('Primary', courseCode, primaryMs, primaryFails),
    services.fetchCourseFromServer('Backup', courseCode, backupMs, backupFails)
  ]);
}

// Promise.race for comparison: first SETTLED result wins, even if it is a failure
export function getCourseWithRace(services, courseCode, primaryMs, backupMs, primaryFails = false) {
  return Promise.race([
    services.fetchCourseFromServer('Primary', courseCode, primaryMs, primaryFails),
    services.fetchCourseFromServer('Backup', courseCode, backupMs)
  ]);
}

export const COMBINATOR_NOTES = {
  allSettled: 'Part B uses Promise.allSettled: email, SMS and audit are independent, and we need the status of ALL of them. Promise.all would reject as soon as SMS fails and hide the other results.',
  any: 'Part C uses Promise.any: it resolves with the first server that SUCCEEDS and ignores a faster failure. It rejects (AggregateError) only if every server fails.',
  race: 'Promise.race is the wrong choice for Part C: it settles with whichever server answers first, so a quick error from one server would fail the request even though the other server was about to succeed.',
  all: 'Promise.all fits when every result is required and one failure should stop everything (Task 8 loads /users, /courses and /results that way).'
};
