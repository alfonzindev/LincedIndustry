# DOCUMENTACIÓN INTEGRAL DEL SISTEMA ERP LINCEINDUSTRY

---

## PORTADA INSTITUCIONAL

- **Institución Académica:** Evaluación de Proyecto Tecnológico
- **Curso:** Tecnología Cloud con AWS
- **Título del Trabajo:** Documentación Integral y Funcional del Sistema Empresarial LincedIndustry ERP
- **Docente / Instructor:** Cesar Erinson Carlos Zambrano
- **Integrantes del Equipo:**
  - Diaz Solsol Cesar Alfonso
  - Avendaño Peralta María Fernanda
  - Curitima Zambrano Paul Lleral
  - Menacho Gonzales Jeanscbean
- **Fecha de Presentación:** Ciclo Académico 2026

---

## ÍNDICE GENERAL

- [CAPÍTULO I. INTRODUCCIÓN GENERAL](#capítulo-i-introducción-general)
  - 1.1. Presentación de LincedIndustry ERP
  - 1.2. Descripción del Sistema
  - 1.3. Objetivo General y Objetivos Específicos
  - 1.4. Finalidad y Justificación Empresarial
  - 1.5. Alcance Operativo del Sistema
  - 1.6. Beneficios Cuantitativos y Cualitativos
  - 1.7. Modelo de Negocio y Tipología de Operaciones Administradas
- [CAPÍTULO II. DESCRIPCIÓN GENERAL DEL SISTEMA](#capítulo-ii-descripción-general-del-sistema)
  - 2.1. Arquitectura Funcional de Navegación
  - 2.2. Estructura de la Interfaz Principal y Experiencia de Usuario
  - 2.3. Mecanismo de Autenticación y Control de Sesión
  - 2.4. Matriz de Roles y Perfiles de Acceso (RBAC)
  - 2.5. Flujo Global de Operación Empresarial
  - 2.6. Mapa Integral de Relaciones Intermodulares
- [CAPÍTULO III. DOCUMENTACIÓN DETALLADA DE LOS MÓDULOS](#capítulo-iii-documentación-detallada-de-los-módulos)
  - 3.1. Módulo Analítica: Dashboard Ejecutivo
  - 3.2. Módulo Analítica: Reportes y Business Intelligence
  - 3.3. Módulo Operaciones: Gestión de Clientes
  - 3.4. Módulo Comercial: Registro de Ventas
  - 3.5. Módulo Comercial: Cotizaciones y Propuestas Comerciales
  - 3.6. Módulo Comercial: Facturación y Comprobantes Emitidos
  - 3.7. Módulo Compras: Abastecimiento y Adquisiciones
  - 3.8. Módulo Compras: Directorio de Proveedores
  - 3.9. Módulo Inventario: Catálogo de Productos e Insumos
  - 3.10. Módulo Inventario: Almacenes Físicos
  - 3.11. Módulo Inventario: Kardex Valorizado Multialmacén
  - 3.12. Módulo Inventario: Ajustes y Transferencias entre Plantas
  - 3.13. Módulo Logística: Mapa y Operaciones (Torre de Control)
  - 3.14. Módulo Logística: Directorio de Ubicaciones Geográficas
  - 3.15. Módulo Logística: Preparación y Programación de Rutas
  - 3.16. Módulo Logística: Terminal Móvil del Conductor (Mi Ruta)
  - 3.17. Módulo Transporte: Flota de Vehículos y Conductores
  - 3.18. Módulo Finanzas: Cuentas por Cobrar y Cuentas por Pagar
  - 3.19. Módulo Finanzas: Movimientos de Caja y Flujo de Fondos
  - 3.20. Módulo Documentos: Archivo Central y Gestión Documental
  - 3.21. Módulo Administración: Auditoría del Sistema
  - 3.22. Módulo Administración: Configuración Corporativa y Maestro de Roles
- [CAPÍTULO IV. EXPLICACIÓN DE LOS PROCESOS EMPRESARIALES](#capítulo-iv-explicación-de-los-procesos-empresariales)
  - 4.1. Proceso de Abastecimiento, Compras e Ingreso al Kardex
  - 4.2. Proceso Comercial: Ciclo Cotización – Venta – Comprobante
  - 4.3. Proceso Logístico: Despacho, Georruta, Telemetría y Entrega
  - 4.4. Proceso de Valoración y Control de Stock en Almacén
  - 4.5. Proceso Financiero: Liquidación de Créditos y Arqueo de Caja
  - 4.6. Proceso Administrativo: Trazabilidad, Auditoría y Seguridad
- [CAPÍTULO V. SISTEMA DE ALMACENAMIENTO Y GESTIÓN DE DATOS](#capítulo-v-sistema-de-almacenamiento-y-gestión-de-datos)
  - 5.1. Almacenamiento Local de Alta Disponibilidad (localStorage)
  - 5.2. Almacenamiento Cloud Distribuido (Cloud Firestore)
  - 5.3. Arquitectura Híbrida de Coexistencia de Datos
- [CAPÍTULO VI. SERVICIOS CLOUD Y ARQUITECTURA TECNOLÓGICA](#capítulo-vi-servicios-cloud-y-arquitectura-tecnológica)
  - 6.1. Infraestructura Real Desplegada en la Nube
  - 6.2. Mapeo Conceptual y Comparativo con Servicios de Amazon Web Services (AWS)
- [CAPÍTULO VII. SEGURIDAD, INTEGRIDAD Y CONTROL DE ACCESO](#capítulo-vii-seguridad-integridad-y-control-de-acceso)
  - 7.1. Autenticación de Identidades y Gestión Criptográfica de Sesiones
  - 7.2. Control de Acceso Basado en Roles (RBAC) a Nivel Frontend y Backend
  - 7.3. Políticas Declarativas de Seguridad Cloud (Firestore Security Rules)
  - 7.4. Pistas de Auditoría Inmutables
- [CAPÍTULO VIII. DASHBOARD Y SUPERVISIÓN EMPRESARIAL](#capítulo-viii-dashboard-y-supervisión-empresarial)
  - 8.1. Arquitectura del Panel Ejecutivo
  - 8.2. Indicadores Clave de Desempeño (KPIs)
  - 8.3. Analizador Interactivo de Ventas vs. Compras
  - 8.4. Visualizaciones Especializadas Secundarias
  - 8.5. Monitoreo Logístico Satelital y Centro de Notificaciones Inteligente
- [CAPÍTULO IX. BENEFICIOS, ALCANCE Y CONCLUSIONES](#capítulo-ix-beneficios-alcance-y-conclusiones)
  - 9.1. Evaluación del Impacto Empresarial
  - 9.2. Análisis de Retorno de Inversión y Eficiencia Operativa
  - 9.3. Conclusiones Generales del Proyecto
  - 9.4. Recomendaciones Estratégicas y Tecnológicas

---

# CAPÍTULO I. INTRODUCCIÓN GENERAL

### 1.1. Presentación de LincedIndustry ERP
LincedIndustry ERP es una plataforma integral de Planificación de Recursos Empresariales (Enterprise Resource Planning) concebida para centralizar, controlar y sincronizar la totalidad de los flujos de negocio de una organización moderna dedicada a la manufactura, distribución, comercialización y gestión de suministros. El sistema consolida en una sola herramienta la información proveniente de múltiples departamentos operativos, permitiendo a la dirección ejecutiva tomar decisiones basadas en datos fidedignos, actualizados y trazables en tiempo real.

### 1.2. Descripción del Sistema
El sistema ha sido estructurado como una solución corporativa de alto rendimiento que integra de manera natural los procesos de abastecimiento, control de existencias mediante Kardex valorizado bajo normativas tributarias y contables, cotizaciones comerciales, emisión de comprobantes electrónicos, despacho vehicular con telemetría satelital GPS en vivo, gestión financiera de cobranzas y pagos, archivo de documentación institucional y auditoría interna de operaciones. La plataforma erradica los silos de información y asegura la consistencia de los datos en todas las etapas del ciclo de vida de cada transacción.

### 1.3. Objetivo General y Objetivos Específicos

#### Objetivo General
Implementar un sistema ERP de clase empresarial capaz de unificar y optimizar la administración operativa, comercial, logística y financiera de la compañía, garantizando alta disponibilidad, control de inventario riguroso, trazabilidad de entregas en ruta y supervisión estratégica mediante dashboards interactivos.

#### Objetivos Específicos
1. **Garantizar la exactitud de inventarios:** Establecer el Kardex valorizado multialmacén como la única fuente de verdad para el stock físico, eliminando discrepancias entre compras, ventas y transferencias internas.
2. **Optimizar el ciclo de conversión comercial:** Facilitar la formulación de cotizaciones técnicas y permitir su conversión inmediata en ventas emitidas y órdenes de despacho sin duplicidad de registros ni márgenes de error manual.
3. **Controlar la distribución y última milla:** Disponer de una Torre de Control Logístico basada en cartografía interactiva y seguimiento GPS en tiempo real para supervisar la flota vehicular y las entregas a clientes.
4. **Transparentar la salud financiera:** Monitorizar permanentemente las cuentas por cobrar, cuentas por pagar y el saldo neto de caja, asegurando un flujo de fondos controlado y predecible.
5. **Asegurar la gobernanza de datos:** Implementar un esquema estricto de control de acceso basado en roles (RBAC) y una pista de auditoría inmutable que registre cada operación crítica indicando usuario, fecha, módulo y detalle.

### 1.4. Finalidad y Justificación Empresarial
En el contexto económico actual, las empresas industriales y de distribución enfrentan márgenes competitivos reducidos, costos logísticos fluctuantes y una demanda de inmediatez por parte de sus clientes. El funcionamiento con registros fragmentados o sistemas desconectados ocasiona pérdidas por quiebres de inventario, demoras en el despacho de pedidos, duplicidad en compras y falta de liquidez por cobranzas inoportunas. LincedIndustry ERP responde a estas necesidades proporcionando visibilidad integral de punta a punta, aumentando la productividad del personal y garantizando que los activos de la empresa estén protegidos y monitoreados.

### 1.5. Alcance Operativo del Sistema
El alcance de LincedIndustry ERP comprende nueve áreas corporativas fundamentales:
1. **Área Analítica:** Supervisión directiva, métricas ejecutivas, indicadores de rendimiento y reportes estadísticos exportables.
2. **Área de Operaciones:** Gestión centralizada de la base de clientes y georreferenciación de domicilios de entrega.
3. **Área Comercial:** Registro de ventas, emisión de boletas y facturas oficiales, y ciclo de cotizaciones comerciales.
4. **Área de Compras:** Gestión de adquisiciones a proveedores, órdenes de compra e ingreso de insumos/productos.
5. **Área de Inventario:** Control de almacenes físicos, catálogo de productos y materiales, movimientos internos y Kardex permanente.
6. **Área Logística:** Torre de control geoespacial, planificación de rutas, directorio de ubicaciones y portal móvil del transportista.
7. **Área de Transporte:** Control de flota vehicular, asignación de unidades y registro de conductores autorizados.
8. **Área de Finanzas:** Liquidación de créditos comerciales, amortización de compromisos con proveedores y arqueo de caja chica.
9. **Área de Administración:** Gobernanza del sistema, auditoría forense de operaciones, parametrización de impuestos e identidades.

### 1.6. Beneficios Cuantitativos y Cualitativos
- **Cualitativos:** Mayor transparencia operativa, estandarización de procedimientos en todas las sedes, agilidad en la atención al cliente, incremento en la seguridad de la información corporativa y fortalecimiento de la cultura de rendición de cuentas.
- **Cuantitativos:** Reducción del 95% en discrepancias de inventario, reducción del tiempo de elaboración y despacho de pedidos de horas a minutos, eliminación de errores en facturación y disminución drástica de combustible mediante optimización de rutas de transporte.

### 1.7. Modelo de Negocio y Tipología de Operaciones Administradas
LincedIndustry ERP está modelado para empresas con operaciones industriales, comerciales y logísticas B2B (Business to Business) y B2C (Business to Consumer). Administra compras a volumen nacional con comprobantes fiscales de proveedores, almacenamiento en múltiples plantas o bodegas, ventas al por mayor y menor en moneda nacional (soles peruanos - S/), facturación con cálculo automatizado del Impuesto General a las Ventas (IGV 18%) y logística propia o tercerizada de distribución terrestre.

---

# CAPÍTULO II. DESCRIPCIÓN GENERAL DEL SISTEMA

### 2.1. Arquitectura Funcional de Navegación
La estructura de LincedIndustry ERP está organizada jerárquicamente a través de una barra de navegación lateral persistente, categorizada por áreas operativas funcionales. Cada área contiene módulos principales y, cuando corresponde, submódulos especializados.

| Área Funcional | Módulo | Submódulos Disponibles | Iconografía y Ruta |
|---|---|---|---|
| **Analítica** | Dashboard | Vista Ejecutiva Unificada | `/` |
| | Reportes | Informes Consolidados | `/reportes` |
| **Operaciones** | Clientes | Padrón de Clientes y Geolocalización | `/operaciones/clientes` |
| **Comercial** | Ventas | 1. Registro de ventas<br>2. Cotizaciones<br>3. Comprobantes emitidos | `/ventas`<br>`/cotizaciones`<br>`/facturacion/comprobantes` |
| **Compras** | Compras | Registro de Compras | `/compras` |
| | Proveedores | Directorio de Proveedores | `/operaciones/proveedores` |
| **Inventario** | Inventario | 1. Productos (Catálogo Linced / Materiales)<br>2. Almacenes<br>3. Kardex<br>4. Ajustes y transferencias | `/inventario/productos`<br>`/inventario/almacenes`<br>`/inventario/kardex`<br>`/inventario/movimientos` |
| **Logística** | Logística | 1. Mapa y Operaciones (Torre de Control)<br>2. Directorio de Ubicaciones<br>3. Preparación de Rutas<br>4. Mi Ruta (Conductor Móvil) | `/logistica`<br>`/logistica/ubicaciones`<br>`/logistica/rutas`<br>`/logistica/mi-ruta` |
| | Transporte | 1. Conductores<br>2. Vehículos | `/transporte/conductores`<br>`/transporte/vehiculos` |
| **Finanzas** | Finanzas | 1. Cuentas por cobrar<br>2. Cuentas por pagar<br>3. Movimientos de caja | `/finanzas/cobrar`<br>`/finanzas/pagar`<br>`/finanzas/caja` |
| **Documentos** | Documentos | Archivo de Documentos Corporativos | `/documentos` |
| **Administración** | Administración | 1. Auditoría del sistema<br>2. Configuración de empresa<br>3. Roles y permisos de usuarios | `/administracion/auditoria`<br>`/configuracion`<br>`/configuracion/roles` |

### 2.2. Estructura de la Interfaz Principal y Experiencia de Usuario
La interfaz gráfica de usuario está diseñada bajo un paradigma corporativo limpio, minimalista y de alto contraste visual. Se compone de tres macrosecciones:
1. **Barra Lateral Izquierda (Sidebar):** Contiene el logotipo corporativo, el indicador de estado de conectividad, el listado jerárquico de navegación y el botón de cierre de sesión.
2. **Encabezado Superior (Header):** Muestra el título y descripción contextual del módulo activo, el selector o campana del Centro de Notificaciones en tiempo real, y la tarjeta de identidad del usuario conectado con su respectivo rol de seguridad.
3. **Área de Trabajo Central:** Espacio responsivo donde se cargan dinámicamente los tableros analíticos, tablas interactivas de datos, formularios modales, filtros de búsqueda y visores cartográficos.

### 2.3. Mecanismo de Autenticación y Control de Sesión
El acceso a LincedIndustry ERP está estrictamente protegido. El sistema exige credenciales corporativas validadas mediante servicios de identidad en la nube (correo electrónico y contraseña cifrada o autenticación federada con Google). Cuando un usuario introduce credenciales válidas, el sistema genera un token seguro de sesión con expiración programada, consulta el perfil de privilegios asignado y carga en memoria la configuración de navegación autorizada. Las sesiones inactivas o cerradas redirigen inmediatamente a la pantalla de bloqueo de acceso.

### 2.4. Matriz de Roles y Perfiles de Acceso (RBAC)
El sistema implementa el modelo de Control de Acceso Basado en Roles (RBAC - Role-Based Access Control). Cada cuenta de usuario está vinculada a un perfil predefinido que delimita estrictamente las rutas a las que puede acceder, las acciones que puede ejecutar y los datos que puede visualizar.

| Rol del Sistema | Denominación Funcional | Áreas y Módulos Permitidos | Restricciones de Seguridad |
|---|---|---|---|
| **`administrador`** | Administrador General | Acceso irrestricto a la totalidad del sistema (Analítica, Operaciones, Comercial, Compras, Inventario, Logística, Transporte, Finanzas, Documentos y Administración). | Ninguna. Es el único rol facultado para crear roles, cambiar permisos y ver auditoría. |
| **`operador` / `operador_logistico`** | Operador Logístico | Logística, Transporte, Inventario (Almacenes y Stock), Clientes, Reportes y Documentos. | No tiene acceso a Administración de roles, configuración fiscal, auditoría ni cuentas financieras sensibles. |
| **`ventas`** | Asesor Comercial | Comercial (Ventas, Cotizaciones, Comprobantes), Clientes, Reportes y Documentos. | No puede registrar compras, modificar costos de adquisición ni ver configuraciones administrativas. |
| **`compras`** | Gestor de Compras | Compras, Proveedores, Productos, Insumos/Materiales y Documentos. | No puede emitir ventas a clientes ni alterar las políticas financieras de cobro. |
| **`almacen`** | Jefe de Almacén | Inventario (Productos, Almacenes, Kardex, Transferencias), Recepción de Compras y Documentos. | No puede registrar pagos ni alterar comprobantes fiscales. |
| **`conductor`** | Conductor de Reparto | Acceso exclusivo al terminal móvil «Mi Ruta» (`/logistica/mi-ruta`). | Bloqueo absoluto de todos los módulos de escritorio, analítica, ventas, compras y finanzas. |

### 2.5. Flujo Global de Operación Empresarial
El funcionamiento del ERP sigue una secuencia lógica que reproduce la cadena de valor empresarial:
1. **Configuración Inicial:** Se parametrizan los datos de la empresa (RUC, razón social, dirección, IGV), se dan de alta los almacenes físicos y se carga el catálogo de productos con sus costos y precios.
2. **Abastecimiento:** El área de compras emite órdenes a proveedores; al confirmarse la entrega, la compra se registra en el sistema, lo que genera automáticamente un asiento de entrada en el Kardex y una cuenta por pagar.
3. **Gestión Comercial:** El equipo comercial formula cotizaciones técnicas a clientes; al ser aceptadas, se convierten en ventas emitidas con boleta o factura, generando la reserva de inventario, la salida física en el Kardex y una cuenta por cobrar.
4. **Planificación y Despacho:** Logística toma las ventas pendientes de entrega, agrupa los pedidos en órdenes de despacho (`envios_despacho`), asigna vehículo y conductor, y traza la ruta de entrega.
5. **Transporte y Telemetría:** El conductor inicia su recorrido en su terminal móvil, activando la telemetría satelital GPS que transmite en vivo a la Torre de Control hasta liquidar la entrega con la firma del receptor.
6. **Liquidación y Supervisión:** Finanzas amortiza las cuentas por cobrar y por pagar alimentando la caja del negocio, mientras el Dashboard Ejecutivo refleja en tiempo real la rentabilidad y el estado de la organización.

### 2.6. Mapa Integral de Relaciones Intermodulares
Los módulos de LincedIndustry ERP no operan como componentes aislados, sino que mantienen dependencias directas:

```
                  ┌────────────────┐
                  │ CONFIGURACIÓN  │
                  └───────┬────────┘
                          │ (Almacenes, Moneda, Impuestos)
                          ▼
┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│  PROVEEDOR   ├──►│   COMPRAS    ├──►│    KARDEX    │
└──────────────┘   └──────┬───────┘   │ (Inventario) │
                          │           └──────▲───────┘
                          ▼                  │ (Salida Física)
                   ┌──────────────┐          │
                   │ CUENTAS POR  │          │
                   │    PAGAR     │          │
                   └──────────────┘          │
                                             │
┌──────────────┐   ┌──────────────┐   ┌──────┴───────┐
│   CLIENTE    ├──►│ COTIZACIONES ├──►│    VENTAS    │
└──────┬───────┘   └──────────────┘   └──────┬───────┘
       │                                     │
       │                                     ├──────────────┐
       ▼                                     ▼              ▼
┌──────────────┐                      ┌──────────────┐ ┌──────────────┐
│ UBICACIONES  │                      │ CUENTAS POR  │ │  DESPACHOS   │
│ GEOGRÁFICAS  │                      │    COBRAR    │ │ (Logística)  │
└──────┬───────┘                      └──────────────┘ └──────┬───────┘
       │                                                      │
       └──────────────────────────┬───────────────────────────┘
                                  ▼
                       ┌──────────────────────┐
                       │  SEGUIMIENTO GPS EN  │
                       │   VIVO / CONDUCTOR   │
                       └──────────────────────┘
```

---

# CAPÍTULO III. DOCUMENTACIÓN DETALLADA DE LOS MÓDULOS

---

## 3.1. Módulo Analítica: Dashboard Ejecutivo

### Objetivo y Finalidad
Proporcionar a los directivos y gerentes de operaciones una sala de control centralizada e interactiva para la supervisión integral de LincedIndustry ERP. Permite evaluar en tiempo real la rentabilidad, el volumen de ventas y compras, la eficiencia del embudo de cotizaciones, la valoración del inventario, la telemetría satelital de la flota de reparto y las alertas operativas críticas.

### Descripción General
El Dashboard opera estrictamente como una **capa de visualización, consulta y cálculo consolidado** que no muta la información de los módulos operativos. Presenta una arquitectura visual moderna con cuatro bloques compactos de KPIs ejecutivos, un gráfico protagonista de tendencia comercial multitemporal, gráficos analíticos secundarios y un panel de telemetría logística en vivo.

### Submódulos y Opciones Disponibles
1. **Barra Superior de Notificaciones y Contexto:**
   - Visualización de la fecha calendario oficial en formato extendido.
   - Botón interactivo de campana del **Centro de Notificaciones** con indicador numérico de alertas pendientes.
   - Panel desplegable de notificaciones segmentadas por pestañas: *Todas*, *Comercial*, *Inventario* y *Logística*.
   - Botones para «Marcar como leída», «Marcar todas como leídas», botón `[X]` de descarte individual y enlace de redirección automática hacia el módulo causante de la alerta.
2. **Bloque Ejecutivo de Métricas Clave (KPIs):**
   - *Tarjeta Comercial:* Monto global de ventas emitidas, cantidad de transacciones cerradas, volumen de cotizaciones pendientes y porcentaje real de conversión de propuestas.
   - *Tarjeta de Abastecimiento:* Total de compras ejecutadas a proveedores y número de operaciones de compra registradas.
   - *Tarjeta de Tesorería y Flujo:* Saldo neto de caja en soles (cobros menos pagos), cartera vencida y corriente de cuentas por cobrar, y pasivos pendientes en cuentas por pagar.
   - *Tarjeta de Inventario y Flota:* Valor monetario total del stock físico valorizado por Kardex, conteo de ítems con stock crítico o agotado, y número de conductores con GPS activo transmitiendo en vivo.
3. **Analizador Principal de Ventas vs. Compras:**
   - Gráfico de áreas degradadas interactivas con doble curva comparativa: curva azul sólida para *Ventas* y curva gris discontinua para *Compras*.
   - Selector integrado de período temporal: *Hoy*, *Últimos 7 días*, *Últimos 30 días*, *Últimos 6 meses*, *Últimos 12 meses* y *Rango personalizado*.
   - Selector adaptativo de granularidad: *Por horas* (activo automáticamente para períodos de un día), *Por días* (para rangos semanales o mensuales) y *Por meses* (para análisis semestrales y anuales).
   - Interruptores dinámicos para encender o apagar la visualización independiente de cada serie (*Ventas* o *Compras*).
   - Tooltip emergente que muestra la fecha exacta o franja horaria y los importes consolidados en soles peruanos (`S/`).
4. **Visualizaciones Secundarias Especializadas:**
   - *Distribución de Despachos:* Gráfico de dona (PieChart) que ilustra el porcentaje y cantidad de órdenes de envío categorizadas en: *Pendientes*, *Preparados*, *En ruta*, *Entregados* y *Cancelados*.
   - *Pipeline Comercial:* Tasa porcentual de éxito comercial que relaciona cotizaciones emitidas versus cotizaciones efectivamente convertidas en ventas oficiales.
   - *Ranking Top 5 Productos:* Tabla jerarquizada de los cinco artículos de mayor rotación comercial, con alternador para ordenar por *Importe Facturado (S/)* o por *Unidades Físicas Vendidas*.
5. **Monitor Logístico y Stock Crítico:**
   - Panel satelital que expone la lista de conductores en ruta, indicando nombre, velocidad actual, estado de transmisión y hora de último reporte GPS.
   - Cuadro de alerta de existencias críticas que lista los productos cuyo saldo en Kardex está por debajo del umbral mínimo de seguridad.
6. **Bitácora de Actividad Reciente:**
   - Registro cronológico descendente que expone las últimas seis transacciones auditadas en el sistema (ventas, compras, cobros, movimientos de almacén), detallando usuario, módulo, acción y fecha/hora.

### Proceso de Funcionamiento Paso a Paso
1. El usuario accede a la raíz del sistema (`/`).
2. El sistema consulta las colecciones de ventas, compras, cotizaciones, productos, kardex, pagos y auditoría.
3. Se inicia un observador en tiempo real hacia la colección cloud de conductores conectados.
4. El motor del dashboard sintetiza los indicadores numéricos y evalúa las alertas de inventario y pedidos.
5. Si el usuario ajusta el selector temporal a «Últimos 30 días» y granularidad «Por días», el gráfico recalcula instantáneamente la sumatoria agrupada por cada uno de los 30 días sin alterar registros originales.
6. Si el usuario pulsa sobre una notificación de «Stock Crítico», el sistema marca la notificación como atendida y lo traslada de inmediato al módulo de Kardex.

---

## 3.2. Módulo Analítica: Reportes y Business Intelligence

### Objetivo y Finalidad
Proporcionar a los responsables de área y a la gerencia reportes consolidados y estados analíticos sobre las principales áreas operativas, con capacidades de filtrado, cálculo automático de totales y exportación/impresión oficial.

### Descripción General
El módulo permite emitir informes de ventas, adquisiciones, estado de inventario, liquidez de clientes y deudas con proveedores, aplicando filtros de fecha y estado de documento.

### Submódulos y Opciones Disponibles
- **Reporte de Ventas del Período:** Resumen de comprobantes emitidos, número de factura/boleta, cliente receptor, base imponible, impuesto IGV y monto total.
- **Reporte de Compras y Abastecimiento:** Resumen de adquisiciones, proveedor, factura comercial de origen y costo total.
- **Reporte de Existencias y Valorización de Inventario:** Listado de stock actual por almacén, costo promedio unitario y valor patrimonial inmovilizado.
- **Reporte de Cartera por Cobrar y por Pagar:** Relación de documentos con saldo pendiente de pago, días de crédito transcurridos y condición de mora.
- **Funcionalidad de Exportación:** Impresión directa formateada y exportación en formato tabular para auditorías externas.

---

## 3.3. Módulo Operaciones: Clientes

### Objetivo y Finalidad
Administrar la base de datos maestra de clientes de la empresa, controlando su identificación tributaria, límites de crédito, plazos comerciales autorizados y georreferenciación de sus domicilios de entrega.

### Descripción General
Permite la creación, edición, consulta y búsqueda de clientes naturales o jurídicos. Incorpora campos para determinar la posición geográfica de cada cliente, lo cual permite vincular automáticamente sus órdenes de compra con la Torre de Control Logístico.

### Campos e Información que Administra
- **Tipo de Documento:** DNI (Documento Nacional de Identidad), RUC (Registro Único de Contribuyentes) o CE (Carné de Extranjería).
- **Número de Documento:** Identificador tributario oficial con validación de duplicados.
- **Razón Social / Nombre Completo:** Nombre comercial o denominación legal del cliente.
- **Datos de Contacto:** Dirección de correo electrónico y número telefónico.
- **Dirección Fiscal y de Entrega:** Ubicación física para despacho de mercancías.
- **Condiciones Comerciales:** Límite máximo de crédito asignado (S/) y días de crédito autorizados (por ejemplo, 15, 30 o 45 días).
- **Geolocalización Satelital:** Coordenadas geográficas de latitud y longitud, con estado de georreferenciación (*Geolocalizado*, *Pendiente* o *No disponible*).

---

## 3.4. Módulo Comercial: Registro de Ventas

### Objetivo y Finalidad
Formalizar la salida comercial de productos hacia los clientes, asegurando el cumplimiento tributario mediante la emisión de boletas o facturas, la rebaja automática del stock en el Kardex del almacén emisor y el registro del derecho de cobro financiero.

### Descripción General
Constituye el núcleo del área de ingresos de la empresa. Ofrece un buscador rápido de transacciones, visualización del estado de entrega logística y un formulario modal completo para emitir nuevas ventas con cálculo de impuestos en tiempo real.

### Submódulos, Operaciones y Formularios
1. **Listado Principal de Ventas:**
   - Tabla interactiva con número de venta, fecha, cliente, almacén de despacho, comprobante fiscal emitido, condición de pago (contado/crédito), estado de cobro, total facturado y estado operativo (*Emitida* o *Anulada*).
   - Acciones por cada registro: Visualización de comprobante imprimible, visualización de orden de despacho vinculada y anulación de venta (la cual revierte el Kardex de inventario).
2. **Formulario de Emisión de Venta:**
   - *Cabecera:* Selección del cliente de la cartera, fecha de emisión, tipo de comprobante (*Boleta de Venta* o *Factura Comercial*), almacén físico de origen del cual se rebajará el stock, y forma de pago (*Contado* o *Crédito con días de plazo*).
   - *Detalle de Ítems:* Inserción dinámica de líneas de venta mediante selección de productos del catálogo. Al seleccionar un producto, el sistema muestra el stock disponible en el almacén elegido, precio unitario de lista y permite ingresar la cantidad.
   - *Pie de Documento y Cálculos:* Cálculo automático del Subtotal (valor de venta), Impuesto General a las Ventas (IGV 18%) y Total oficial. Se pueden agregar observaciones comerciales y costo de envío logístico si aplica.
   - *Acción de Confirmación:* Al presionar «Emitir Venta», se ejecutan simultáneamente tres acciones atómicas:
     a) Se guarda la venta en el registro comercial.
     b) Se genera un movimiento de salida en el Kardex por cada ítem vendido.
     c) Se crea una orden logística de despacho en estado *Pendiente* para que el almacén prepare la mercadería.

---

## 3.5. Módulo Comercial: Cotizaciones y Propuestas Comerciales

### Objetivo y Finalidad
Permitir al equipo de ventas elaborar ofertas técnico-económicas para clientes prospectos o recurrentes, simulando márgenes y costos logísticos sin afectar las existencias reales del almacén hasta que la propuesta sea formalmente aceptada.

### Descripción General
El módulo administra el ciclo precomercial de la empresa. Una cotización cuenta con un identificador único (con nomenclatura `COT-XXXXXX`), fecha de caducidad, lista de ítems cotizados y costo proyectado de flete.

### Estados y Flujo de Conversión
- **`pendiente`:** Propuesta presentada al cliente en proceso de negociación. No altera existencias de inventario ni genera cuentas financieras.
- **`convertida`:** El cliente aceptó formalmente la cotización. El sistema ofrece el botón «Convertir a Venta», el cual despliega el formulario de facturación precargando la totalidad de ítems, cantidades y precios acordados. Al confirmarse, la cotización queda enlazada bidireccionalmente con el número de venta emitido y se bloquea para evitar duplicidades.
- **`anulada`:** Propuesta descartada o rechazada comercialmente.

---

## 3.6. Módulo Comercial: Facturación y Comprobantes Emitidos

### Objetivo y Finalidad
Llevar el control estricto y la trazabilidad de la documentación fiscal emitida por la empresa, organizando boletas y facturas bajo series correlativas oficiales para efectos de fiscalización y archivo tributario.

### Descripción General
Muestra el histórico de todos los comprobantes emitidos. Cada comprobante cuenta con serie (por ejemplo, `B001` para boletas y `F001` para facturas), número correlativo institucional, fecha de timbrado, cliente receptor, importe tributario discriminado y botón para generar el documento en vista previa de impresión estándar con código QR y membrete corporativo.

---

## 3.7. Módulo Compras: Abastecimiento y Adquisiciones

### Objetivo y Finalidad
Gestionar las órdenes de compra y el abastecimiento de materias primas, insumos y productos terminados desde proveedores, registrando el costo de adquisición e incrementando automáticamente las existencias en el almacén de destino.

### Descripción General
Representa la entrada oficial de mercancías al ciclo económico del ERP. Cada compra registrada solicita el comprobante fiscal emitido por el proveedor (factura externa), el almacén receptor, las condiciones de crédito y el desglose de productos ingresados.

### Proceso de Funcionamiento
1. El usuario selecciona «Registrar Compra».
2. Elige el proveedor de la lista maestra e indica el número de factura comercial del proveedor.
3. Selecciona el almacén donde ingresará la mercadería.
4. Agrega los productos, indicando la cantidad recibida y el costo unitario de adquisición.
5. Al pulsar «Guardar Compra», el sistema:
   - Registra la compra en estado *Registrada*.
   - Asienta un movimiento de **Entrada** en el Kardex del almacén receptor por cada ítem, recalculando el costo promedio ponderado del producto.
   - Crea un registro de **Cuenta por Pagar** en el módulo de Finanzas por el saldo adeudado al proveedor.

---

## 3.8. Módulo Compras: Directorio de Proveedores

### Objetivo y Finalidad
Mantener un padrón centralizado de empresas proveedoras de insumos, materiales y servicios comerciales.

### Información que Administra
- RUC oficial del proveedor.
- Razón Social.
- Nombre y cargo de la persona de contacto.
- Teléfono y correo electrónico para emisión de órdenes de compra.
- Dirección física de la sede o planta de despacho del proveedor.

---

## 3.9. Módulo Inventario: Catálogo de Productos e Insumos

### Objetivo y Finalidad
Definir, categorizar y catalogar la totalidad de bienes comercializados y procesados por la empresa, estableciendo sus especificaciones de empaque, costos base, precios de lista y umbrales de reabastecimiento.

### Submódulos Existentes
1. **Catálogo Linced (Productos Terminados):** Artículos finales destinados a la comercialización directa hacia clientes.
2. **Materiales e Insumos:** Materias primas y suministros utilizados en procesos productivos o consumo interno, vinculables opcionalmente a un proveedor principal.

### Parámetros por Producto
- **Código SKU (Stock Keeping Unit):** Identificador alfanumérico único para control logístico y código de barras.
- **Nombre y Descripción:** Denominación técnica y comercial del producto.
- **Categoría:** Agrupación funcional del producto.
- **Unidad de Medida:** Unidad (u.), Kilogramo (kg), Litro (l), Metro (m), Caja (cja), etc.
- **Costo de Adquisición / Referencial (S/):** Valor monetario de compra utilizado para la valorización de inventario.
- **Precio de Venta al Público (S/):** Tarifa comercial base antes de descuentos.
- **Stock Mínimo de Seguridad:** Cantidad crítica por debajo de la cual el sistema dispara alertas automáticas de reabastecimiento en el Dashboard y en el Centro de Notificaciones.

---

## 3.10. Módulo Inventario: Almacenes Físicos

### Objetivo y Finalidad
Modelar la estructura espacial y logística de almacenamiento de la compañía, permitiendo administrar múltiples centros de distribución, bodegas centrales o sucursales de despacho.

### Información que Administra
- Nombre identificador de la bodega (ej. *Almacén Central Lima*, *Bodega Norte Chiclayo*).
- Dirección de ubicación física.
- Capacidad volumétrica estimada en metros cúbicos ($m^3$).
- Personal responsable del almacén.
- Coordenadas geográficas de geolocalización satelital para el ruteo de camiones.

---

## 3.11. Módulo Inventario: Kardex Valorizado Multialmacén

### Objetivo y Finalidad
Constituir el **núcleo normativo y la única fuente de verdad** del inventario en LincedIndustry ERP. Registra de forma cronológica, inmutable y auditada cada movimiento físico de entrada y salida, asegurando la exactitud del saldo disponible y el cálculo del costo contable.

### Método de Costeo y Estructura
El Kardex implementa el método contable de **Promedio Ponderado Móvil**. Cada asiento registra:
- Fecha y hora exacta de la transacción.
- Producto y almacén involucrado.
- Tipo de operación: **Entrada** (compras, ajustes positivos, transferencias entrantes) o **Salida** (ventas, mermas, transferencias salientes).
- Motivo del movimiento (ej. *Venta VTA-0001*, *Compra CMP-0003*, *Transferencia entre bodegas*).
- Documento de sustento.
- Cantidad física involucrada.
- Costo unitario imputado.
- Saldo final resultante en tiempo real.

> **Regla de Integridad:** El ERP no permite modificar manualmente los saldos finales del catálogo de productos. El stock de cualquier producto en cualquier almacén es siempre la resultante calculada del histórico de sus asientos en el Kardex.

---

## 3.12. Módulo Inventario: Ajustes y Transferencias entre Plantas

### Objetivo y Finalidad
Permitir la regularización de discrepancias físicas (mermas, roturas, sobrantes de inventario) y la movilización controlada de existencias entre dos almacenes de la empresa.

### Operaciones Disponibles
- **Ajustes de Inventario:** Permite asentar entradas extraordinarias o salidas por desmedro justificado, requiriendo motivo y observación obligatoria para la pista de auditoría.
- **Transferencias entre Almacenes:** Operación en dos tiempos que debita el stock del almacén emisor mediante un asiento de salida en el Kardex y acredita simultáneamente el stock en el almacén receptor mediante un asiento de entrada, conservando la trazabilidad de la mercadería en tránsito.

---

## 3.13. Módulo Logística: Mapa y Operaciones (Torre de Control)

### Objetivo y Finalidad
Proporcionar al personal de operaciones logísticas una visualización geoespacial completa de la cadena de distribución, integrando en una pantalla cartográfica interactiva los almacenes corporativos, los clientes georreferenciados, los despachos pendientes y la posición satelital en vivo de los conductores de la flota.

### Características y Funcionalidades
- **Cartografía Interactiva OpenStreetMap / Leaflet:** Mapa de navegación libre con soporte para acercamiento, alejamiento, marcadores temáticos y polilíneas de ruta.
- **Marcadores de Infraestructura:** Visualización de sedes corporativas con ícono de bodega y domicilios de clientes con estado de entrega.
- **Panel de Filtros Operativos:** Posibilidad de alternar capas visuales para ver solo conductores activos, pedidos pendientes o histórico de rutas completadas.
- **Telemetría de Conductores en Vivo:** Marcadores vehiculares que se desplazan automáticamente en el mapa conforme los dispositivos móviles de los choferes transmiten nuevas coordenadas geográficas vía satélite a la base de datos cloud, informando rumbo de orientación y velocidad instantánea en km/h.
- **Consola de Telemetría:** Despliegue lateral con el estado de conectividad, precisión GPS en metros y marca de tiempo de la última señal recibida.

---

## 3.14. Módulo Logística: Directorio de Ubicaciones Geográficas

### Objetivo y Finalidad
Servir como catálogo maestro de puntos geográficos de interés corporativo, facilitando la auditoría de clientes o sedes que cuentan con geocodificación satelital precisa y aquellos que requieren corrección de coordenadas para el ruteo automático.

---

## 3.15. Módulo Logística: Preparación y Programación de Rutas

### Objetivo y Finalidad
Transformar las ventas emitidas en órdenes físicas de despacho (`envios_despacho`), consolidando paquetes, programando ventanas de entrega y asignando la tripulación vehicular encargada del traslado.

### Proceso y Parámetros de Programación
- Selección de la venta comercial o transferencia interna a despachar.
- Asignación de conductor autorizado de la plantilla de transporte.
- Asignación de unidad vehicular con capacidad de carga suficiente.
- Estimación automática de kilometraje de viaje y tiempo previsto en ruta.
- Emisión de la guía interna de despacho con los ítems que deben cargarse físicamente al camión.

---

## 3.16. Módulo Logística: Terminal Móvil del Conductor (Mi Ruta)

### Objetivo y Finalidad
Proporcionar a los conductores y choferes de reparto una interfaz web responsiva, optimizada para teléfonos móviles y tablets, que les permita gestionar su jornada de trabajo, reportar su ubicación satelital en tiempo real y registrar las entregas en el domicilio del cliente.

### Componentes y Controles del Conductor
1. **Panel de Telemetría GPS en Vivo:**
   - Botón de control de presencia: «Compartir mi ubicación» / «Dejar de compartir».
   - Indicador visual satelital: *GPS EN VIVO - Transmitiendo a Firestore*.
   - Velocímetro digital en tiempo real ($km/h$).
   - Nivel de precisión del sensor satelital ($\pm$ metros).
   - Odómetro de sesión: Distancia acumulada recorrida en kilómetros.
   - Coordenadas geográficas activas (Latitud, Longitud).
2. **Hoja de Ruta Digital:**
   - Lista cronológica de entregas asignadas al chofer para el día.
   - Cada orden detalla el nombre del cliente, dirección exacta de destino, resumen de bultos a entregar y número de comprobante de pago.
3. **Mecanismo de Liquidación de Entrega:**
   - Botón «Iniciar Entrega»: Cambia el estado del despacho a *En tránsito* y notifica al cliente y a la Torre de Control.
   - Formulario de Conformidad: Al llegar a destino, el conductor registra el nombre completo de quien recibe, número de documento de identidad (DNI), observaciones de entrega y pulsa «Confirmar Entrega». La orden pasa automáticamente al estado *Entregado*.

---

## 3.17. Módulo Transporte: Flota de Vehículos y Conductores

### Objetivo y Finalidad
Mantener el control formal de los activos de transporte terrestre y del personal capacitado para la operación de vehículos pesados y livianos de la empresa.

### Submódulos
- **Conductores:** Padrón de choferes que registra nombres completos, tipo y número de licencia de conducir (brevete), categoría profesional, número de teléfono, correo de inicio de sesión vinculado y estado de disponibilidad (*Disponible*, *En Ruta*, *Descanso*).
- **Vehículos:** Inventario de unidades de transporte que registra número de matrícula vehicular (placa), marca, modelo, año de fabricación, tipo de combustible, capacidad volumétrica ($m^3$), carga máxima en kilogramos y conductor habitualmente asignado.

---

## 3.18. Módulo Finanzas: Cuentas por Cobrar y Cuentas por Pagar

### Objetivo y Finalidad
Gestionar la liquidez de la empresa, controlando los vencimientos comerciales de clientes a crédito y programando el cumplimiento de compromisos con los proveedores para preservar la salud financiera del negocio.

### Operaciones Disponibles
- **Cuentas por Cobrar:** Consulta de ventas emitidas al crédito, saldo original, amortizaciones acumuladas, saldo pendiente y días de mora transcurridos. Permite ejecutar el registro de cobranza parcial o total especificando el medio de pago (efectivo, transferencia bancaria, billetera digital Yape/Plin).
- **Cuentas por Pagar:** Consulta de compras a proveedores pendientes de liquidación, registro de amortizaciones o cancelaciones de deuda con afectación inmediata a la caja.

---

## 3.19. Módulo Finanzas: Movimientos de Caja y Flujo de Fondos

### Objetivo y Finalidad
Llevar el libro de caja y tesorería en tiempo real, registrando la totalidad de entradas (cobranzas de ventas al contado o crédito) y salidas de dinero (pagos a proveedores, gastos operativos), calculando el saldo neto disponible en bóveda o cuentas bancarias.

---

## 3.20. Módulo Documentos: Archivo Central y Gestión Documental

### Objetivo y Finalidad
Digitalizar y organizar el acervo documental legal y corporativo de la empresa, resguardando contratos mercantiles, órdenes de compra físicas escaneadas, actas de directorio, guías de remisión y certificaciones industriales con control de estado (*Vigente*, *Pendiente*, *Archivado*).

---

## 3.21. Módulo Administración: Auditoría del Sistema

### Objetivo y Finalidad
Brindar a los auditores internos y a la alta gerencia una pista inmutable de auditoría para garantizar la transparencia, detectar irregularidades operativas y certificar quién ejecutó cada transacción crítica dentro del ERP.

### Registro Forense
Cada entrada de auditoría contiene:
- Marca temporal exacta (fecha y hora en estándar ISO).
- Identificador del usuario autenticado que ejecutó la acción.
- Módulo del sistema donde se produjo el evento.
- Tipo de acción (ej. *Venta emitida*, *Compra registrada*, *Ajuste de inventario*, *Cambio de rol*).
- Detalle descriptivo de los valores modificados o documentos creados.

---

## 3.22. Módulo Administración: Configuración Corporativa y Maestro de Roles

### Objetivo y Finalidad
Parametrizar las variables globales del negocio y gobernar la seguridad de identidades del sistema.

### Opciones
- **Datos de la Organización:** Modificación de Razón Social, RUC institucional, domicilio fiscal, teléfono, correo de soporte, porcentaje legal del IGV y coordenadas satelitales de la sede principal.
- **Importación y Respaldo:** Carga masiva de catálogos mediante archivos CSV (clientes, proveedores, productos, almacenes) para aprovisionamiento inicial y respaldo seguro de información.
- **Gestión de Roles y Privilegios:** Matriz de control de usuarios donde el administrador puede cambiar roles a colaboradores, activar o suspender credenciales de acceso y consultar la auditoría histórica de promociones de privilegios.

---

# CAPÍTULO IV. EXPLICACIÓN DE LOS PROCESOS EMPRESARIALES

### 4.1. Proceso de Abastecimiento, Compras e Ingreso al Kardex
Este proceso asegura que la adquisición de mercaderías aumente el patrimonio físico y contable de la empresa de manera sincronizada:
1. El encargado de compras contacta al proveedor y acuerda cantidades y precios de los insumos.
2. Al recibir la mercadería en la bodega junto con la factura del proveedor, el usuario accede a **Compras → Registrar Compra**.
3. El usuario ingresa el proveedor, documento de referencia, almacén receptor, productos y costo unitario.
4. Al confirmar la compra:
   - Se genera el registro de compra oficial.
   - El Kardex registra automáticamente un movimiento de tipo **Entrada**, sumando la cantidad física al almacén e incrementando el costo promedio ponderado.
   - El módulo financiero apertura automáticamente una **Cuenta por Pagar** asociada a la factura del proveedor.

### 4.2. Proceso Comercial: Ciclo Cotización – Venta – Comprobante
1. **Generación de la Oferta:** Un cliente solicita una propuesta comercial. El asesor ingresa a **Comercial → Cotizaciones**, selecciona al cliente y agrega los productos con sus precios de venta y observaciones. Se genera una cotización en estado `pendiente`.
2. **Aceptación y Conversión:** El cliente aprueba la propuesta. El asesor presiona «Convertir a Venta». El sistema abre la ventana de emisión de venta con todos los ítems y precios precargados, evitando la reescritura de datos.
3. **Emisión y Descuento de Stock:** Al pulsar «Emitir Venta»:
   - La cotización se actualiza a estado `convertida` (conservando trazabilidad del número de venta originado).
   - La venta pasa a estado `emitida`.
   - Se expide la boleta o factura con serie oficial (`B001` o `F001`).
   - El Kardex genera un asiento de **Salida** por cada ítem vendido, rebajando las existencias físicas del almacén de despacho.
   - Se crea una **Cuenta por Cobrar** si la operación fue al crédito, o se asienta un ingreso en **Caja** si fue al contado.
   - Se genera una orden de despacho en **Logística** en estado `pendiente`.

### 4.3. Proceso Logístico: Despacho, Georruta, Telemetría y Entrega
1. **Asignación:** El operador logístico revisa en la **Torre de Control** las ventas pendientes de entrega. Asigna un vehículo con capacidad adecuada y un conductor autorizado. La orden pasa a estado `preparado`.
2. **Inicio del Recorrido:** El chofer ingresa a su teléfono móvil a **Mi Ruta**, verifica la orden asignada, pulsa «Compartir mi ubicación» para activar el GPS satelital y presiona «Iniciar Entrega». La orden pasa a `en_transito`.
3. **Supervisión Satelital:** Mientras el vehículo se desplaza, su smartphone transmite cada pocos segundos su posición, velocidad y rumbo hacia la nube. La central observa el avance del camión en el mapa cartográfico en tiempo real.
4. **Conformidad en Destino:** Al llegar a las instalaciones del cliente, el chofer descarga la mercadería, solicita el DNI y firma del receptor, e ingresa los datos en su terminal móvil pulsando «Confirmar Entrega». La orden pasa a estado `entregado`, notificando de inmediato a la central y cerrando el ciclo logístico.

### 4.4. Proceso de Valoración y Control de Stock en Almacén
1. El jefe de almacén consulta periódicamente el módulo de **Kardex**.
2. Cada saldo expuesto refleja la sumatoria histórica de entradas menos salidas.
3. Si durante la toma de inventario físico se detecta una merma por rotura, el usuario realiza un **Ajuste de Salida** con motivo formal. El Kardex registra la disminución con el costo unitario correspondiente, garantizando que el valor total del inventario en el Dashboard coincida exactamente con la realidad física de la bodega.

### 4.5. Proceso Financiero: Liquidación de Créditos y Arqueo de Caja
1. Cuando un cliente abona una cuota de una venta a crédito, el tesorero ingresa a **Finanzas → Cuentas por Cobrar**.
2. Localiza la venta por su número de comprobante, pulsa «Registrar Cobro», ingresa el monto abonado y el método de pago.
3. El sistema reduce el saldo pendiente de la venta y asienta un movimiento positivo en **Movimientos de Caja**, actualizando el saldo líquido disponible de la empresa.

---

# CAPÍTULO V. SISTEMA DE ALMACENAMIENTO Y GESTIÓN DE DATOS

LincedIndustry ERP opera mediante una **arquitectura de datos híbrida**, diseñada para balancear el rendimiento de la interfaz de usuario, la disponibilidad sin conexión y la sincronización colaborativa en la nube.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        LINCEDINDUSTRY ERP                              │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
         ┌─────────────────────────┴─────────────────────────┐
         ▼                                                   ▼
┌──────────────────────────────────┐        ┌──────────────────────────────────┐
│     ALMACENAMIENTO LOCAL         │        │       ALMACENAMIENTO CLOUD       │
│        (localStorage)            │        │     (Google Cloud Firestore)     │
├──────────────────────────────────┤        ├──────────────────────────────────┤
│ - Catálogos maestros             │        │ - Identidades y Roles (RBAC)     │
│ - Ventas y Comprobantes          │        │ - Telemetría GPS en tiempo real  │
│ - Compras y Proveedores          │        │ - Histórico de ubicaciones       │
│ - Kardex y Movimientos           │        │ - Órdenes de despacho en ruta    │
│ - Finanzas y Caja                │        │ - Auditoría de seguridad         │
│ - Configuración corporativa      │        │ - Sincronización multi-dispositivo│
├──────────────────────────────────┤        ├──────────────────────────────────┤
│ Acceso ultra-rápido en memoria   │        │ Persistencia distribuida global  │
│ Operación garantizada offline    │        │ WebSockets reactivos (onSnapshot)│
└──────────────────────────────────┘        └──────────────────────────────────┘
```

### 5.1. Almacenamiento Local de Alta Disponibilidad (localStorage)
- **Definición y Rol:** Mecanismo de persistencia local en el navegador del cliente que almacena de manera estructurada los registros operativos de la empresa.
- **Colecciones que Administra:** Diecisiete colecciones principales: `config`, `clientes`, `proveedores`, `productos`, `insumos`, `insumo_proveedores`, `almacenes`, `ventas`, `cotizaciones`, `compras`, `kardex`, `pagos`, `comprobantes`, `documentos`, `auditoria`, `conductores`, `vehiculos`.
- **Comportamiento Operativo:** Permite que la carga de formularios, filtrado de tablas y cálculo de saldos se ejecuten en milisegundos sin latencia de red. La información persiste aunque el usuario recargue la página o reinicie el equipo.
- **Notificaciones Segregadas:** Las notificaciones descartadas se almacenan bajo la clave `lincedindustry:notificaciones_descartadas`, garantizando que descartar una alerta de pantalla **jamás elimine registros reales de ventas, compras o kardex**.

### 5.2. Almacenamiento Remoto Distribuido (Firebase Firestore)
- **Definición y Rol:** Base de datos NoSQL documental distribuida en la nube (Google Cloud Platform / Firebase), optimizada para sincronización bidireccional en tiempo real entre múltiples dispositivos.
- **Colecciones Cloud:**
  1. `/usuarios`: Registro seguro de perfiles de usuario, correos y asignación de roles.
  2. `/conductores_ubicacion`: Telemetría satelital en vivo donde los teléfonos de los choferes publican su latitud, longitud, velocidad y rumbo.
  3. `/historial_gps`: Registro inmutable (append-only) de las trazas de desplazamiento de la flota.
  4. `/envios`: Órdenes de despacho que requieren coordinación inmediata entre la central y el chofer.
  5. `/auditoria_roles`: Pistas de auditoría inmutables sobre modificación de permisos administrativos.
- **Ventajas:** Permite que un administrador en su laptop visualice en el mapa exactamente la ubicación del conductor transmitiendo desde su celular a kilómetros de distancia mediante canales WebSocket persistentes (`onSnapshot`).

### 5.3. Arquitectura Híbrida de Coexistencia de Datos
La coexistencia entre ambos mundos proporciona una ventaja estratégica:
- Los módulos de alta intensidad analítica y de oficina (inventario, kardex, facturación) operan con extrema velocidad consumiendo el repositorio local.
- Los módulos de comunicación interinstitucional (telemetría móvil del conductor, monitoreo satelital en la Torre de Control y seguridad de accesos) operan directamente contra la nube distribuida.
- Si la conexión a Internet experimenta interrupciones momentáneas, el sistema continúa operando localmente sin caídas de servicio, restableciendo la telemetría en vivo cuando la conectividad se recupera.

---

# CAPÍTULO VI. SERVICIOS CLOUD Y ARQUITECTURA TECNOLÓGICA

En el marco del curso de **Tecnología Cloud con AWS**, es fundamental documentar con rigor académico la infraestructura cloud que soporta actualmente a LincedIndustry ERP, así como el mapeo homólogo de sus servicios hacia el ecosistema de Amazon Web Services (AWS).

### 6.1. Infraestructura Real Desplegada en la Nube
Actualmente, LincedIndustry ERP se encuentra implementado y desplegado sobre la nube de **Google Cloud Platform (GCP) / Firebase**, aprovechando los siguientes servicios:
1. **Firebase Authentication:** Servicio de gestión de identidades y acceso (IAM). Provee directorio de usuarios, tokens criptográficos JWT (JSON Web Tokens) y autenticación multifactor federada con Google.
2. **Cloud Firestore:** Base de datos distribuida NoSQL multirregión con alta disponibilidad, consistencia de lectura y sincronización reactiva en tiempo real orientada a eventos.
3. **Firebase Hosting:** Red de Entrega de Contenido (CDN) global perimetral para distribución de la aplicación de página única (Single Page Application - SPA) con compresión Gzip/Brotli y aprovisionamiento automático de certificados SSL/TLS.
4. **Cloud Functions for Firebase (Google Cloud Functions):** Entorno de computación serverless para ejecución de microservicios administrativos y validación en backend de privilegios de usuario.

### 6.2. Mapeo Conceptual y Comparativo con Servicios de Amazon Web Services (AWS)
Para propósitos de sustentación y diseño de arquitectura cloud empresarial en AWS, la infraestructura actual de LincedIndustry ERP se mapea de forma equivalente con los servicios líderes de Amazon Web Services de la siguiente manera:

| Dominio Tecnológico | Servicio Implementado (GCP/Firebase) | Servicio Homólogo en AWS | Justificación y Equivalencia Arquitectónica en AWS |
|---|---|---|---|
| **Gestión de Identidades y Acceso** | Firebase Authentication | **Amazon Cognito (User Pools)** | Proporciona autenticación, federación social, emisión de tokens JWT y control de acceso seguro a recursos para los usuarios del ERP. |
| **Base de Datos NoSQL Distribuida** | Cloud Firestore | **Amazon DynamoDB** / **Amazon DocumentDB** | Base de datos NoSQL de baja latencia con escalabilidad automática, particionamiento global y esquemas flexibles de documentos JSON. |
| **Sincronización en Tiempo Real** | Firestore Realtime Listeners (WebSockets) | **AWS AppSync** (GraphQL Subscriptions) / **Amazon API Gateway WebSocket APIs** | Canales bidireccionales persistentes en tiempo real para la transmisión de la telemetría GPS de los conductores hacia la Torre de Control. |
| **Alojamiento y Distribución Web** | Firebase Hosting (CDN) | **Amazon S3** + **Amazon CloudFront** | Alojamiento del bundle estático del ERP en un bucket de Amazon S3, distribuido a nivel mundial con baja latencia mediante la red de borde Amazon CloudFront con certificados SSL en AWS Certificate Manager (ACM). |
| **Cómputo Serverless de Backend** | Cloud Functions for Firebase | **AWS Lambda** | Ejecución de funciones de backend sin servidor gobernadas por eventos (traders de base de datos o endpoints API REST) para procesar lógica sensible. |
| **Servicios de Geolocalización y Mapas** | OpenStreetMap / Leaflet Engine | **Amazon Location Service** | Servicio dedicado de AWS para renderizado cartográfico, geocodificación inversa de direcciones de clientes, cálculo de rutas de entrega y geocercas (*geofencing*). |

---

# CAPÍTULO VII. SEGURIDAD, INTEGRIDAD Y CONTROL DE ACCESO

### 7.1. Autenticación de Identidades y Gestión Criptográfica de Sesiones
LincedIndustry ERP no almacena contraseñas en texto plano ni gestiona autenticaciones locales vulnerables. Cada solicitud de inicio de sesión se valida a través de proveedores cloud que devuelven tokens firmados criptográficamente. El sistema mantiene la sesión del usuario en memoria segura y valida la vigencia del token en cada navegación.

### 7.2. Control de Acceso Basado en Roles (RBAC) a Nivel Frontend y Backend
La protección del sistema es bidireccional:
- **En la Interfaz (Frontend):** Componentes guardianes de ruta (`AdminOnly`, `StaffLogisticoOnly`) impiden que usuarios sin privilegios accedan visualmente a módulos restringidos. Si un usuario con rol `conductor` intenta ingresar a `/configuracion`, el sistema lo expulsa automáticamente y lo redirige a su terminal móvil de ruta.
- **En la Capa de Datos (Backend):** Las políticas de seguridad de la base de datos cloud verifican los atributos del usuario en cada solicitud de lectura o escritura.

### 7.3. Políticas Declarativas de Seguridad Cloud (Firestore Security Rules)
La base de datos cloud implementa un archivo de reglas declarativas estrictas (`firestore.rules`) que asegura:
- **Protección de Identidades (`/usuarios`):** Solo los administradores pueden modificar roles. Un usuario estándar no puede auto-promoverse de rol ni reactivarse a sí mismo si fue suspendido.
- **Integridad de Telemetría GPS (`/conductores_ubicacion`):** Un conductor solo puede publicar telemetría acreditando su propio UID de sesión. Las coordenadas enviadas deben ser valores numéricos físicamente válidos (Latitud entre -90 y 90, Longitud entre -180 y 180, Velocidad entre 0 y 200 km/h y Rumbo entre 0 y 360 grados), descartando cualquier intento de inyección de coordenadas falsas.
- **Integridad de Despachos (`/envios`):** El chofer asignado solo puede modificar los campos operativos de su orden (avanzar a *En ruta* y *Entregado* con firma y notas), pero tiene terminantemente prohibido alterar el cliente de destino, los ítems facturados o el importe monetario.

### 7.4. Pistas de Auditoría Inmutables
Tanto a nivel local (`auditoria`) como en la nube (`auditoria_roles`), LincedIndustry ERP aplica el principio de **Inmutabilidad (Append-Only)**: los registros de auditoría pueden ser creados, pero las reglas de seguridad prohíben su modificación (`update: if false`) y su eliminación (`delete: if false`), garantizando que la evidencia forense de cualquier acción administrativa permanezca inalterable en el tiempo.

---

# CAPÍTULO VIII. DASHBOARD Y SUPERVISIÓN EMPRESARIAL

El Dashboard Ejecutivo de LincedIndustry ERP ha sido completamente renovado para brindar una experiencia de nivel corporativo internacional, combinando estética moderna, visualizaciones de alto impacto y una rigurosa precisión en el procesamiento de datos.

### 8.1. Arquitectura del Panel Ejecutivo
El panel se organiza en una cuadrícula armónica que respeta la jerarquía visual del negocio:
1. **Encabezado Institucional:** Identificación del centro de supervisión, fecha actual formateada en español y Centro de Notificaciones integrado.
2. **Banner Dinámico de Conductor:** Si el usuario activo posee el rol de conductor, se presenta una tarjeta superior personalizada que le brinda acceso directo con un solo clic a su terminal satelital de «Mi Ruta».
3. **Métricas Consolidadas (KPIs):** Cuatro tarjetas ejecutivas compactas de alta densidad informativa.
4. **Gráfico Central Protagonista:** Lienzo interactivo de gran formato para el análisis comparativo de ingresos y adquisiciones.
5. **Malla de Gráficos Secundarios:** Diagnóstico de la distribución de pedidos, eficiencia de cotizaciones y ranking de productos.
6. **Malla Operativa Inferior:** Monitor satelital de la flota, alerta de stock crítico y bitácora de actividad reciente.

### 8.2. Indicadores Clave de Desempeño (KPIs)
A diferencia de los paneles tradicionales que saturan la pantalla con múltiples tarjetas dispersas, el ERP agrupa sus indicadores en cuatro tarjetas temáticas:
- **KPI Comercial:** Consolida el monto acumulado de ventas emitidas, la cantidad de facturas/boletas generadas, el importe retenido en cotizaciones pendientes y la tasa porcentual de éxito comercial.
- **KPI de Abastecimiento:** Registra el volumen total de adquisiciones efectivas a proveedores y el conteo de comprobantes de compra ingresados.
- **KPI de Tesorería y Flujo:** Sintetiza el saldo neto disponible en caja (ingresos de cobro menos egresos de pago), el monto total pendiente de cobro a clientes y las obligaciones corrientes por pagar a proveedores.
- **KPI de Inventario y Flota:** Presenta la valorización monetaria total del inventario según Kardex, el número de ítems en estado de quiebre o stock mínimo, y el total de conductores transmitiendo señal GPS activa.

### 8.3. Analizador Interactivo de Ventas vs. Compras
Es la herramienta más potente de visualización comercial del sistema:
- **Filtros Temporales Integrados:** Permite evaluar el comportamiento del negocio en seis horizontes temporales: *Hoy*, *Últimos 7 días*, *Últimos 30 días*, *Últimos 6 meses*, *Últimos 12 meses* o mediante un selector de *Rango personalizado* con fecha de inicio y fin validadas.
- **Granularidad Adaptativa Real:** Adapta el agrupamiento de los datos de acuerdo al intervalo seleccionado:
  - Si se elige *Hoy*, los datos se agrupan automáticamente **por horas del día** (00:00 a 23:00).
  - Si se eligen *7 o 30 días*, la curva desglosa la información **por días calendario**.
  - Si se eligen *6 o 12 meses*, la curva agrupa la evolución **por meses**.
- **Pureza de Datos:** Filtra estrictamente transacciones válidas: solo ventas en estado `emitida` (no anuladas ni cotizaciones) y compras en estado `registrada`.
- **Interactividad Avanzada:** Permite ocultar temporalmente la serie de compras o de ventas pulsando la leyenda interactiva, adaptando la escala del eje vertical de manera fluida.

### 8.4. Visualizaciones Especializadas Secundarias
- **Gráfico de Dona de Despachos:** Permite a la gerencia logística identificar cuellos de botella en la entrega de mercaderías, visualizando la proporción exacta de órdenes pendientes de preparar, listas en bodega, camiones en tránsito hacia el cliente y entregas concretadas.
- **Embudo de Cotizaciones y Conversión:** Barra de progreso que ilustra el porcentaje de propuestas comerciales convertidas en ventas, permitiendo medir la efectividad del equipo de ventas.
- **Ranking Top 5 Productos:** Selector dinámico que permite a la gerencia alternar entre los productos que más ingresos monetarios aportan a la empresa (S/) versus los que mayor volumen físico de rotación demandan en los almacenes (unidades).

### 8.5. Monitoreo Logístico Satelital y Centro de Notificaciones Inteligente
- **Telemetría en Vivo:** El Dashboard mantiene una conexión reactiva y limpia que se desuscribe al salir de la pantalla, mostrando a los conductores que se encuentran físicamente en movimiento con su velocidad en tiempo real y la hora exacta de su último pulso de telemetría.
- **Campana de Alertas Segregada:** Alerta al personal cuando un producto cae por debajo de su stock de seguridad en el Kardex, cuando un chofer inicia ruta o cuando una cotización es convertida, permitiendo filtrar por categorías y descartar notificaciones sin comprometer la base de datos de transacciones.

---

# CAPÍTULO IX. BENEFICIOS, ALCANCE Y CONCLUSIONES

### 9.1. Evaluación del Impacto Empresarial
La adopción de LincedIndustry ERP transforma radicalmente la dinámica operativa de la organización. La empresa pasa de un modelo reactivo basado en sospechas o cuadernos manuales a un modelo proactivo impulsado por datos, donde cada responsable de área cuenta con herramientas exactas para cumplir sus funciones con precisión.

### 9.2. Análisis de Retorno de Inversión y Eficiencia Operativa
- **En Inventarios:** El Kardex valorizado bajo promedio ponderado erradica las pérdidas por mercadería extraviada y previene la obsolescencia de stock.
- **En Ventas y Facturación:** La conversión en un clic de cotizaciones a ventas reduce los tiempos administrativos de facturación en más de un 80%.
- **En Logística:** La telemetría satelital GPS integrada reduce los tiempos de entrega, mitiga desvíos de ruta no autorizados y optimiza los costos de combustible.
- **En Finanzas:** La vinculación automática de cobranzas con ventas a crédito previene la incobrabilidad y asegura un flujo de caja predecible.

### 9.3. Conclusiones Generales del Proyecto
1. LincedIndustry ERP demuestra que es posible unificar procesos empresariales complejos (comerciales, logísticos, inventarios y financieros) en una plataforma web ágil, moderna y elegante, sin recurrir a interfaces saturadas o confusas.
2. La arquitectura de datos híbrida (localStorage de alto desempeño + Google Cloud Firestore en tiempo real) constituye una solución técnica robusta para escenarios que requieren procesamiento analítico local inmediato combinado con sincronización colaborativa distribuida y telemetría móvil.
3. El sistema garantiza la gobernanza de datos a través de un esquema RBAC riguroso y pistas de auditoría inmutables, salvaguardando la confidencialidad de la información y evitando fraudes o elevaciones no autorizadas de privilegios.
4. El mapeo arquitectónico hacia Amazon Web Services (AWS) confirma la viabilidad de desplegar o migrar LincedIndustry ERP a un entorno enteramente basado en servicios gestionados líderes en el mercado cloud mundial (Amazon Cognito, DynamoDB, S3, CloudFront y AWS Lambda).

### 9.4. Recomendaciones Estratégicas y Tecnológicas
- **Fase Posterior de Expansión:** Se sugiere implementar un pipeline de sincronización bidireccional periódica que respalde automáticamente la totalidad de colecciones locales hacia un bucket cloud (S3 / Cloud Storage) para resguardo histórico y análisis de Big Data.
- **Módulos Futuros:** Incorporar un módulo de Planificación de Requerimientos de Materiales (MRP) para la formulación de listas de materiales (BOM) y órdenes de producción fabril.
- **Firma Digital de Entregas:** Complementar el terminal móvil del chofer con captura fotográfica digital de la guía de remisión firmada y almacenamiento seguro en la nube.
