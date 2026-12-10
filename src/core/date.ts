import { z } from "zod";

/** A time in the saved data: an ISO 8601 string in UTC. */
export const dateSchema = z.iso.datetime().transform((value) => new Date(value));
