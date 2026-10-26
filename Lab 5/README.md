# Lab 5: CampusFlow core JavaScript

Node.js only: ES modules, no external packages, no DOM, no closures used as a technique.

```
npm run task1 ... npm run task8   run one task's demo (task5 runs main.js)
npm test                          23 tests with Node's built-in test runner
```

| Task | Folder | Main file |
|---|---|---|
| 1 Admission engine | `task1-admission` | `admission.js` |
| 2 Performance engine | `task2-performance` | `performance.js` |
| 3 Profile update | `task3-profile-update` | `profileService.js` |
| 4 User hierarchy | `task4-user-hierarchy` | `users.js` |
| 5 Transcripts (modules, JSON) | `task5-transcripts` | `main.js`, `Student.js`, `gradeUtils.js`, `transcriptService.js` |
| 6 Callbacks | `task6-callbacks` | `legacyRegistration.js` |
| 7 Promises | `task7-promises` | `promiseServices.js` |
| 8 async/await | `task8-async-await` | `dashboard.js`, `fakeFetch.js` |

## Decisions and explanations

**Task 1: SELECTED vs WAITING.** An eligible applicant (merit >= 70, entry test >= 60, intermediate >= 60) is
SELECTED only when merit reaches the program's closing merit (BSCS 80, BSAI 82, BSSE 78, BSIT 75) **and** the fee is
paid. Otherwise the applicant is WAITING. Invalid data is checked first, so merit is never calculated for it.

**Task 2: mutating methods.** `sort()` changes the array it is called on, so it is only called on a copy made with
`slice()`. The demo proves the original array is unchanged.

**Task 3: reference challenge.** Original vs updated object, address and contact are all **different** references:
the update builds a new outer object with spread, and rebuilds `address` and `contact` the same way. A shallow copy
(`{...student}`) alone would leave `address` and `contact` shared, so editing the copy's city would change the
original too. `??` is used instead of `||` so that `0` and `false` are kept.

**Task 4: detached methods.** `const fn = student.introduce; fn()` has no object before the dot, so `this` is
`undefined` (class bodies and ES modules are strict mode) and `this.name` throws a TypeError.
`introduce.bind(student)` fixes `this` permanently. `call()` runs a method once with a chosen `this`.

**Task 6: why callback workflows get hard to maintain.** Each dependent stage must start inside the previous
callback, so nesting grows with every step. Every level repeats `if (error) return done(error)`; one forgotten check
lets the workflow continue after a failure. `try/catch` cannot catch errors thrown later inside a timer callback.
"Call the callback exactly once" is only a convention the programmer must keep.

**Task 7: combinators.** `Promise.allSettled` for email, SMS and audit (independent, need every status).
`Promise.any` for the two course servers: it takes the first *successful* result and ignores a quicker failure,
while `Promise.race` would settle with that failure.

**Task 8: concurrency and timeouts.** The three calls start together and are awaited with `Promise.all`
(about 80 ms instead of about 200 ms sequentially). `fetchWithTimeout` aborts with `AbortController` and clears the
timer in `finally`, so no timer is left running. Failures are separated into `HttpError`, `NetworkError`,
`InvalidJSONError` and `TimeoutError`.
