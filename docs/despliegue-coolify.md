# Despliegue en Coolify

El archivo que Coolify debe construir es `docker-compose.coolify.yml`, desde la rama `desarrollo`. El `docker-compose.yml` de la raíz solo levanta la base local y no incluye la web ni la API.

La web escucha en el puerto 5390 y la API en el 4390. Postgres queda en la red interna. Si al arrancar no existe la tabla `users`, la API aplica `database/schema.sql`. Si esa tabla ya existe, no toca los datos. En los dos casos, si no existe `admin@satet.local`, lo crea con el rol de administrador y la clave de `database/seeds/dev.sql`. Si ese correo ya está, no le cambia la clave. El montaje del compose en Postgres solo corre cuando el volumen se crea vacío; un volumen que ya se inicializó no vuelve a ejecutarlo, y un volumen con datos tampoco recibe tablas nuevas.

En el panel de Coolify, en ese recurso, hay que cargar estos valores. No están en el repositorio:

- `POSTGRES_PASSWORD`
- `JWT_SECRET`, de 32 caracteres o más. Con uno corto o el de desarrollo, la API no arranca.
- `WEB_ORIGIN`, la dirección pública https de la web. En este despliegue es `https://satet.me`. Si falta, el código del timbre queda apuntando a localhost. La web también acepta el formulario de cerrar sesión cuando el navegador entra por `https://www.satet.me`.
- `SESSION_COOKIE_SECURE=true` cuando la entrada del público es https. En producción la API no arranca si queda en false.

No hace falta Redis para que el sistema arranque. Las claves de Banco de Venezuela y Banco Plaza se cargan después, en la pantalla Bancos, y esas consultas nacen apagadas.
