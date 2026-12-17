import multer from "multer";

/**
 * Configuration Multer pour stockage en mémoire STRICT (aucun enregistrement sur disque)
 * Taille maximale : 5 Mo
 */
const storage = multer.memoryStorage();

export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 Mo
  },
});

export default uploadMedia;
