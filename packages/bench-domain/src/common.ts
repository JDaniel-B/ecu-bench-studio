import { z } from 'zod';

export const RpmRangeSchema = z
  .strictObject({
    minimum: z.number().int().positive(),
    maximum: z.number().int().positive(),
  })
  .refine((range) => range.minimum <= range.maximum, {
    message: 'Minimum RPM must not exceed maximum RPM',
    path: ['maximum'],
  });

export type RpmRange = z.infer<typeof RpmRangeSchema>;
