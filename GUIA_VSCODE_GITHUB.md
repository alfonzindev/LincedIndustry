# Guía de trabajo en VS Code y publicación en GitHub

## A. Abrir y ejecutar

1. Extrae el ZIP en una carpeta de trabajo, por ejemplo `C:\Proyectos\ERP-LincedIndustry`.
2. En VS Code, selecciona **File → Open Folder** y abre la carpeta extraída que contiene `package.json`.
3. En **Terminal → New Terminal**, ejecuta:

   ```powershell
   npm install
   npm run dev
   ```

4. Abre el enlace local que aparezca en la terminal.
5. Inicia sesión con la cuenta administradora mediante **Continuar con Google** (`dcesitar1@gmail.com`) o tus credenciales de Firebase Auth.
6. En Configuración, importa los cuatro CSV de `public/ejemplos/` en el orden recomendado.

## B. Comprobar que funciona antes de presentar

1. En **Clientes**, registra un cliente nuevo y vuelve a editarlo.
2. En **Proveedores**, registra un proveedor con RUC de 11 dígitos.
3. En **Inventario → Productos**, comprueba catálogo y existencias iniciales.
4. En **Ventas**, crea una venta al contado. Confirma que se genere el comprobante, que se reduzca el stock y aparezca una salida en Kardex.
5. Crea una compra y confirma que aumente el stock y que se actualice el Kardex.
6. Registra una operación a crédito y verifica el saldo en Cuentas por cobrar o Cuentas por pagar.
7. Abre Reportes, descarga un PDF y confirma que contenga cifras que reflejen las operaciones.
8. Recarga la página: los datos deben conservarse en el mismo navegador.

## C. Publicar el código en GitHub

Primero crea un repositorio vacío en GitHub. En VS Code abre el terminal en la carpeta que contiene `package.json` y ejecuta:

```powershell
git init
git add .
git commit -m "Proyecto ERP LincedIndustry"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/TU-REPOSITORIO.git
git push -u origin main
```

Sustituye la URL de ejemplo por la URL real de tu repositorio. GitHub guardará el código fuente; **no** alojará por sí solo la app funcionando como un sitio web. Para publicarla, genera `dist` con `npm run build` y despliega esa carpeta a un servicio de hosting.

El `.gitignore` debe excluir `.env`, `node_modules` y `dist`. Nunca publiques claves privadas, contraseñas reales ni archivos de credenciales. `.env.example` solo incluye nombres de variables vacías.

## D. Firebase Hosting (opcional)

Si deseas la app disponible en un enlace web, Firebase Hosting se puede utilizar para alojar los archivos estáticos:

```powershell
npm install -g firebase-tools
firebase login
firebase use --add
npm run build
firebase deploy --only hosting
```

La publicación estática no hace que los registros de `localStorage` estén en la nube: cada navegador mantiene sus propios registros. Para una aplicación empresarial compartida entre equipos se necesitaría una base de datos remota y reglas de acceso, pero eso ya sería otra arquitectura y no cumpliría el requisito de no usar base de datos.
