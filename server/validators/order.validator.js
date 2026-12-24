const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const phoneSchema = z
  .string({ required_error: "Phone is required" })
  .trim()
  .refine(
    (v) => /^\+?[\d\s()-]+$/.test(v) && v.replace(/\D/g, "").length >= 10 && v.replace(/\D/g, "").length <= 15,
    "Enter a valid phone number (10–15 digits)",
  );

const postalCodeSchema = z
  .string({ required_error: "Postal code is required" })
  .trim()
  .refine(
    (v) => /^(?=.*\d)[A-Za-z0-9\s-]{4,10}$/.test(v),
    "Enter a valid postal code",
  );

const shippingAddressSchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Name must be at least 2 characters"),
  phone: phoneSchema,
  street: z
    .string({ required_error: "Street is required" })
    .trim()
    .min(3, "Street must be at least 3 characters"),
  city: z
    .string({ required_error: "City is required" })
    .trim()
    .min(2, "City must be at least 2 characters"),
  state: z
    .string({ required_error: "State is required" })
    .trim()
    .min(2, "State must be at least 2 characters"),
  postalCode: postalCodeSchema,
  country: z
    .string()
    .trim()
    .default("India"),
});

const createOrderSchema = z.object({
  shippingAddress: shippingAddressSchema,
  paymentMethod: z.enum(["Razorpay", "COD"]).optional().default("Razorpay"),
});

const orderIdParamsSchema = z.object({
  orderId: z
    .string({ required_error: "Order ID is required" })
    .regex(objectIdRegex, "Invalid order ID"),
});

module.exports = {
  createOrderSchema,
  orderIdParamsSchema,
  shippingAddressSchema,
  phoneSchema,
  postalCodeSchema,
};
