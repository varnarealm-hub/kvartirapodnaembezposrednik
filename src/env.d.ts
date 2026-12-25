/// <reference types="vite/client" />
/** Пътят на сайта без наклонена черта накрая, от vite.config.ts */
declare const __BASE_PATH__: string
interface ImportMetaEnv { readonly VITE_SUPABASE_URL?: string; readonly VITE_SUPABASE_KEY?: string; readonly VITE_DEMO?: string; readonly VITE_SITE_URL?: string }
