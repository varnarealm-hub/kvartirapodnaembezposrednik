/**
 * Базата на сайта: проектът vhod-b в Supabase. Двете стойности са публични, влизат в сайта и всеки може да ги види.
 * Данните ги пазят правилата в базата. Стоят в кода, за да тръгва сайтът с нея, където и да го правят.
 * За друга база: VITE_SUPABASE_URL и VITE_SUPABASE_KEY в .env.local.
 */
export const BAZA_URL: string = import.meta.env.VITE_SUPABASE_URL || 'https://jtfhuuovgjiilfwnpixn.supabase.co'
export const BAZA_KEY: string = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_Orh3Ew9XSPwfdYQse4IKmg_vsXoIr_r'
