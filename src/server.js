import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Serveur AeroFind démarré sur http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Erreur au démarrage du serveur :", error.message);
    process.exit(1);
  }
};

startServer();
