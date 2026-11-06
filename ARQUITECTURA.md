# Arquitectura funcional - ERP LincedIndustry

## 1. Decisión de arquitectura

La versión de entrega se diseña como una aplicación web de una sola página (SPA):

```text
Usuario
  │
  ▼
React + TypeScript + Vite
  │
  ├── Módulos de interfaz (páginas y formularios)
  ├── Servicios de negocio (validaciones y movimientos)
  ├── Componentes compartidos (tablas, modales, confirmaciones)
  ├── Generación de reportes/comprobantes PDF
  │
  ▼
Capa store.ts
  │
  ▼
localStorage del navegador
```

Firebase Hosting puede servir los archivos estáticos. Firebase Authentication puede proteger el inicio de sesión si se configura, pero no almacena los registros empresariales. No hay API REST, servidor propio ni Firestore en esta edición porque la consigna de clase especifica trabajar sin base de datos.

## 2. Organización de carpetas

```text
erp/
├── public/
│   └── ejemplos/                  # CSV de ejemplo (mínimo 8 registros por catálogo)
├── src/
│   ├── core/
│   │   ├── components/             # Selectores, campos y componentes comunes
│   │   ├── ui/                     # Tabla, modal, notificaciones y kit visual
│   │   ├── auth.tsx                # Sesión local o Firebase Authentication opcional
│   │   ├── firebase.ts             # Inicialización de Auth (sin Firestore)
│   │   ├── store.ts                # Persistencia local, colecciones y auditoría
│   │   ├── pdf.ts                  # Comprobantes e informes PDF
│   │   ├── nav.ts                  # Menú lateral
│   │   ├── Layout.tsx               # Navegación, barra superior y diseño base
│   │   ├── types.ts                 # Tipos de los datos empresariales
│   │   └── format.ts                # Moneda, fechas y formatos
│   └── modules/
│       ├── auth/                    # Login
│       ├── dashboard/               # Indicadores y alertas
│       ├── clientes/                # Mantenimiento de clientes
│       ├── proveedores/              # Mantenimiento de proveedores
│       ├── ventas/                  # Ventas, selector de cliente y reglas
│       ├── compras/                 # Compras y selector de proveedor
│       ├── inventario/              # Productos, almacenes, kardex y movimientos
│       ├── facturacion/              # Comprobantes
│       ├── documentos/               # Registro documental y metadatos
│       ├── finanzas/                # Cobros, pagos y caja
│       ├── reportes/                # Definición de informes
│       ├── administracion/          # Auditoría
│       └── configuracion/           # Datos de empresa e importación CSV
├── index.html
├── firebase.json                   # Hosting estático
├── package.json
├── .env.example
└── README.md
```

Cada módulo mantiene sus páginas y sus servicios relacionados dentro de su propia carpeta. `core/` solo contiene piezas reutilizadas por más de un módulo.

## 3. Catálogos e importación inicial

La importación masiva solo se expone en **Configuración**. El orden recomendado es:

1. **Almacenes:** el stock pertenece a un almacén.
2. **Clientes:** se relacionan con ventas y cuentas por cobrar.
3. **Proveedores:** se relacionan con compras y cuentas por pagar.
4. **Productos:** el `stock_inicial` crea un movimiento de entrada inicial en el kardex y asigna las unidades al almacén indicado.
5. **Documentos:** registra el código, tipo, fecha, contraparte, referencia, estado y observaciones de contratos, órdenes, guías y otros documentos; no almacena los archivos adjuntos en esta modalidad.

Cada importación muestra una vista previa, cantidad de registros nuevos, actualizaciones y errores antes de confirmar. Los CSV de ejemplo son ficheros independientes de la aplicación; abrir el ERP no los importa automáticamente.

## 4. Flujo de una venta

```text
Nueva venta
   ├── Abrir selector de clientes (ventana con buscador)
   │      ├── Seleccionar cliente existente
   │      └── Crear un cliente sin abandonar la operación
   ├── Mostrar datos del cliente en la ficha lateral
   ├── Elegir almacén y productos
   ├── Validar cantidades y existencias disponibles
   ├── Calcular subtotal + IGV + total
   └── Mostrar confirmación con cliente, importe y efecto en stock
          │
          └── Confirmar
                 ├── Registrar venta
                 ├── Crear comprobante interno correlativo
                 ├── Escribir salidas en kardex
                 ├── Registrar cobro al contado o saldo por cobrar
                 └── Registrar evento de auditoría
```

La operación valida la existencia de stock antes de permitir la emisión. Las ventas a crédito pueden crear saldos en cuentas por cobrar, y el sistema impide emitir una factura interna a un cliente que no tenga RUC.

## 5. Flujo de una compra

```text
Nueva compra
   ├── Seleccionar proveedor
   ├── Elegir almacén de destino
   ├── Agregar productos, cantidades y costos
   ├── Registrar documento de referencia del proveedor
   ├── Calcular subtotal, IGV y total
   └── Confirmar
          ├── Registrar compra
          ├── Crear entradas en kardex
          ├── Actualizar último costo de compra del producto
          ├── Registrar pago al contado o saldo por pagar
          └── Registrar auditoría
```

## 6. Kardex e integridad básica

- Venta confirmada: crea una salida por cada producto.
- Compra registrada: crea una entrada por cada producto.
- Ajuste: genera un movimiento de entrada o salida con motivo.
- Transferencia: genera dos movimientos relacionados: salida del almacén origen y entrada en destino.
- Anulación de venta: crea entradas de reversión y anula el comprobante asociado.
- Anulación de compra: se bloquea si la existencia actual no alcanza para revertir las cantidades recibidas.
- Se evita eliminar clientes o proveedores vinculados a operaciones históricas.

El kardex es el historial de movimientos. El stock actual se calcula a partir de sus entradas y salidas; no se modifica una cifra de existencia aislada.

## 7. Límites conocidos

`localStorage` persiste en el navegador y origen actual; no es una base de datos multiusuario y no replica cambios entre equipos. La autenticación local es para el ejercicio y no sustituye una política de seguridad de producción. Los PDF de boletas y facturas son representaciones internas de la práctica, sin integración de emisión electrónica con SUNAT.


## Adaptación sectorial: bebidas

El catálogo inicial representa aguas embotelladas, bebidas energéticas en sabores de manzana, limón, maracuyá, piña y naranja, y néctares de durazno y otras frutas. Los CSV se importan desde Configuración. Las existencias por almacén se calculan sobre el Kardex; la pantalla de almacenes muestra unidades, número de productos con stock y valor al costo, además del detalle por producto. Los módulos con salidas PDF abren una vista previa antes de permitir la descarga.

## Identidad y catálogo sectorial

La aplicación representa a **LincedIndustry Bebidas S.A.C.**, con un catálogo de agua embotellada Linced Aqua, bebidas energéticas Linced Energy en sabores de manzana, limón, maracuyá, piña y naranja, y néctares/bebidas de fruta, incluido durazno. Los registros iniciales se cargan exclusivamente por la pantalla Configuración mediante CSV; no se auto siembran al abrir la aplicación.

## Inventario por almacén y PDF

La vista Almacenes agrega indicadores por ubicación (productos con existencia, unidades y valor al costo) y una ventana con stock por SKU calculado a partir de entradas y salidas del Kardex. Desde esa ventana se puede previsualizar y descargar un inventario PDF. Los módulos que producen PDFs (Reportes, Kardex, Documentos, Ventas y Facturación) permiten consultar una vista previa integrada antes de descargar.

## Persistencia y alcance

La edición de la práctica sigue utilizando `localStorage`; se utiliza un namespace propio `lincedindustry:` para no mezclar el catálogo anterior con datos de esta marca. La estructura existente de compras, ventas e inventario se conserva: esta versión representa comercialización y distribución de la línea LincedIndustry, no planeamiento de fabricación, formulación de recetas ni trazabilidad sanitaria por lote/fecha de vencimiento.
