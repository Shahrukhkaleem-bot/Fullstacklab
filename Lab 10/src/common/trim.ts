import { Transform } from 'class-transformer';

/** Trims string fields before validation runs. */
export const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
