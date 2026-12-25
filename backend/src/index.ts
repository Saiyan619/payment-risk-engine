import express, { ErrorRequestHandler } from "express";
import webhookRoutes from "./routes/webhookRoute";
import paymentRoutes from "./routes/paymentRoute";
import statsRoutes from "./routes/statsRoute";
const app = express();

//used express.raw() to handle the webhook request from payment providers, which sends 
// the payload as raw bytes, a format that is not automatically parsed by Express. 
// It must come before express.json(), which would otherwise parse the body first.
app.use("/api/webhooks", express.raw({ type: "application/json" }), webhookRoutes);

app.use(express.json());

// Every route starts with /api
app.use("/api/payments", paymentRoutes);  // list payments, view one, approve or block
app.use("/api/stats", statsRoutes);        // counts for the dashboard

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Unknown /api routes get a JSON 404 instead of Express's HTML page
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Express 5 sends errors thrown in async handlers here.
// Errors like invalid JSON carry their own status (400); anything else is a 500.
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = err.status ?? err.statusCode ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? "Internal server error" : err.message });
};
app.use(errorHandler);

app.listen(3000, () => console.log("API listening on http://localhost:3000"));
