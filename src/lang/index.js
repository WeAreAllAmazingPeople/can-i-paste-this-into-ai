// Which language to show. Order: ?lang= in the link, the saved choice, the browser's own list, English.
import en from './en.js';
import nl from './nl.js';
import fr from './fr.js';
export const LANGS={nl,fr,en};
const known=v=>{const k=String(v||'').toLowerCase().split('-')[0];return Object.hasOwn(LANGS,k)?k:''};
export const pickLang=(query,saved,list)=>known(new URLSearchParams(query).get('lang'))||known(saved)||[...(list||[])].map(known).find(Boolean)||'en';
