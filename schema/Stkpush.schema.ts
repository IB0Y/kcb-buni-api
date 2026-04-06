import { z } from "zod";

export const stkPushSchema = z.object({
    phoneNumber: z
        .string({})
        .trim()
        .regex(
            /^2547\d{8}$/,
            "phoneNumber must be in international format: 2547XXXXXXXX"
        ),

    amount: z
        .number({ message: "amount must be a number" })
        .positive("amount must be greater than 0")
        .multipleOf(0.01, "amount must have at most 2 decimal places"),

    invoiceNumber: z
        .string()
        .trim()
        .min(1, "invoiceNumber cannot be empty")
        .optional(),

    transactionDescription: z
        .string()
        .trim()
        .max(100, "transactionDescription must be 100 characters or fewer")
        .optional(),
});

export type StkPushInput = z.infer<typeof stkPushSchema>;