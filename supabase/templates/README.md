# Писмата на Вход Б

Писмата за входа ги праща функцията `supabase/functions/pisma` през Resend, с думите от `letters.ts` в нея. Файловете тук са резервният вариант: ако някой ден писмата минат през SMTP, се копират в Supabase, Authentication, Emails, Templates.

В Supabase: Authentication → Emails → Templates. За всяко писмо копираш темата и съдържанието на файла.

| Писмо в Supabase | Тема | Файл |
| --- | --- | --- |
| Confirm sign up | Потвърди имейла си за Вход Б | `confirm-signup.html` |
| Reset password | Нова парола за Вход Б | `reset-password.html` |
| Change email address | Потвърди новия си имейл | `change-email.html` |
| Magic link | Вход във Вход Б | `magic-link.html` |
