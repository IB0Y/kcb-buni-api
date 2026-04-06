import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { paymentRoutes } from './routes/payment.router';


dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());


//routes
app.use("/payments", paymentRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});