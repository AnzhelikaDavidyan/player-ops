import { z } from 'zod'
export const NOTE_MAX = 280

export const noteSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Note cannot be empty')
    .max(NOTE_MAX, `Note cannot exceed ${NOTE_MAX} characters`),
})

export type NoteValues = z.infer<typeof noteSchema>
