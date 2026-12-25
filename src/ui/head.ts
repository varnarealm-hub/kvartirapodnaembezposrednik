import { useEffect } from 'react'
import { applyHead, type Head } from '../seo'

/** Заглавието, описанието и картинката на страницата, докато човекът обикаля */
export const useHead = (h: Head) => { useEffect(() => { applyHead(h) }, [h.path, h.title, h.description]) } // eslint-disable-line react-hooks/exhaustive-deps
