# KCB Buni Payment API

A Node.js + TypeScript REST API for integrating with [KCB Buni](https://buni.kcbgroup.com) payment gateway. Supports M-PESA STK Push, payment callbacks, and Instant Payment Notifications (IPN).

## Features

- 🔐 OAuth2 token generation with 55-minute in-memory caching
- 📲 M-PESA STK Push (Lipa na KCB)
- 🔔 Payment callback handling
- 🏦 Instant Payment Notification (IPN) for direct bank credits
- 🔍 Transaction status query
- ✅ Request validation with Zod
- 🌍 Environment-based config (sandbox + production ready)

## Tech Stack

- **Runtime**: Node.js 18
- **Language**: TypeScript
- **Framework**: Express
- **Validation**: Zod
- **HTTP client**: Axios
- **Auth**: KCB OAuth2 (Basic → Bearer token)

## Prerequisites

- Node.js 18+
- A KCB Buni developer account → [sandbox.buni.kcbgroup.com](https://sandbox.buni.kcbgroup.com)
- Your app subscribed to the **MpesaExpressAPIService** API on the Buni portal
- A public HTTPS callback URL (use [ngrok](https://ngrok.com) or [Tunnelmole](https://tunnelmole.com) locally)

## Getting Started

### 1. Clone the repo

```bash
git clone https://github.com/IB0Y/kcb-buni-api.git
cd payment-api
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Fill in your KCB credentials in `.env`:

```env
KCB_CONSUMER_KEY=your_consumer_key
KCB_CONSUMER_SECRET=your_consumer_secret
KCB_TOKEN_URL=https://accounts.buni.kcbgroup.com/oauth2/token
KCB_BASE_URL=https://uat.buni.kcbgroup.com
KCB_ORG_SHORT_CODE=522522
KCB_INVOICE_NUMBER=your_kcb_account_number
APP_BASE_URL=https://your-public-url.ngrok.io
PORT=3000
```

### 4. Run in development

```bash
npm run dev
```

## API Endpoints

### POST `/payments/stk-push`

Initiates an M-PESA STK push to a customer's phone.

**Request body:**

```json
{
  "phoneNumber": "2547XXXXXXXX",
  "amount": 100,
  "invoiceNumber": "INV-001",
  "transactionDescription": "Payment for order #001"
}
```

**Success response `200`:**

```json
{
  "message": "Success. Request accepted for processing",
  "checkoutRequestId": "ws_CO_17092025150413517708920430"
}
```

**Validation error `400`:**

```json
{
  "message": "Validation failed",
  "errors": [
    { "field": "phoneNumber", "message": "phoneNumber must be in international format: 2547XXXXXXXX" }
  ]
}
```

---

### POST `/payments/callback`

KCB posts the payment result here after the customer completes or cancels the STK push. This endpoint is called by KCB — not your frontend.

**Successful payment payload from KCB:**

```json
{
  "Body": {
    "stkCallback": {
      "MerchantRequestID": "...",
      "CheckoutRequestID": "ws_CO_...",
      "ResultCode": 0,
      "ResultDesc": "The service request is processed successfully.",
      "CallbackMetadata": {
        "Item": [
          { "Name": "Amount", "Value": 100 },
          { "Name": "MpesaReceiptNumber", "Value": "RBC12ABC34" },
          { "Name": "PhoneNumber", "Value": 254712345678 },
          { "Name": "TransactionDate", "Value": 20250101120000 }
        ]
      }
    }
  }
}
```

---

### POST `/payments/ipn`

Receives Instant Payment Notifications for direct bank credits to your KCB account.

---

### GET `/payments/query/:checkoutRequestId`

Queries the status of a pending STK push transaction.

**Example:**

```bash
GET /payments/query/ws_CO_17092025150413517708920430
```

## Project Structure

```
.
├── app.ts                        # Express app entry point
├── routes/
│   └── payment.router.ts         # Payment route definitions
├── kcbbuni.service.ts            # KCB Buni API service (auth + STK push)
├── middleware/
│   └── validate.ts               # Zod validation middleware
├── schemas/
│   └── stkPush.schema.ts         # STK push request schema
├── .env.example                  # Environment variable template
├── tsconfig.json
└── package.json
```

## Local Development with Tunneling

KCB requires a public HTTPS URL to send callbacks. For local development:

```bash
# Using ngrok
npx ngrok http 3000

# Using Tunnelmole
npx tunnelmole 3000
```

Copy the generated HTTPS URL and set it as `APP_BASE_URL` in your `.env`, then restart the server.

## Going to Production

1. Replace sandbox URLs in `.env`:
   - `KCB_BASE_URL=https://buni.kcbgroup.com`
2. Set `APP_BASE_URL` to your real domain (must be HTTPS)
3. Submit a go-live request to [buni@kcbgroup.com](mailto:buni@kcbgroup.com) with a signed request letter
4. KCB will review your sandbox implementation and approve production access

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `KCB_CONSUMER_KEY` | ✅ | OAuth2 client ID from Buni portal |
| `KCB_CONSUMER_SECRET` | ✅ | OAuth2 client secret from Buni portal |
| `KCB_TOKEN_URL` | ✅ | Token endpoint (provided by KCB) |
| `KCB_BASE_URL` | ✅ | API base URL (UAT or production) |
| `KCB_ORG_SHORT_CODE` | ✅ | M-PESA short code (default: 522522) |
| `KCB_INVOICE_NUMBER` | ✅ | Your KCB bank account number |
| `APP_BASE_URL` | ✅ | Your app's public URL for callbacks |
| `PORT` | ❌ | Server port (default: 3000) |

## Support

For KCB Buni API support: [buni@kcbgroup.com](mailto:buni@kcbgroup.com)

## License

MIT
