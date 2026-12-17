import Joi from "joi";

import { nameField, phoneField, passwordField } from "./common.js";
export const registerSchema = Joi.object({
  name: nameField.required(),
  email: Joi.string().trim().email({ tlds: false }).required(),
  password: passwordField.required(),
  phone: phoneField.required(),
});

export const verifyEmailSchema = Joi.object({
  email: Joi.string().trim().email({ tlds: false }).required(),
  code: Joi.string().trim().length(6).required(),
});

export const resendVerificationSchema = Joi.object({
  email: Joi.string().trim().email({ tlds: false }).required(),
});

export const loginSchema = Joi.object({
  email: Joi.string().trim().email({ tlds: false }).required(),
  password: Joi.string().required(),
});

export const mfaVerifySchema = Joi.object({
  challengeId: Joi.string().trim().required(),
  code: Joi.string().trim().length(6).required(),
});

export const mfaResendSchema = Joi.object({
  challengeId: Joi.string().trim().required(),
});

export const forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().email({ tlds: false }).required(),
});

export const resetPasswordSchema = Joi.object({
  token: Joi.string().trim().required(),
  newPassword: passwordField.required(),
});

export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().trim().required(),
});

export const logoutSchema = Joi.object({
  refreshToken: Joi.string().trim().required(),
});
