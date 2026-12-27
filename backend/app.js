import { fileURLToPath } from "node:url";
import insights from "./routes/insights.js";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import vehicleRoutes from "./routes/vehicleRoutes.js";
import pucRoutes from "./routes/pucRoutes.js";
import {
  notFound,
  errorHandler,
} from "./middleware/errorMiddleware.js";
const app = express();
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://eco-drive-puc.vercel.app"
    ],
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get(process.env.SERVE_FRONTEND === "true" ? "/api/health" : "/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "EcoDrive Backend is Running!",
  });
});
app.use("/api/auth", authRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/puc", pucRoutes);
app.use("/api/insights", insights);
// Serve the SPA and API on the same origin behind an HTTPS host.
if (process.env.SERVE_FRONTEND === "true") {
  const dist = fileURLToPath(new URL("../frontend/dist/", import.meta.url));
  app.use(express.static(dist));
  app.get(/^\/(?!api(?:\/|$)|assets(?:\/|$)).*/, (req,res) => res.sendFile("index.html",{root:dist}));
}
app.use(notFound);
app.use(errorHandler);
export default app;