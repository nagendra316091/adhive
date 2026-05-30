const { z } = require('zod');

exports.registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

exports.loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

exports.forgotPasswordSchema = z.object({ email: z.string().email() });

exports.resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8).max(128),
});
