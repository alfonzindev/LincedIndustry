# LincedIndustry ERP

Sistema web ERP para LincedIndustry, empresa de bebidas embotelladas, energizantes frutales y néctares. Desarrollado con React + TypeScript + Vite. La edición académica trabaja con `localStorage` como persistencia de los registros empresariales, de acuerdo con la consigna de la práctica. Los catálogos iniciales se cargan desde **Configuración → Importar datos desde CSV**.

## Ejecutar en VS Code

1. Instala Node.js LTS desde https://nodejs.org/.
2. Extrae el ZIP y abre en VS Code la carpeta extraída que contiene `package.json`.
3. Abre **Terminal → New Terminal** y ejecuta:

   ```bash
   npm install
   npm run dev
   ```

4. Abre la URL local que muestre Vite, normalmente `http://localhost:5173`.
5. Inicia sesión con la cuenta administradora oficial mediante **Continuar con Google** (`dcesitar1@gmail.com`) o tus credenciales de Firebase Authentication.
6. Abre **Configuración** y carga los CSV en este orden:
   - `almacenes.csv`
   - `clientes.csv`
   - `proveedores.csv`
   - `productos.csv`

En Configuración están disponibles los archivos de ejemplo y las plantillas vacías. Los archivos de ejemplo incluyen al menos ocho registros por catálogo. No se cargan registros automáticamente al abrir la app: la importación es controlada por el usuario desde Configuración.

## Módulos

- **Dashboard:** KPI comerciales, compras, stock, caja/cuentas y últimos movimientos.
- **Operaciones → Clientes:** registro, edición, consulta y eliminación protegida por historial; el selector también está disponible al crear una venta.
- **Operaciones → Proveedores:** catálogo para las compras, edición y eliminación protegida por historial.
- **Ventas:** selección de cliente mediante ventana de búsqueda, detalle del cliente en el documento, validación de stock, confirmación visual, comprobante y salida de kardex.
- **Compras:** registro con proveedor, documento de referencia, entrada a kardex y saldo por pagar cuando corresponde.
- **Inventario:** catálogo de bebidas, almacenes con existencias dinámicas por ubicación, detalle de stock y valorización, Kardex, ajustes y transferencias.
- **Facturación:** consulta de comprobantes internos y vista previa PDF antes de descargarlos.
- **Documentos:** registro de contratos, órdenes, guías y otros documentos con sus metadatos, referencia, contraparte y estado; los adjuntos originales se conservan fuera del navegador.
- **Finanzas:** cuentas por cobrar, cuentas por pagar y movimientos de caja.
- **Reportes:** informes PDF construidos desde los registros actuales, con vista previa antes de descargar. Kardex y registro documental usan el mismo flujo de vista previa; los inventarios por almacén también se pueden previsualizar y descargar.
- **Administración:** auditoría de operaciones, roles RBAC y configuración general.

## Persistencia y autenticación

- La información de ventas, compras, clientes, productos, saldos, comprobantes y kardex se guarda en el `localStorage` del navegador y se sincroniza con Cloud Firestore con control RBAC estricto.
- El inicio de sesión se gestiona con Firebase Authentication mediante Google Sign-In o correo electrónico. La cuenta administradora oficial es `dcesitar1@gmail.com`.

## PDFs y comprobantes

Los informes se generan dinámicamente con los datos disponibles y muestran una vista previa integrada antes de permitir la descarga. Las boletas y facturas PDF se presentan como representaciones internas para la práctica; el sistema no integra SUNAT ni emite comprobantes electrónicos autorizados.

## Compilar

```bash
npm run build
npm run preview
```

Vite deja el resultado de producción en `dist/`.

## Publicar en Firebase Hosting (opcional)

1. Crea un proyecto en Firebase y registra una aplicación web si también utilizarás Firebase Authentication.
2. Instala la CLI de Firebase, inicia sesión y selecciona el proyecto. Por ejemplo:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   npm run build
   firebase deploy --only hosting
   ```

3. El `firebase.json` está configurado para publicar la carpeta `dist` y resolver las rutas de la aplicación de una sola página.

Publicar en Hosting no sincroniza los datos de `localStorage` con el resto de usuarios.

## Subir a GitHub

Consulta `GUIA_VSCODE_GITHUB.md`. No subas `.env`, contraseñas personales ni archivos con credenciales reales.

## Estructura

Consulta `ARQUITECTURA.md` para ver la organización por módulos y las reglas de integración entre ventas, compras, inventario, comprobantes y finanzas.
