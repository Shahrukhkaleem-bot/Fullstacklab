// Input validation shared by all routes.
// rules = { field: { type, required, min, max, pattern, oneOf, message } }
// validate(body, rules, { partial }) -> { value, errors }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  if (rule.type === 'integer') {
    const value = Number(raw);
    if (raw === '' || typeof raw === 'boolean' || !Number.isInteger(value)) return `${name} must be a whole number`;
    if (rule.min !== undefined && value < rule.min) return `${name} must be at least ${rule.min}`;
    if (rule.max !== undefined && value > rule.max) return `${name} must be at most ${rule.max}`;
    return { value };
  }
  return { value: raw };
}

function validate(body, rules, { partial = false } = {}) {
  const errors = [];
  const value = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { value, errors: ['Request body must be a JSON object'] };
  for (const [name, rule] of Object.entries(rules)) {
    const raw = body[name];
    if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
      if (rule.required && !partial) errors.push(`${name} is required`);
      continue;
    }
    const result = checkField(name, raw, rule);
    if (typeof result === 'string') errors.push(result);
    else value[name] = result.value;
  }
  if (partial && !errors.length && !Object.keys(value).length) errors.push(`Send at least one field: ${Object.keys(rules).join(', ')}`);
  return { value, errors };
}

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// throws a 400 with the list of problems if the body is invalid
function validOrThrow(body, rules, options) {
  const { value, errors } = validate(body, rules, options);
  if (errors.length) throw new HttpError(400, 'Validation failed', errors);
  return value;
}

function parseId(raw, label = 'id') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, `${label} must be a positive whole number`);
  return id;
}

module.exports = { validate, validOrThrow, HttpError, parseId };
