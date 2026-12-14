// Same limits and permissions as the API. The server still enforces all of them;
// these only let the screens give quick feedback and hide impossible actions.
export const STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'];
export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
export const STATUS_COLORS = { OPEN: 'primary', ASSIGNED: 'info', IN_PROGRESS: 'warning', RESOLVED: 'success', CLOSED: 'secondary', CANCELLED: 'dark' };
export const PRIORITY_COLORS = { LOW: 'secondary', MEDIUM: 'warning', HIGH: 'danger' };
export const MAX_JOBS = 3;

export const label = (value) => value.toLowerCase().split('_').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
export const formatDate = (value) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function lengthError(value, min, max, name) {
  const length = value.trim().length;
  return length < min || length > max ? `${name} must be ${min}-${max} characters` : '';
}

export function emailError(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? '' : 'Enter a valid email address';
}

export function passwordError(value) {
  if (value.length < 8 || value.length > 72) return 'Password must be 8-72 characters';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return 'Password must contain a letter and a digit';
  return '';
}

const REQUEST_LIMITS = { title: [5, 100, 'Title'], description: [20, 1000, 'Description'], building: [2, 80, 'Building'], room: [1, 30, 'Room'] };

export function requestErrors(form) {
  const errors = {};
  for (const [field, [min, max, name]] of Object.entries(REQUEST_LIMITS)) {
    const message = lengthError(form[field], min, max, name);
    if (message) errors[field] = message;
  }
  if (!form.categoryId) errors.categoryId = 'Choose a category';
  return errors;
}

/** Which workflow actions this user may take on this request. */
export function allowedActions(user, request) {
  const { status } = request;
  if (user.role === 'DISPATCHER') return status === 'OPEN' ? ['assign'] : [];
  if (user.role === 'TECHNICIAN') {
    if (request.assignment?.technicianId !== user.id) return [];
    return { ASSIGNED: ['start'], IN_PROGRESS: ['resolve'] }[status] ?? [];
  }
  if (request.requesterId !== user.id) return [];
  if (status === 'OPEN') return ['edit', 'cancel'];
  if (status === 'RESOLVED') return ['close', 'reopen'];
  if (status === 'CLOSED' && !request.feedback) return ['feedback'];
  return [];
}
