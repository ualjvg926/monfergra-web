# Informe de hosting comercial · MONFERGRA

Equipo 10 · Tecnologías Web (SP6) · Responsable de sistemas: Hiba El Maliki. Entregado al profesor el 9/12/2026; **versión 2 del 13/12/2026**, con el paso 3 corregido tras contrastarlo con el controlador (sección del 9/12 de `informes/marcos-controlador.md`). PDF para el profesor en la carpeta compartida del equipo.

## Qué es un hosting comercial

Es alquilar a una empresa un servidor, o una parte, que está encendido, conectado y protegido las 24 horas. Ahí se publica la web con su dominio (por ejemplo, *monfergra.es*). Nuestra web necesita:

- Node.js, porque el servidor es JavaScript con Express.
- MySQL o MariaDB.
- Espacio para fotos y PDF.
- HTTPS.
- Servidores en la Unión Europea, por el RGPD.

Muchos hostings baratos solo admiten PHP, así que **el primer filtro es Node.js**.

## 1. Tipo de hosting seleccionado

| Tipo | Cómo funciona | Ventajas | Inconvenientes |
| --- | --- | --- | --- |
| Compartido | Muchas webs comparten un servidor que administra el proveedor | El más barato y sencillo | Recursos limitados; casi siempre solo PHP |
| Gestionado para Node.js | Compartido o en la nube, preparado para aplicaciones Node.js | Barato, sin administrar el sistema; incluye SSL, copias y base de datos | Menos control; renovación más cara |
| VPS | Máquina virtual con recursos reservados | Control total, barato, cualquier tecnología | Hay que instalar y mantener todo |
| Dedicado | Un servidor físico entero | Máxima potencia | Caro y excesivo para una pyme |
| Cloud | Recursos que se pagan por uso | Escalable, créditos de prueba | Precio variable y más técnico |

**Elección: hosting gestionado para Node.js.** MONFERGRA es una pyme de 5 o 6 personas, con poco tráfico previsto y sin informático. Necesita copias, HTTPS y base de datos sin tener que administrar un servidor. El VPS queda como alternativa si necesita más control.

## 2. Servicios que ofrece un hosting

- **Dominio:** el nombre de la web; algunos lo regalan el primer año.
- **Certificado SSL (HTTPS):** cifra la conexión. Imprescindible con formularios, acceso y pagos.
- **Node.js:** sin él, nuestra web no funciona.
- **Base de datos MySQL/MariaDB:** guarda solicitudes, pedidos, pagos, obras y encuestas.
- **Almacenamiento SSD/NVMe:** para el código, las fotos y los PDF.
- **Copias de seguridad:** para recuperar la web si algo falla.
- **Correo profesional:** del tipo info@monfergra.es; la web lo usa para justificantes y citas.
- **Panel de control:** para gestionarlo todo sin comandos.
- **Soporte técnico:** ayuda del proveedor, si puede ser 24/7 y en español.
- **Servidores en la UE:** facilita cumplir el RGPD.
- **Escalabilidad:** ampliar recursos sin cambiar de proveedor.
- **Garantía o prueba:** devolución o crédito para probar antes de pagar.

| Servicio | H1 · Hostinger (Node.js gestionado) | H2 · OVHcloud (VPS-1) | H3 · DigitalOcean (Droplet) |
| --- | --- | --- | --- |
| Node.js | ✔ listo para usar | ✔ lo instalamos | ✔ lo instalamos |
| MySQL/MariaDB | ✔ 1 base gestionada | — la instalamos | — la instalamos, o gestionada desde 15 $/mes |
| SSL | ✔ incluido | — Let's Encrypt (lo configuramos) | — Let's Encrypt (lo configuramos) |
| Copias de seguridad | ✔ diarias | ✔ diaria (últimas 24 h) | — de pago (+20 % o +30 %) |
| Dominio | ✔ gratis el primer año | ✗ aparte | ✗ aparte |
| Correo profesional | ✔ | ✗ | ✗ |
| Panel sencillo | ✔ | ✗ consola | — panel técnico |
| Servidores en Europa | — se eligen al contratar | ✔ UE | ✔ Frankfurt, Ámsterdam, Londres |
| Recursos | 2 vCPU, 3 GB RAM, 50 GB NVMe | 2 vCores, 4 GB RAM, 40 GB NVMe | 1 vCPU, 1 GB RAM, 25 GB SSD |
| Prueba o garantía | Devolución en 30 días | No indicada | Crédito de bienvenida (hasta 200 $ en 60 días) |
| **Coste** | 2,49 €/mes pagando 48 meses (119,52 €); renueva a 16,99 €/mes | 4,61 €/mes con IVA (≈ 55 €/año) + dominio | ≈ 21 $/mes con base gestionada + dominio |

Precios consultados el 9/12/2026 en las webs de cada proveedor; pueden cambiar.

## 3. Recomendación y pasos a seguir

**Recomendamos H1, Hostinger con hosting Node.js gestionado.** Incluye todo lo que necesita MONFERGRA con un panel sencillo, tiene el menor coste inicial y una garantía de 30 días. A tener en cuenta: el precio bajo exige pagar varios años por adelantado y la renovación es más cara. La alternativa es **H2, el VPS de OVHcloud**, a cambio de que alguien lo administre.

**Pregunta al cliente:** ¿contrata y paga el hosting a su nombre desde el principio, o lo prueba el equipo durante el mes de garantía y después se lo traspasa? Proponemos que el dominio y el hosting definitivos sean **de MONFERGRA**.

Pasos (detalle y variables en [despliegue.md](despliegue.md)):

1. Contratar el plan y el dominio a nombre de MONFERGRA, con el centro de datos en Europa.
2. Crear la base desde el panel con un usuario de permisos mínimos (`SELECT, INSERT, UPDATE, DELETE`).
3. Importar `modelo/monfergra_hosting.sql` (sin `CREATE DATABASE`) y `controlador/bd/servicios_produccion.sql` con los importes reales, nunca las semillas locales. *(Corregido en la versión 2: la primera versión decía `monfergra.sql`, que en un hosting falla porque intenta crear la base.)*
4. Subir el código desde GitHub con `controlador/` como carpeta raíz: `npm ci` y `npm start`, en un solo proceso.
5. `.env` de producción: `NODE_ENV=production`, un secreto nuevo, datos de la base, `PROXY=1` si hay proxy, `CARPETA_SUBIDAS` y el correo.
6. Activar HTTPS; crear el administrador con `npm run crear-admin` (o `-- --sql` sin consola).
7. Activar las copias de seguridad de la base y de las fotos y PDF, y probar una restauración.
8. Probar los recorridos y la lista de seguridad; entregar al cliente sus accesos y un manual breve.

Fuentes: hostinger.com/es/nodejs-hosting · ovhcloud.com/es-es/vps/nodejs-hosting · digitalocean.com/pricing/droplets · docs.digitalocean.com/products/databases/mysql/details/pricing.
