import express from "express";
import paymentRoutes from "./routes/paymentRoute";
const app = express();


app.use("/webhooks", express.raw({ type: "application/json" }), paymentRoutes);
app.use(express.json());
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(3000, () => console.log("API listening on http://localhost:3000"));
