import mongoose from "mongoose";

const connectDB = async () => {
  try {
    const connection = await mongoose.connect(process.env.MONGODB_URI);

    console.log(`MongoDB connecté : ${connection.connection.host}`);
  } catch (error) {
    console.error("Erreur de connexion MongoDB :", error.message);

    throw error;
  }
};

export default connectDB;
