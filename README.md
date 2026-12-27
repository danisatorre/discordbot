# Bot de Discord

Bienvenida y salida, llamada de voz, colección de skins de CS2 con precios de Skinport y niveles por actividad.
Funciona con Node.js 22.12 o superior y guarda los datos en SQLite. No abre ningún puerto: solo hace conexiones salientes.

| Comando | Qué hace |
| --- | --- |
| `/config bienvenida`, `/config salida` | Canal, mensaje, activación y prueba de cada panel |
| `/config niveles`, `/config alertas` | Canal de las subidas de nivel y de las alertas de precio |
| `/config rol-nivel` | Rol que se da al llegar a un nivel |
| `/sumajestad`, `/salir` | Entra en tu canal de voz, o sale de él |
| `/skin añadir`, `lista`, `precio`, `vender`, `eliminar`, `resumen`, `ranking` | Tu colección de skins |
| `/skin alerta crear`, `ver`, `borrar` | Avisos de precio |
| `/nivel`, `/ranking` | Nivel de un miembro y clasificación |
| `/ayuda` | Explica todos los comandos; solo la ve quien la pide |

`/config` sin opciones enseña el estado actual. Hasta que elijas un canal, ese tipo de panel no se envía.

## 1. Crear la aplicación en Discord

1. Entra en el [Developer Portal](https://discord.com/developers/applications) y pulsa **New Application**.
2. En **General Information**, copia el **Application ID**: es tu `CLIENT_ID`.
3. En **Bot**, pulsa **Reset Token** y copia el token: es tu `DISCORD_TOKEN`. No lo compartas ni lo subas a git.
4. En **Bot > Privileged Gateway Intents**, activa **Server Members Intent**. Los otros dos no hacen falta.
5. Abre este enlace con tu `CLIENT_ID` e invita al bot:

   ```
   https://discord.com/oauth2/authorize?client_id=TU_CLIENT_ID&scope=bot+applications.commands&permissions=269503488
   ```

   Pide lo mínimo: Ver canales, Enviar mensajes, Insertar enlaces, Conectar y Gestionar roles. Este último solo sirve para `/config rol-nivel`; si no lo vas a usar, cambia el número por `1068032`.
6. En Discord, activa **Ajustes de usuario > Avanzado > Modo desarrollador**. Después, clic derecho sobre tu servidor y **Copiar ID**: es tu `GUILD_ID`.
7. Para los roles por nivel, coloca el rol del bot por encima de los que deba dar (**Ajustes del servidor > Roles**).

## 2. Probarlo en Windows

```powershell
npm ci
Copy-Item .env.example .env   # y rellena los tres valores
npm test
npm run deploy-commands
npm start
```

Para pararlo, `Ctrl+C`.

No lo tengas encendido a la vez en Windows y en la Raspberry con el mismo token: los dos responderían. Lo más cómodo es crear otra aplicación y otro servidor para las pruebas.

Lista de comprobación:

- [ ] `/config bienvenida canal:#general prueba:True` y lo mismo con `salida`.
- [ ] `/sumajestad` desde un canal de voz, y también sin estar en ninguno.
- [ ] Cambiarte de canal y repetir `/sumajestad`. Salir y comprobar que se va a los 5 minutos.
- [ ] `/skin añadir`, eligiendo una sugerencia, y después `/skin lista` y `/skin resumen`.
- [ ] Escribir un mensaje y mirar `/nivel`.

## 3. Desplegarlo en la Raspberry Pi

Comprueba antes `node -v`: hace falta 22.12 o superior. Si tienes que actualizar Node.js, recuerda que afecta a los demás proyectos de la Pi. Si no tienes pm2, instálalo con `sudo npm install -g pm2`.

```bash
git clone https://github.com/danisatorre/discordbot.git
cd discordbot
npm ci
cp .env.example .env
nano .env                  # rellena los tres valores
chmod 600 .env             # solo tu usuario puede leerlo
npm run deploy-commands
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup                # copia y ejecuta el comando que te enseñe
```

`better-sqlite3` ya trae el binario para ARM64, así que no se compila nada.

Comandos útiles: `npm run pm2:logs`, `npm run pm2:restart` y `npm run pm2:stop`.

- **Si aparece como `stopped` nada más arrancar**, hay un error en `.env` o falta activar el intent. Mira los logs: pm2 no lo reinicia porque no serviría de nada.
- **Los logs de pm2 no se borran solos.** Para limitar su tamaño: `pm2 install pm2-logrotate`.

## 4. Actualizarlo

```bash
cd discordbot
npm run backup
git pull
npm ci
npm run deploy-commands    # solo si han cambiado los comandos
npm run pm2:restart
```

Los cambios en la base de datos se aplican solos al arrancar. Tras un reinicio, el bot no vuelve a la llamada: usa `/sumajestad` otra vez.

Para cambiar el nombre de `/sumajestad`, edita `JOIN_COMMAND` en `src/config.js`, ejecuta `npm run deploy-commands` y reinicia.

## 5. Copia de seguridad

```bash
npm run backup                     # en backups/, con fecha y hora
npm run backup -- /media/usb/bot   # en otra carpeta
```

Se puede hacer con el bot encendido. No copies `data/bot.db` a mano mientras funciona: los últimos cambios pueden estar aún en `bot.db-wal`. Guarda las copias fuera de la microSD; por ejemplo, desde Windows:

```powershell
scp -r usuario@raspberry:discordbot/backups .
```

Para restaurar una copia:

```bash
npm run pm2:stop
rm -f data/bot.db-wal data/bot.db-shm
cp backups/bot-FECHA.db data/bot.db
npm run pm2:restart
```

## Cómo funcionan algunas cosas

- **Precios:** se descarga el catálogo entero de Skinport una vez al día. «Estimado» significa que no hay anuncios fiables de esa skin, o que se usa el desgaste más parecido o la versión sin StatTrak. El pie de cada panel indica la fecha.
- **Alertas:** se revisan tras cada descarga, así que avisan como mucho una vez al día. Los precios estimados no las disparan. Los porcentajes cuentan desde el precio que había al crearlas. Si no hay canal configurado, quedan pendientes.
- **Balance:** compara con el anuncio más barato, sin descontar comisiones de venta. Las skins sin precio no cuentan.
- **XP:** se guarda cada 60 segundos y al apagar. Un corte de luz pierde como mucho el último minuto.
- **Llamada:** si alguien desconecta al bot a mano, no vuelve. Si se corta la conexión, reintenta hasta recuperarla.

## Estructura

```
src/commands/   un archivo (o carpeta) por comando
src/events/     un archivo por evento
src/services/   lógica; precios.js, skins.js, dinero.js y alertas.js no dependen de Discord
src/utils/      formato, páginas, errores y logs
migrations/     cambios de la base de datos, en orden (NNN_nombre.sql)
data/           base de datos y precios; solo prices-seed.json va en git
```
