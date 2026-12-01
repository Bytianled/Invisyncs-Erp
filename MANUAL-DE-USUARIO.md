# Manual de usuario de MR. MARKET

**ERP, punto de venta y apoyo a la toma de decisiones**  
Guía de operación para Administrador, Almacén y Cajero · 3 de noviembre de 2026

Este manual describe la versión del proyecto revisada en esa fecha. Los ejemplos usan productos, cantidades y montos ilustrativos.

## Contenido

1. Acceso y navegación
2. Dashboard
3. Categorías y productos
4. Recepción de Mercancía
5. Movimientos de inventario
6. Kardex
7. Estanterías
8. Alertas de reposición
9. Clientes y proveedores
10. Punto de venta
11. Facturas
12. Órdenes de compra
13. Cuentas por pagar
14. Rutinas, ejemplos y solución de problemas

## 1. Acceso y navegación

1. Abre MR. MARKET. En **Comienza tu turno**, pulsa **Selecciona un rol**.
2. Elige **Administrador**, **Almacén** o **Cajero**. Usa el PIN de cuatro dígitos asignado a ese rol.
3. Escribe los números o usa el teclado de la pantalla. Los círculos muestran cuántos dígitos ingresaste. **BORRAR** elimina un dígito.
4. Pulsa **Ingresar**. Si la validación se completa, se abre el dashboard.
5. Usa el menú lateral para cambiar de módulo. Pulsa **Cerrar sesión** al terminar el turno, especialmente en equipos compartidos.

El acceso se realiza por rol y PIN, sin formulario de correo ni registro. Los correos que puedan aparecer en algunas pantallas corresponden a identificadores internos o a datos de contacto. Cada rol de caja usa una cuenta compartida, por lo que la actividad atribuida a esa cuenta identifica el rol y no a un empleado individual. Las reglas actuales de acceso a datos son amplias para usuarios autenticados. Los tres roles no constituyen una matriz de permisos operativos diferenciados.

Cinco intentos fallidos consecutivos bloquean ese rol durante 15 minutos. El bloqueo se aplica en el servidor y también afecta a otros operadores que usan ese mismo rol.

## 2. Dashboard

Es el resumen inicial para identificar ventas, faltantes y obligaciones que requieren atención.

| Elemento | Qué muestra y cómo usarlo |
|---|---|
| **Ventas del mes** | Importe de ventas registradas para el mes. Abre Facturas para consultar los documentos que respaldan el resumen. |
| **Cuentas por pagar** | Saldo pendiente con proveedores. Abre el módulo de pagos para revisar vencimientos y cuentas concretas. |
| **Stock bajo** | Número de productos que requieren atención en inventario. La tabla inferior muestra código, producto, stock y mínimo. |
| **Reposición** | Número de estantes que requieren reposición. La tabla inferior identifica el estante, producto, stock y mínimo. |
| **Tendencia de ventas** | Gráfico de ventas agrupadas por el período elegido. Usa **Día**, **Semana** o **Mes** para cambiar la vista. |
| **Productos más vendidos** | Clasificación de hasta cinco productos por unidades vendidas. Tiene su propio selector de período. |
| **Continúa tu día** | Accesos rápidos a recepción, punto de venta y órdenes de compra. |
| **Cuida tu inventario** | Reúne las tablas de alertas y el enlace al historial de movimientos. |
| **En tu radar** | Resumen con enlaces a inventario, reposición y obligaciones con proveedores. |
| **Últimas ventas** | Actividad reciente y acceso al listado de facturas. |
| **Asistente IA** | Escribe una pregunta y pulsa **Preguntar**. Puedes preguntar «¿Qué productos necesitan reposición?». Su respuesta depende de que el servicio esté disponible y configurado. Contrasta cifras con los módulos antes de actuar. |

Si una tabla indica que no hay alertas, no encontró registros que cumplieran el criterio. Si el gráfico no tiene datos, revisa el período y el historial correspondiente.

## 3. Categorías y productos

La categoría agrupa artículos. El producto es el registro que usan el escáner, las ventas y el inventario.

### Categorías

- El buscador de categorías reduce la lista por nombre. Selecciona una para ver sus productos.
- El botón **+** abre **Nueva categoría**. Ingresa el **Nombre**, elige el **Color** y pulsa **Guardar**.
- **Editar categoría** permite actualizar esos datos. El color ayuda a reconocer el grupo.

### Productos

En la categoría, pulsa **+ Nuevo producto** y completa:

| Campo | Finalidad |
|---|---|
| **Código de barras** | Identifica el artículo en recepción, asignación a estantes y venta. Introduce el código completo. |
| **Nombre** | Descripción reconocible para elegir el artículo correcto. |
| **Precio compra** | Costo inicial de referencia por unidad. |
| **Precio venta** | Importe por unidad usado como referencia comercial. |
| **Stock mínimo** | Umbral de alerta para inventario. Es diferente del mínimo de cada estante. |
| **Stock inicial (almacén)** | Unidades que ya existen en almacén al crear el producto. Si todavía se van a recibir, déjalo en cero para evitar sumar esas unidades dos veces. |

Pulsa **Crear producto**. Usa el buscador del panel para ubicar artículos. La tabla muestra **Código**, **Nombre**, **Costo prom.**, **Precio venta**, unidades en **Almacén**, unidades en **Estante**, **Total** y **Estado**. El total reúne ambas ubicaciones. El costo promedio refleja el costo del inventario, no el importe cobrado al cliente.

Pulsa **Editar** para actualizar código, nombre, categoría, precio de venta o stock mínimo. El costo promedio se muestra como referencia y se recalcula en recepción. La acción de activar o desactivar cambia la disponibilidad del artículo sin borrar su historial. Para cambiar existencias, usa la operación de inventario correspondiente.

## 4. Recepción de Mercancía

Registra productos que llegan físicamente al almacén y actualiza su costo promedio. Usa esta pantalla para una entrada directa. Si estás completando una orden existente, revisa el procedimiento del capítulo 12 para evitar duplicar la entrada.

1. En **Código de barras**, escanea o escribe el código y pulsa **Enter**.
2. Revisa la fila con **Código** y **Nombre**. Ingresa **Cantidad recibida**, **Costo unitario (S/.)** y, si corresponde, **Fecha de vencimiento**.
3. Retira las filas que no correspondan. Contrasta unidades y costo con el documento de entrega.
4. Pulsa **Confirmar recepción** y comprueba el resultado en **Últimas recepciones**.

**Si el código es nuevo**, completa el formulario **Producto nuevo**. Indica nombre, categoría, precio de compra, precio de venta y stock mínimo. Si se ofrece crear la categoría, indica su nombre y color. Pulsa **Registrar y agregar a la recepción**. El producto queda en el catálogo y se añade a la lista de recepción. Confirma la lista para ingresar las unidades.

**Últimas recepciones** muestra fecha, código, producto, cantidad, costo unitario, vencimiento y quién registró la operación. El costo unitario es por unidad, no el total de la entrega. El costo promedio pondera el valor de la existencia previa y el valor del nuevo ingreso. Por ejemplo, diez unidades a S/ 2 más cinco a S/ 3 dejan un costo medio aproximado de S/ 2,33.

## 5. Movimientos de inventario

Sirve para registrar cambios manuales en el almacén y explicar su motivo. Una venta, reposición o recepción tiene su propio flujo.

1. Elige el **Producto**.
2. Selecciona el **Tipo**. **Entrada** suma unidades, **Salida** resta unidades y **Ajuste** corrige una diferencia mediante el **Sentido del ajuste**.
3. Indica una **Cantidad** positiva. La dirección de la operación se determina con el tipo y el sentido.
4. Escribe el **Motivo**, por ejemplo, «Dos unidades dañadas detectadas en conteo».
5. Pulsa **Registrar movimiento** y consulta el **Historial reciente**.

El historial presenta **Fecha**, **Producto**, **Tipo**, **Cantidad**, **Motivo** y **Usuario**. Ante una diferencia, contrasta el conteo físico y el historial antes de aplicar un ajuste.

## 6. Kardex

Consulta el historial de cantidades y costos de un producto. Selecciónalo por código y nombre en **Producto**.

- **Stock total** suma almacén y estantes.
- **Costo promedio** presenta el costo unitario de referencia vigente.
- **Valor total** multiplica el stock total por el costo promedio.
- En la tabla, **Fecha** y **Detalle** identifican cada operación.
- **Entrada** y **Salida** separan cantidad, costo unitario y costo total de los movimientos.
- **Saldo** muestra cantidad y valor acumulado después del movimiento.

Úsalo para investigar diferencias y entender el costo de las existencias. Una reposición mueve unidades entre ubicaciones del negocio, por lo que se consulta también en el historial del estante. El Kardex es una pantalla de consulta.

## 7. Estanterías

Representa el local mediante **góndolas** y **refrigeradoras**, cada una con uno o más estantes. Permite saber dónde se exhibe un producto y cuántas unidades quedan en esa ubicación.

### Crear y organizar

1. En **Estanterías — Mapa del local**, elige **Modo Edición** para modificar el mapa. Usa **Modo Operación** para la consulta y reposición diaria.
2. Pulsa **+ Agregar mueble**. Selecciona el **Tipo**, escribe un **Identificador** reconocible, como «Góndola 1», e indica de 1 a 20 **Estantes iniciales**.
3. Pulsa **Crear**. Selecciona el mueble en el mapa para abrir su panel.
4. Usa **+ Estante** para añadir un espacio. El panel muestra los estantes y el historial de movimientos del mueble. Ciérralo con **✕** para volver al mapa.

### Asignar y reponer

- **+ Asignar producto** vincula un producto a un estante. Escanea o escribe su código, comprueba el producto localizado, indica **Capacidad máxima** y **Stock mínimo de alerta**, y pulsa **Asignar**.
- La **capacidad** indica cuántas unidades caben. El **mínimo** define cuándo revisar reposición. Asignar el producto describe la ubicación. Para cargar unidades, registra una reposición.
- **Reponer** muestra información de disponibilidad. Ingresa **Cantidad a reponer** y pulsa **Confirmar reposición** cuando el traslado físico se haya realizado. Se descuentan unidades del almacén y se suman al estante. El total del negocio permanece igual por el traslado.
- **Quitar producto**, el botón de eliminar estante y **Eliminar mueble** cambian asignaciones o la estructura del mapa. Revisa el contenido y el aviso de confirmación antes de usarlos. Si quedan unidades, concilia su ubicación física y el registro antes de retirar la asignación.

## 8. Alertas de reposición

La **Lista de reposición para el almacén** señala ubicaciones que necesitan atención. Cada fila indica **Mueble**, **Estante**, **Producto**, **Stock en el estante**, **Mínimo** y **Sugerido a reponer**.

Usa el sugerido como referencia para preparar el traslado. Comprueba la disponibilidad en almacén y el espacio del estante. Luego abre **Estanterías**, selecciona el mueble, pulsa **Reponer** y registra la cantidad efectivamente trasladada. Consultar la lista no mueve existencias ni genera compras.

## 9. Clientes y proveedores

Ambos módulos mantienen los registros que se usan en documentos. **Clientes** identifica compradores en ventas. **Proveedores** identifica a quién se compra y a quién se debe pagar.

- **Nombre** identifica a la persona o empresa y es obligatorio.
- **Documento** registra su identificación.
- **Email**, **Teléfono** y **Dirección** sirven para contacto y referencia. Los formularios principales permiten omitir estos campos.
- **Crear cliente** o **Crear proveedor** agrega el registro a la lista.
- **Editar** abre los datos existentes. Usa **Guardar cambios** para aplicar la actualización, o **Cancelar** y **✕** para salir del formulario.
- La tabla muestra nombre, documento, email y teléfono. Abre la edición para revisar también la dirección.

Busca el registro existente antes de crear otro para evitar duplicados. En Punto de venta hay además una búsqueda rápida de clientes y un alta con tipo y número de documento.

## 10. Punto de venta

Es el flujo de caja para escanear productos, registrar el cobro y generar un comprobante de la aplicación.

1. **Cliente.** Revisa el cliente actual. Con **Cambiar cliente** puedes buscar por nombre o documento. Para crear uno desde caja, indica nombre, tipo **DNI** o **RUC** y número, y pulsa **Crear y usar**.
2. **Productos.** Escanea el código o escríbelo y pulsa **Enter**. Revisa **Producto**, **Cantidad**, **Precio** y **Subtotal** por línea. Ajusta las cantidades y usa **✕** para retirar una línea.
3. **Importes.** Revisa el **Impuesto (%)** y el total mostrado. El POS muestra 18 en el campo al abrir. El subtotal reúne las líneas y el impuesto se aplica según el valor ingresado.
4. **Cobro.** Pulsa **Generar pago**. Selecciona **Efectivo**, **Tarjeta** o **Yape/Plin** y registra el monto. Al abrir, el sistema propone una línea en efectivo por el total. Usa **+ Agregar otro método** para pagos combinados y **Quitar** si sobra una línea. El resumen indica el total pagado, el faltante o el vuelto.
5. **Comprobante.** Si el cliente pide factura, marca la casilla correspondiente y selecciona un cliente con RUC. Para boleta, usa el flujo de boleta y atiende cualquier validación de documento que muestre la pantalla.
6. **QR.** Si eliges Yape o Plin y aparece **Mostrar QR**, abre el QR y verifica el abono en el medio de pago. Pulsa **Pago hecho** solo después de esa comprobación. El botón registra tu confirmación.
7. **Confirmación.** Cuando el pago cubra el total y se cumplan las validaciones, pulsa **Confirmar venta**. Consulta el comprobante generado. **Cancelar** cierra el cobro antes de confirmarlo.

**Ejemplo.** Si el total es S/ 20 y recibes S/ 12 en efectivo más S/ 8 por otro medio, registra ambas líneas. Si ingresas S/ 25 para un cobro de S/ 20, el resumen muestra S/ 5 de vuelto. Si falta dinero, completa el pago antes de confirmar.

## 11. Facturas

El listado permite consultar documentos de venta, su cliente, fecha, total y estado. **Ver** abre el detalle. **+ Nueva factura** ofrece registro mediante formulario.

### Crear desde el formulario

1. Selecciona **Cliente** e indica **Impuesto (%)**.
2. En cada fila elige **Producto**, **Cantidad** y **Precio unitario**. Revisa el **Subtotal**.
3. Usa **+ Agregar producto** para añadir líneas y la acción de quitar para eliminar errores.
4. Revisa subtotal, impuesto y total. Pulsa **Guardar factura**.
5. El sistema registra la venta como pagada y abre el detalle. Para registrar el desglose del cobro desde caja, utiliza Punto de venta.

### Consultar, imprimir y anular

- El detalle presenta identificación del documento, cliente, productos, cantidades e importes. **Imprimir** abre el diálogo del navegador. **Volver** regresa al listado.
- **Anular**, disponible en el listado para documentos sin anular, cambia el estado y busca devolver el stock a la ubicación de origen. Lee la confirmación y verifica tanto el estado como el inventario al terminar. La devolución efectiva de dinero al cliente se gestiona por el medio utilizado.
- El comprobante imprimible está marcado como documento simulado de proyecto académico, sin validez tributaria.

## 12. Órdenes de compra

Registra lo solicitado a un proveedor y permite confirmar la recepción del pedido cuando llega.

1. En **Órdenes de compra**, pulsa **+ Nueva orden**.
2. Selecciona **Proveedor**. Agrega cada **Producto**, **Cantidad** y **Precio unitario**.
3. Revisa subtotales y total, y pulsa **Guardar orden**. Queda **Pendiente**.
4. Abre el detalle desde el listado. Verifica que la entrega corresponda a las cantidades de la orden.
5. Pulsa **Marcar como recibida** y confirma solo cuando hayas recibido la orden completa. El flujo registra entradas al almacén, cambia la orden a **Recibida** y genera la cuenta por pagar por el total de la orden.
6. Verifica el movimiento de entrada y la nueva cuenta. No vuelvas a registrar esas unidades en Recepción de Mercancía.

El listado muestra **N°**, **Proveedor**, **Fecha**, **Total** y **Estado**. El detalle sirve para contrastar los artículos solicitados. Este botón recibe la orden completa. Si llegó una parte o los costos no coinciden, concilia con el proveedor antes de confirmar. La recepción de orden registra entradas de stock. La recepción directa tiene su propio registro de costo y vencimiento.

## 13. Cuentas por pagar

Muestra las obligaciones con proveedores que se generan al recibir órdenes. Usa **Orden** y **Proveedor** para identificar la deuda, **Monto** para ver el importe original, **Saldo pendiente** para saber cuánto falta, **Vencimiento** para priorizar y **Estado** para comprobar si queda por pagar.

1. Busca la cuenta y pulsa **Registrar pago** en su fila.
2. Revisa la referencia y el saldo.
3. Introduce un **Monto** mayor que cero y que no exceda el saldo pendiente.
4. Selecciona **Efectivo**, **Transferencia**, **Tarjeta** o **Cheque**.
5. Pulsa **Confirmar** y comprueba el saldo actualizado.

Un pago de S/ 30 sobre una deuda de S/ 80 deja S/ 50 pendientes. Si luego registras los S/ 50 restantes, la deuda queda pagada. El sistema registra el pago realizado. La entrega del dinero o transferencia se realiza por el medio elegido.

## 14. Rutinas, ejemplos y solución de problemas

### Rutinas de trabajo

| Momento | Qué revisar o registrar |
|---|---|
| Inicio del turno | Ingresa con tu rol, revisa el dashboard, alertas y ventas recientes. |
| Llegada de productos | Identifica si hay una orden. Usa su recepción si corresponde, o registra la entrada directa. |
| Antes de abrir caja | Confirma que los productos estén activos, sus códigos sean correctos y el stock esté en la ubicación física indicada. |
| Durante el turno | Registra ventas confirmadas y repón según el stock de estante. Verifica abonos antes de confirmar pagos digitales. |
| Fin del turno | Contrasta ventas con cobros, revisa incidencias y cierra sesión. |

### Ejemplo de inventario completo

Crea un producto con cero unidades, recibe 20, asígnalo a un estante y repón 8. El resultado esperado es **12 en almacén, 8 en estante y 20 en total**. Al vender 3 unidades de ese estante, verifica que queden **5 en estante y 17 en total** si el descuento salió íntegramente de esa ubicación. Consulta Facturas para ver la venta, Estanterías para la ubicación y Kardex para revisar la evolución de las existencias.

### Si algo no sale como esperabas

| Situación | Qué comprobar |
|---|---|
| **Ingresar** está deshabilitado | Selecciona un rol e introduce exactamente cuatro dígitos. |
| PIN incorrecto o bloqueado | Confirma el rol. Si se bloqueó por intentos fallidos, respeta el tiempo que informa la pantalla. |
| Servicio de PIN no disponible | Comprueba la conexión y que la aplicación pueda acceder a Supabase. Si persiste, informa el mensaje al responsable del sistema. |
| Código no encontrado | Comprueba dígitos y que el lector envíe Enter. Revisa el catálogo y el estado del artículo. |
| No permite reponer | Contrasta cantidad, stock en almacén, capacidad y asignación del estante. |
| El stock no cuadra | Distingue almacén, estante y total. Revisa recepciones, ventas, traslados, anulaciones y ajustes. |
| No se confirma la venta | Revisa el carrito, el documento del cliente, el total pagado y la confirmación de QR cuando corresponda. |
| No se acepta el pago a proveedor | Revisa que el monto sea positivo, que no supere el saldo y que la cuenta siga abierta. |
| No aparece una cuenta por pagar | Revisa si la orden se marcó como recibida. Si hubo un error durante la confirmación, consulta existencias y deuda antes de intentar otra vez. |
| Error después de confirmar | Busca primero el documento o movimiento en su historial. Si quedó un registro parcial, informa la referencia antes de repetir la operación. |
| El asistente no responde | Usa las tablas y gráficos del dashboard. El asistente depende de su servicio de IA. |
| No aparece el diálogo de impresión | Abre el detalle de la factura y pulsa **Imprimir**. El destino y formato se eligen en el navegador. |

Cuando reportes un problema, indica pantalla, fecha y hora aproximadas, referencia del documento o código del producto, acción realizada y mensaje visible. Mantén los PIN fuera del reporte.
