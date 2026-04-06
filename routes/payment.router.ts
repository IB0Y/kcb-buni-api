import { Router, Request, Response } from "express";
import { z } from "zod";
import { IpnPayload, KcbBuniService } from "../kcbbuni.service";
import { validate } from "../middleware/validate-schema";
import { stkPushSchema } from "../schema/Stkpush.schema";


const router = Router();
const kcb = new KcbBuniService();


// Initiate an M-PESA STK push to a customer's phone

router.post(
    "/stk-push",
    validate(stkPushSchema),
    async (req: Request, res: Response) => {
        try {
            const callbackUrl = `${process.env.APP_BASE_URL}/payments/callback`;

            const result = await kcb.initiateStkPush({
                ...req.body,
                callbackUrl,
                invoiceNumber: req.body.invoiceNumber ?? process.env.KCB_INVOICE_NUMBER!,
            });

            const { ResponseCode, CheckoutRequestID, CustomerMessage } =
                result.response;

            if (ResponseCode !== "0") {
                return res.status(400).json({
                    message: "STK Push failed",
                    details: result,
                });
            }

            return res.status(200).json({
                message: CustomerMessage,
                checkoutRequestId: CheckoutRequestID,
            });
        } catch (err: any) {
            console.error("[KCB STK Push Error]", err?.response?.data ?? err.message);
            return res.status(500).json({ message: "Payment initiation failed" });
        }
    }
);

// ─── POST /payments/callback ──────────────────────────────────────────────────
// KCB calls this endpoint after the customer completes (or cancels) payment.
// No auth required — KCB posts here directly.
// Respond with 200 immediately; process asynchronously.

router.post("/callback", async (req: Request, res: Response) => {
    // Always acknowledge immediately — KCB will retry if you don't respond fast
    console.log("called");
    
    res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Accepted",
    });

    const payload = req.body as {
        ResultCode: string;
        ResultDesc: string;
        Body?: {
            stkCallback?: {
                MerchantRequestID: string;
                CheckoutRequestID: string;
                ResultCode: number;
                ResultDesc: string;
                CallbackMetadata?: {
                    Item: Array<{ Name: string; Value: unknown }>;
                };
            };
        };
    };

    const callback = payload?.Body?.stkCallback;

    if (!callback) {
        console.warn("[KCB Callback] Unexpected payload shape:", payload);
        return;
    }

    const { CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } =
        callback;

    if (ResultCode !== 0) {
        // Payment was cancelled or failed
        console.log(
            `[KCB Callback] Payment failed — CheckoutRequestID: ${CheckoutRequestID}, Reason: ${ResultDesc}`
        );
        // TODO: update your transactions table: status = 'failed'
        return;
    }

    // Extract metadata from successful payment
    const meta: Record<string, unknown> = {};
    CallbackMetadata?.Item.forEach(({ Name, Value }) => {
        meta[Name] = Value;
    });

    console.log("[KCB Callback] Successful payment metadata:", meta);
    // meta.Amount, meta.MpesaReceiptNumber, meta.PhoneNumber, meta.TransactionDate

    // TODO: persist to DB — update transaction status = 'completed', store receipt number
});

// ─── POST /payments/ipn ───────────────────────────────────────────────────────
// Instant Payment Notification — for direct bank credits (non-STK Push).
// KCB posts to this endpoint when your account receives a credit.

router.post("/ipn", async (req: Request, res: Response) => {
    const ipn = req.body as IpnPayload;

    console.log("[KCB IPN] Received:", ipn);

    // IPN requires this exact acknowledgment payload
    res.status(200).json({
        status: "received",
        transactionId: ipn.transactionId,
    });

    // TODO: validate the transaction against your records and update DB
});

// ─── GET /payments/query/:checkoutRequestId ───────────────────────────────────
// Manually query the status of a pending STK Push transaction

router.get("/query/:checkoutRequestId", async (req: Request, res: Response) => {
    try {
        const result = await kcb.queryTransaction(req.params.checkoutRequestId as string);
        return res.status(200).json(result);
    } catch (err: any) {
        console.error("[KCB Query Error]", err?.response?.data ?? err.message);
        return res.status(500).json({ message: "Query failed" });
    }
});

export {
    router as paymentRoutes
}
