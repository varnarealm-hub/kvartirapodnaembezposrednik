/** Адресът на сайта, без наклонена черта накрая. Влиза в QR кодовете, картинките при споделяне и картата за Google. Друг адрес: VITE_SITE_URL. */
export const SITE_URL: string = (import.meta.env.VITE_SITE_URL || 'https://kvartiribezposrednik.com').replace(/\/$/, '')
