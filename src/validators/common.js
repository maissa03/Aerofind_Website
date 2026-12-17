import Joi from "joi";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";
// Regex pour normaliser le numéro de vol : 2 à 3 alphanumériques + 1 à 4 chiffres + lettre facultative
export const flightNumberPattern = /^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$/i;

// Regex ObjectId MongoDB standard (24 caractères hexadécimaux)
export const objectIdPattern = /^[0-9a-fA-F]{24}$/;
// Nom : lettres (accents inclus), espaces simples autorisés entre les mots, 3 à 20 caractères
export const namePattern = /^\p{L}+(?: \p{L}+)*$/u;
export const nameField = Joi.string()
  .trim()
  .min(3)
  .max(20)
  .pattern(namePattern, { name: "invalidName" });
// Téléphone : chiffres uniquement, "+" optionnel au début

// Pays utilisé quand le numéro est saisi sans indicatif (+xxx)
const DEFAULT_PHONE_COUNTRY = "TN";

// Accepte une saisie souple, valide le numéro, puis le convertit en E.164 (+21620123456)

export const phoneField = Joi.string()
  .trim()
  .max(30)
  .pattern(/^[+0-9\s().-]+$/, { name: "invalidPhone" })
  .custom((value, helpers) => {
    // Éviter une deuxième erreur si le format est incorrect
    if (!/^[+0-9\s().-]+$/.test(value)) {
      return value;
    }

    const phone = parsePhoneNumberFromString(value, DEFAULT_PHONE_COUNTRY);

    if (!phone || !phone.isValid()) {
      return helpers.error("phone.invalid");
    }

    return phone.number;
  })
  .messages({
    "phone.invalid": "{{#label}} is not a valid phone number",
  });

export const passwordField = Joi.string()
  .min(8)
  .max(128)
  .pattern(/[a-z]/, { name: "noLowercase" })
  .pattern(/[A-Z]/, { name: "noUppercase" })
  .pattern(/[0-9]/, { name: "noDigit" })
  .pattern(/[^A-Za-z0-9]/, { name: "noSpecial" });
// Mot de passe : 1 minuscule, 1 majuscule, 1 chiffre, 1 caractère spécial
export const passwordPattern =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;
/**
 * Schéma commun de pagination pour les requêtes GET avec query
 */
export const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  sort: Joi.string().optional(),
}).options({ allowUnknown: true });

/**
 * Schéma de validation d'un identifiant dans req.params
 */
export const idParamSchema = Joi.object({
  id: Joi.string().pattern(objectIdPattern).required(),
});

export default {
  flightNumberPattern,
  objectIdPattern,
  paginationSchema,
  idParamSchema,
  flightNumberPattern,
  objectIdPattern,
  namePattern,
  passwordPattern,
  paginationSchema,
  idParamSchema,
  nameField,
  phoneField,
  passwordField,
};
