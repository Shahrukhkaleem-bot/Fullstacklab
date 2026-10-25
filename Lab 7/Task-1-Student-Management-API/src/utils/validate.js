// Small validation helper so every module checks input the same way.
//
// rules = { fieldName: { type, required, min, max, pattern, oneOf, message } }
// validate(body, rules, { partial }) returns { value, errors }
//   - partial: true is used for PUT updates, where only the sent fields are checked

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function checkField(name, raw, rule) {
  if (rule.type === 'string') {
    if (typeof raw !== 'string') return `${name} must be text`;
    const value = raw.trim();
    if (rule.min && value.length < rule.min) return `${name} must be at least ${rule.min} characters`;
    if (rule.max && value.length > rule.max) return `${name} must be at most ${rule.max} characters`;
    if (rule.pattern && !rule.pattern.test(value)) return rule.message || `${name} has an invalid format`;
    if (rule.oneOf && !rule.oneOf.includes(value)) return `${name} must be one of: ${rule.oneOf.join(', ')}`;
    return { value };
  }
  if (rule.type === 'email') {
    if (typeof raw !== 'string' || !EMAIL.test(raw.trim())) return `${name} must be a valid email address`;
    return { value: raw.trim().toLowerCase() };
  }
  if (rule.type === 'date') {
    if (typeof raw !== 'string' || !DATE.test(raw) || Number.isNaN(Date.parse(raw))) return `${name} must be a date like 2026-10-25`;
    return { value: raw };
  }
  if (rule.type === 'integer' || rule.type === 'number') {
    const value = Number(raw);
    if (raw === '' || raw === null || Number.isNaN(value)) return `${name} must be a number`;
    if (rule.type === 'integer' && !Number.isInteger(value)) return `${name} must be a whole number`;
    if (rule.min !== undefined && value < rule.min) return `${name} must be at least ${rule.min}`;
    if (rule.max !== undefined && value > rule.max) return `${name} must be at most ${rule.max}`;
    return { value };
  }
  return { value: raw };
}

function validate(body, rules, { partial = false } = {}) {
  const errors = [];
  const value = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { value, errors: ['Request body must be a JSON object'] };
  }
  for (const [name, rule] of Object.entries(rules)) {
    const raw = body[name];
    const missing = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
    if (missing) {
      if (rule.required && !partial) errors.push(`${name} is required`);
      continue;
    }
    const result = checkField(name, raw, rule);
    if (typeof result === 'string') errors.push(result);
    else value[name] = result.value;
  }
  if (partial && Object.keys(value).length === 0 && errors.length === 0) {
    errors.push(`Send at least one field to update: ${Object.keys(rules).join(', ')}`);
  }
  return { value, errors };
}

// error with an HTTP status, handled by the error middleware in app.js
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'id must be a positive whole number');
  return id;
}

module.exports = { validate, HttpError, parseId };
