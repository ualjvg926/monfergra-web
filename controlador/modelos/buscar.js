// Texto de búsqueda para «LIKE ? ESCAPE '!'»: «%» y «_» se buscan tal cual y no hacen de comodín (si no,
// buscar «%» lo devolvía todo y «_» casaba con cualquier letra).
const parecido = (t) => `%${String(t).replace(/[!%_]/g, '!$&')}%`;
module.exports = { parecido };
