import { z } from 'zod';

// Baza de date (utf8) nu accepta emoji-uri, deci le respingem inainte de salvare
const withoutEmoji = (schema) => schema.refine(
    (value) => !/[\u{10000}-\u{10FFFF}]/u.test(value),
    'Emoji-urile nu sunt permise'
);

export const requiredText = (max) => withoutEmoji(
    z.string('Campul este obligatoriu')
        .trim()
        .min(1, 'Campul este obligatoriu')
        .max(max, `Maximum ${max} de caractere`)
);

export const optionalText = (max) => withoutEmoji(
    z.string('Trebuie sa fie text').trim().max(max, `Maximum ${max} de caractere`)
).nullable().optional();

// Id-ul din URL; returneaza null daca nu poate exista in baza de date
export const parseId = (value) => {
    const id = Number(value);
    return /^\d+$/.test(value) && id > 0 && id <= 2147483647 ? id : null;
};
