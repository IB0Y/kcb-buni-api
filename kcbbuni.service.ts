import axios, { AxiosInstance } from "axios";
import dotenv from "dotenv";

dotenv.config();

// Types 

export interface StkPushPayload {
    phoneNumber: string;   // e.g. "254712345678"
    amount: number;
    invoiceNumber: string; // Your KCB bank account or reference number
    callbackUrl: string;
    transactionDescription?: string;
    orgShortCode?: string; // Default: 522522 (KCB shared short code)
}

export interface StkPushResponse {
    response: {
        MerchantRequestID: string;
        ResponseCode: string;
        CustomerMessage: string;
        CheckoutRequestID: string;
        ResponseDescription: string;
    };
    header: {
        statusCode: string;
        statusDescription: string;
    };
}

export interface IpnPayload {
    transactionId: string;
    amount: number;
    currency: string;
    status: string;
    timestamp: string;
    phoneNumber?: string;
    accountReference?: string;
    [key: string]: unknown; // KCB may include additional fields
}

//KCB Buni Service

export class KcbBuniService {
    private readonly http: AxiosInstance;
    private readonly consumerKey: string;
    private readonly consumerSecret: string;
    private readonly orgShortCode: string;
    private readonly invoiceNumber: string;

    // Simple in-memory token cache — swap for Redis in production
    private cachedToken: string | null = null;
    private tokenExpiresAt: number = 0;

    constructor() {
        this.consumerKey = process.env.KCB_CONSUMER_KEY!;
        this.consumerSecret = process.env.KCB_CONSUMER_SECRET!;
        this.orgShortCode = process.env.KCB_ORG_SHORT_CODE ?? "522522";
        this.invoiceNumber = process.env.KCB_INVOICE_NUMBER!;

        if (!this.consumerKey || !this.consumerSecret || !this.invoiceNumber) {
            throw new Error(
                "Missing KCB Buni config. Set KCB_CONSUMER_KEY, KCB_CONSUMER_SECRET, KCB_INVOICE_NUMBER in .env"
            );
        }

        this.http = axios.create({
            baseURL: process.env.KCB_BASE_URL ?? "https://accounts.buni.kcbgroup.com/oauth2",
            timeout: 15_000,
        });
    }

    // Auth

    async getAccessToken(): Promise<string> {
        const now = Date.now();

        if (this.cachedToken && now < this.tokenExpiresAt) {
            return this.cachedToken;
        }

        const credentials = Buffer.from(
            `${this.consumerKey}:${this.consumerSecret}`
        ).toString("base64");

        const tokenUrl = process.env.KCB_TOKEN_URL ?? "https://accounts.buni.kcbgroup.com/oauth2/token";

        const { data } = await axios.post(
            tokenUrl,
            new URLSearchParams({ grant_type: "client_credentials" }),
            {
                headers: {
                    Authorization: `Basic ${credentials}`,
                    "Content-Type": "application/x-www-form-urlencoded",
                },
            }
        );

        this.cachedToken = data.access_token as string;
        this.tokenExpiresAt = now + 55 * 60 * 1000;

        return this.cachedToken;
    }

    // STK Push

    async initiateStkPush(payload: StkPushPayload): Promise<StkPushResponse> {
        const token = await this.getAccessToken();

        const { data } = await this.http.post<StkPushResponse>(
            "/mm/api/request/1.0.0/stkpush",
            {
                phoneNumber: payload.phoneNumber,
                amount: String(payload.amount),
                invoiceNumber: payload.invoiceNumber ?? this.invoiceNumber,
                sharedShortCode: true,
                orgShortCode: payload.orgShortCode ?? this.orgShortCode,
                orgPassKey: "",
                callbackUrl: payload.callbackUrl,
                transactionDescription: payload.transactionDescription ?? "Payment",
            },
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
            }
        );

        return data;
    }

    // Query transaction status

    async queryTransaction(checkoutRequestId: string): Promise<unknown> {
        const token = await this.getAccessToken();

        const { data } = await this.http.get(
            `/mm/api/request/1.0.0/query/${checkoutRequestId}`,
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );

        return data;
    }
}