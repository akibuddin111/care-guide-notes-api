const { z } = require('zod');
const mongoose = require('mongoose');

const email = z
  .string({ message: 'Email must be a string' })
  .trim()
  .toLowerCase()
  .email('Invalid email address');

// bcrypt silently truncates inputs longer than 72 bytes
const password = z
  .string({ message: 'Password must be a string' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

const nameSchema = z
  .string({ message: 'Name must be a string' })
  .trim()
  .min(1, 'Name is required')
  .max(100, 'Name must be at most 100 characters');

const roleSchema = z.enum(['user', 'admin'], {
  message: 'Role must be either user or admin',
});

const interestsSchema = z
  .array(
    z
      .string({ message: 'Each interest must be a string' })
      .trim()
      .toLowerCase()
      .min(1, 'Interest cannot be empty')
      .max(50, 'Interest must be at most 50 characters')
  )
  .max(20, 'Maximum 20 interests allowed')
  .transform((arr) => [...new Set(arr)]);

const registerSchema = z.object({
  name: nameSchema,
  email,
  password,
  interests: interestsSchema.optional(),
});

const createUserSchema = z.object({
  name: nameSchema,
  email,
  password,
  role: roleSchema.optional().default('user'),
  interests: interestsSchema.optional(),
});

const updateUserSchema = z
  .object({
    name: nameSchema.optional(),
    email: email.optional(),
    role: roleSchema.optional(),
    interests: interestsSchema.optional(),
    password: password.optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.email !== undefined ||
      data.role !== undefined ||
      data.interests !== undefined ||
      data.password !== undefined,
    { message: 'At least one field is required' }
  );

const loginSchema = z.object({
  email,
  password: z
    .string({ message: 'Password must be a string' })
    .min(1, 'Password is required'),
});

const createNoteSchema = z.object({
  title: z
    .string({ message: 'Title must be a string' })
    .trim()
    .min(1, 'Title is required')
    .max(200, 'Title must be at most 200 characters'),
  content: z
    .string({ message: 'Content must be a string' })
    .min(1, 'Content is required')
    .max(10000, 'Content must be at most 10000 characters'),
});

const updateNoteSchema = z
  .object({
    title: z
      .string({ message: 'Title must be a string' })
      .trim()
      .min(1, 'Title cannot be empty')
      .max(200, 'Title must be at most 200 characters')
      .optional(),
    content: z
      .string({ message: 'Content must be a string' })
      .min(1, 'Content cannot be empty')
      .max(10000, 'Content must be at most 10000 characters')
      .optional(),
  })
  .refine((data) => data.title !== undefined || data.content !== undefined, {
    message: 'At least one field (title or content) is required',
  });

const createPostSchema = z.object({
  content: z
    .string({ message: 'Content must be a string' })
    .trim()
    .min(1, 'Content is required')
    .max(2000, 'Content must be at most 2000 characters'),
});

function validateObjectId(paramName = 'id') {
  return (req, res, next) => {
    const value = req.params[paramName];
    if (
      typeof value !== 'string' ||
      !mongoose.Types.ObjectId.isValid(value) ||
      !/^[0-9a-fA-F]{24}$/.test(value)
    ) {
      return res.status(400).json({ error: 'Invalid id' });
    }
    return next();
  };
}

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return res.status(400).json({ error: firstIssue ? firstIssue.message : 'Validation failed' });
    }
    req.body = result.data;
    return next();
  };
}

module.exports = {
  validate,
  validateObjectId,
  email,
  password,
  registerSchema,
  loginSchema,
  createUserSchema,
  updateUserSchema,
  createNoteSchema,
  updateNoteSchema,
  createPostSchema,
};
