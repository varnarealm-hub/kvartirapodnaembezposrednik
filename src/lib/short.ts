import { SITE_URL } from '../adres'
import { DEMO } from '../api'

/** Краткият адрес, който се чете от листче на вратата. В прегледа истински адрес няма, затова връща null. */
export const shortUrl = (code: string) => (DEMO ? null : `${SITE_URL}/o/${code}`)
