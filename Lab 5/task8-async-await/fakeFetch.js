// A fake fetch() for reproducible tests. It returns Promise<Response-like object> just like real fetch:
//   { ok, status, statusText, url, json(), text() }
// Routes:
//   /users /courses /results  -> 200 with JSON (after `delay` ms)
//   /missing                  -> 404
//   /server-error             -> 500
//   /network-failure          -> rejects with TypeError('fetch failed'), like real fetch when offline
//   /invalid-json             -> 200, but json() rejects with SyntaxError
//   /slow                     -> 200 after `slowDelay` ms (used to test timeouts)
// It also honours options.signal (AbortController), rejecting with an AbortError.

export const SAMPLE_DATA = {
  '/users': [
    { id: 1, name: 'Ali', department: 'CS', role: 'student' },
    { id: 2, name: 'Sara', department: 'CS', role: 'student' },
    { id: 3, name: 'Usman', department: 'SE', role: 'student' },
    { id: 4, name: 'Hina', department: 'AI', role: 'student' },
    { id: 5, name: 'Ahmed', department: 'SE', role: 'student' },
    { id: 6, name: 'Zoya', department: 'AI', role: 'student' },
    { id: 90, name: 'Dr Mehdi Hassan', department: 'CS', role: 'faculty' }
  ],
  '/courses': [
    { code: 'CS301', title: 'Full Stack Web Development' },
    { code: 'CS302', title: 'Design and Analysis of Algorithms' },
    { code: 'CS303', title: 'Operating Systems' }
  ],
  '/results': [
    { userId: 1, course: 'CS301', marks: 82 },
    { userId: 1, course: 'CS302', marks: 76 },
    { userId: 2, course: 'CS301', marks: 91 },
    { userId: 2, course: 'CS302', marks: 88 },
    { userId: 3, course: 'CS301', marks: 47 },
    { userId: 3, course: 'CS303', marks: 52 },
    { userId: 4, course: 'CS301', marks: 73 },
    { userId: 5, course: 'CS301', marks: 64 },
    { userId: 5, course: 'CS303', marks: 38 },
    { userId: 6, course: 'CS301', marks: 91 }
  ]
};

const STATUS_TEXT = { 200: 'OK', 404: 'Not Found', 500: 'Internal Server Error' };

function makeResponse(url, status, body, bodyIsBroken = false) {
  const text = bodyIsBroken ? '{ "users": [ oops' : JSON.stringify(body);
  return {
    url,
    status,
    statusText: STATUS_TEXT[status] ?? '',
    ok: status >= 200 && status < 300,
    text: () => Promise.resolve(text),
    json: () => new Promise((resolve, reject) => {
      try {
        resolve(JSON.parse(text));
      } catch (err) {
        reject(err); // SyntaxError, the same as real response.json()
      }
    })
  };
}

function abortError() {
  return new DOMException('This operation was aborted', 'AbortError');
}

// stores the timer so an abort can cancel it; no inner functions keep any state
class PendingRequest {
  constructor(resolve, reject, signal) {
    this.resolve = resolve;
    this.reject = reject;
    this.signal = signal;
    this.timer = null;
    this.onAbort = this.onAbort.bind(this);
    this.finish = this.finish.bind(this);
  }

  onAbort() {
    clearTimeout(this.timer);
    this.reject(abortError());
  }

  finish(outcome) {
    this.signal?.removeEventListener('abort', this.onAbort);
    if (outcome instanceof Error) this.reject(outcome);
    else this.resolve(outcome);
  }

  schedule(ms, outcome) {
    if (this.signal?.aborted) {
      this.reject(abortError());
      return;
    }
    this.signal?.addEventListener('abort', this.onAbort, { once: true });
    this.timer = setTimeout(this.finish, ms, outcome);
  }
}

export function fakeFetch(url, { signal, delay = 60, slowDelay = 1500 } = {}) {
  return new Promise((resolve, reject) => {
    const request = new PendingRequest(resolve, reject, signal);
    const path = String(url).replace(/^https?:\/\/[^/]+/, '');

    if (path in SAMPLE_DATA) request.schedule(delay, makeResponse(url, 200, SAMPLE_DATA[path]));
    else if (path === '/missing') request.schedule(delay, makeResponse(url, 404, { error: 'not found' }));
    else if (path === '/server-error') request.schedule(delay, makeResponse(url, 500, { error: 'database down' }));
    else if (path === '/network-failure') request.schedule(delay, new TypeError('fetch failed'));
    else if (path === '/invalid-json') request.schedule(delay, makeResponse(url, 200, null, true));
    else if (path === '/slow') request.schedule(slowDelay, makeResponse(url, 200, { message: 'finally here' }));
    else request.schedule(delay, makeResponse(url, 404, { error: `no route ${path}` }));
  });
}
