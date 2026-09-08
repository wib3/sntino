import { z } from "zod";

/** Keep phone comparisons reliable: strip everything but digits. */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

const phone = z
  .string()
  .trim()
  .min(7, "Enter a phone number we can reach you at.")
  .max(24)
  .regex(/^[0-9+()\-\s.]+$/, "That doesn't look like a phone number.");

const optionalEmail = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.email("Enter a valid email, or leave blank.").optional()
);

export const bookingItemSchema = z.object({
  garment_label: z.string().trim().min(1, "Describe the garment.").max(60),
  service_id: z.string().trim().min(1, "Choose a service."),
  quantity: z.number().int().min(1).max(99),
});

export const bookingSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name.").max(120),
  phone,
  email: optionalEmail,
  address: z.string().trim().max(300).optional(),
  pickup_date: z.string().min(1, "Choose a pickup date."),
  pickup_time_window: z
    .string()
    .min(1, "Choose a pickup time window."),
  special_instructions: z.string().trim().max(1000).optional(),
  items: z
    .array(bookingItemSchema)
    .min(1, "Add at least one garment.")
    .max(30),
});

export const accountSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.email("Enter a valid email address."),
  phone,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(100),
});

export const serviceFormSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Service name is required.").max(120),
  description: z.string().trim().max(500).optional(),
  base_price: z.coerce
    .number({ message: "Price must be a number." })
    .nonnegative("Price can't be negative."),
  unit: z.string().trim().max(20).default("item"),
  is_active: z.boolean().default(true),
});

export type BookingInput = z.infer<typeof bookingSchema>;
export type BookingItemInput = z.infer<typeof bookingItemSchema>;
export type AccountInput = z.infer<typeof accountSchema>;
export type ServiceFormInput = z.infer<typeof serviceFormSchema>;

/** Turns a zod error into a single readable message (first issue). */
export function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check your input and try again.";
}
