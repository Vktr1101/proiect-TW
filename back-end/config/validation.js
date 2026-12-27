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

export const idSchema = z.number('Id-ul trebuie sa fie un numar intreg')
    .int('Id-ul trebuie sa fie un numar intreg')
    .min(1, 'Id-ul trebuie sa fie pozitiv')
    .max(2147483647, 'Id-ul este prea mare');

const isValidCalendarDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
        date.getUTCFullYear() === year
        && date.getUTCMonth() === month - 1
        && date.getUTCDate() === day
    );
};

export const dateSchema = z.string('Data trebuie sa fie text (AAAA-LL-ZZ)')
    .refine(isValidCalendarDate, 'Data trebuie sa fie valida, in formatul AAAA-LL-ZZ');
