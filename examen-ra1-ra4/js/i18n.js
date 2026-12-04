// Idioma de l'examen: català o castellà. L('català', 'castellano') retorna el text de l'idioma actiu.
let lang = 'ca';
export const getLang = () => lang;
export const setLang = l => { lang = l === 'es' ? 'es' : 'ca'; document.documentElement.lang = lang; };
export const L = (ca, es) => (lang === 'es' ? es : ca);
export const pick = o => (o && typeof o === 'object' ? (o[lang] ?? o.ca) : o);
