import express from "express";
import paymentRoutes from "./routes/paymentRoute";
const app = express();

//used express.raw() to handle the webhook request from payment providers, which sends 
// the payload as raw bytes, a format that is not automatically parsed by Express. 
app.use("/webhooks", express.raw({ type: "application/json" }), paymentRoutes);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(3000, () => console.log("API listening on http://localhost:3000"));
