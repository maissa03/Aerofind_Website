import express from "express";
import helmet from "helmet";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import swaggerUi from "swagger-ui-express";

import { notFound } from "./middlewares/notFound.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import searchRoutes from "./routes/searchRoutes.js";
import declarationRoutes from "./routes/declarationRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import flightRoutes from "./routes/flightRoutes.js";
import airportRoutes from "./routes/airportRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import publicRoutes from "./routes/publicRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import premiumChatRoutes from "./routes/premiumChatRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const swaggerDocument = JSON.parse(
  fs.readFileSync(path.join(__dirname, "docs/swagger-output.json"), "utf8"),
);
const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => {
  res.status(200).json({
    message: "Bienvenue sur l'API AeroFind",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "API AeroFind opérationnelle",
  });
});
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/declarations", declarationRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/flights", flightRoutes);
app.use("/api/airports", airportRoutes);
app.use("/api/locations", locationRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/premium-chats", premiumChatRoutes);
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerDocument, { explorer: true }),
);
app.use(notFound);
app.use(errorHandler);
export default app;
