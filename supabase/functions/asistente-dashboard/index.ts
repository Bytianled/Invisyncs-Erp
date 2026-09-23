// Asistente de preguntas del Dashboard (requisito de IA de la profesora).
//
// Responde preguntas en español sobre los datos REALES y actuales del
// negocio — no es un modelo entrenado con historial, así que funciona
// desde el primer día aunque no haya ventas todavía.
//
// Cómo funciona: recibe la pregunta, se la manda a Gemini junto con una
// lista de "herramientas" (funciones que consultan Supabase de verdad).
// Gemini decide cuál(es) necesita, esta función las ejecuta contra la
// base de datos, y Gemini arma la respuesta final con esos datos reales
// — nunca inventa cifras porque nunca las genera él mismo, solo las lee.
//
// Variables de entorno necesarias (Supabase → Project Settings → Edge
// Functions → Secrets): GEMINI_API_KEY.

import { createClient } from 'jsr:@supabase/supabase-js@2'

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')!
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${GEMINI_API_KEY}`

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// ============================================================
// Herramientas: cada una consulta Supabase de verdad. Gemini solo elige
// CUÁL llamar y con qué argumentos — el resultado siempre sale de la
// base de datos real, nunca lo inventa el modelo.
// ============================================================

function inicioDeSemana(fecha: Date) {
  const d = new Date(fecha)
  const dia = d.getDay()
  d.setDate(d.getDate() + (dia === 0 ? -6 : 1) - dia)
  d.setHours(0, 0, 0, 0)
  return d
}

function inicioDePeriodo(periodo: string) {
  const inicio = new Date()
  if (periodo === 'semana') return inicioDeSemana(inicio)
  if (periodo === 'mes') { inicio.setDate(1); inicio.setHours(0, 0, 0, 0); return inicio }
  inicio.setHours(0, 0, 0, 0) // 'dia' (default)
  return inicio
}

const HERRAMIENTAS = {
  async stock_bajo_general(sb: any) {
    const { data, error } = await sb.from('productos')
      .select('codigo, nombre, stock_actual, stock_minimo').eq('activo', true)
    if (error) throw error
    const bajos = data.filter((p: any) => p.stock_actual <= p.stock_minimo)
    return { cantidad_productos_con_stock_bajo: bajos.length, productos: bajos }
  },

  async stock_bajo_estantes(sb: any) {
    const { data, error } = await sb.from('estantes')
      .select('numero_estante, stock_logico_actual, stock_minimo_alerta, mueble:muebles(identificador), producto:productos(codigo, nombre)')
      .not('producto_id', 'is', null)
    if (error) throw error
    const bajos = data.filter((e: any) => e.stock_logico_actual <= e.stock_minimo_alerta)
    return { cantidad_estantes_con_alerta: bajos.length, estantes: bajos }
  },

  async ventas_periodo(sb: any, args: { periodo?: string }) {
    const periodo = args.periodo ?? 'mes'
    const desde = inicioDePeriodo(periodo)
    const { data, error } = await sb.from('facturas')
      .select('total').neq('estado', 'anulada').gte('fecha', desde.toISOString())
    if (error) throw error
    const total = data.reduce((s: number, f: any) => s + Number(f.total), 0)
    return { periodo, total_vendido: Math.round(total * 100) / 100, cantidad_ventas: data.length }
  },

  async producto_mas_vendido(sb: any, args: { periodo?: string }) {
    const periodo = args.periodo ?? 'mes'
    const desde = inicioDePeriodo(periodo)
    const { data, error } = await sb.from('factura_detalle')
      .select('cantidad, producto:productos(nombre), factura:facturas(estado, fecha)')
    if (error) throw error
    const porProducto: Record<string, number> = {}
    for (const d of data) {
      if (d.factura?.estado === 'anulada') continue
      if (new Date(d.factura?.fecha) < desde) continue
      const nombre = d.producto?.nombre ?? 'Desconocido'
      porProducto[nombre] = (porProducto[nombre] || 0) + d.cantidad
    }
    const ranking = Object.entries(porProducto).sort(([, a], [, b]) => b - a).slice(0, 5)
      .map(([nombre, cantidad]) => ({ nombre, unidades_vendidas: cantidad }))
    return { periodo, top_productos: ranking }
  },

  async total_por_pagar(sb: any) {
    const { data, error } = await sb.from('cuentas_por_pagar')
      .select('saldo_pendiente').neq('estado', 'pagada')
    if (error) throw error
    const total = data.reduce((s: number, c: any) => s + Number(c.saldo_pendiente), 0)
    return { total_pendiente_a_proveedores: Math.round(total * 100) / 100, cantidad_cuentas: data.length }
  },

  async resumen_catalogo(sb: any) {
    const [{ count: totalCategorias }, { count: totalProductos }] = await Promise.all([
      sb.from('categorias').select('*', { count: 'exact', head: true }),
      sb.from('productos').select('*', { count: 'exact', head: true }).eq('activo', true),
    ])
    return { total_categorias: totalCategorias, total_productos_activos: totalProductos }
  },

  async producto_menos_vendido(sb: any, args: { periodo?: string }) {
    const periodo = args.periodo ?? 'mes'
    const desde = inicioDePeriodo(periodo)
    const [{ data: detalle, error: e1 }, { data: productosActivos, error: e2 }] = await Promise.all([
      sb.from('factura_detalle').select('cantidad, producto_id, factura:facturas(estado, fecha)'),
      sb.from('productos').select('id, nombre').eq('activo', true),
    ])
    if (e1) throw e1
    if (e2) throw e2

    const vendidoPorProducto: Record<number, number> = {}
    for (const d of detalle) {
      if (d.factura?.estado === 'anulada') continue
      if (new Date(d.factura?.fecha) < desde) continue
      vendidoPorProducto[d.producto_id] = (vendidoPorProducto[d.producto_id] || 0) + d.cantidad
    }
    // Incluye productos activos con CERO ventas en el período — son
    // justo los que un dueño de minimarket más quiere identificar.
    const conteo = productosActivos.map((p: any) => ({ nombre: p.nombre, unidades_vendidas: vendidoPorProducto[p.id] || 0 }))
    conteo.sort((a: any, b: any) => a.unidades_vendidas - b.unidades_vendidas)
    return {
      periodo,
      productos_con_menos_ventas: conteo.slice(0, 5),
      cantidad_productos_sin_ninguna_venta: conteo.filter((p: any) => p.unidades_vendidas === 0).length,
    }
  },

  async ventas_por_categoria(sb: any, args: { periodo?: string }) {
    const periodo = args.periodo ?? 'mes'
    const desde = inicioDePeriodo(periodo)
    const { data, error } = await sb.from('factura_detalle')
      .select('subtotal, producto:productos(categoria:categorias(nombre)), factura:facturas(estado, fecha)')
    if (error) throw error

    const porCategoria: Record<string, number> = {}
    for (const d of data) {
      if (d.factura?.estado === 'anulada') continue
      if (new Date(d.factura?.fecha) < desde) continue
      const nombre = d.producto?.categoria?.nombre ?? 'Sin categoría'
      porCategoria[nombre] = (porCategoria[nombre] || 0) + Number(d.subtotal)
    }
    const ranking = Object.entries(porCategoria).sort(([, a], [, b]) => (b as number) - (a as number))
      .map(([categoria, total]) => ({ categoria, total_vendido: Math.round((total as number) * 100) / 100 }))
    return { periodo, ventas_por_categoria: ranking }
  },

  async valor_total_inventario(sb: any) {
    const [{ data: productos, error: e1 }, { data: estantesData, error: e2 }] = await Promise.all([
      sb.from('productos').select('id, stock_actual, precio_compra').eq('activo', true),
      sb.from('estantes').select('producto_id, stock_logico_actual').not('producto_id', 'is', null),
    ])
    if (e1) throw e1
    if (e2) throw e2

    const stockEstante = new Map(estantesData.map((e: any) => [e.producto_id, e.stock_logico_actual]))
    let valorTotal = 0
    let unidadesTotal = 0
    for (const p of productos) {
      const totalProducto = p.stock_actual + (stockEstante.get(p.id) ?? 0)
      valorTotal += totalProducto * (Number(p.precio_compra) || 0)
      unidadesTotal += totalProducto
    }
    return { valor_total_inventario: Math.round(valorTotal * 100) / 100, unidades_totales_en_stock: unidadesTotal }
  },

  async ganancia_estimada(sb: any, args: { periodo?: string }) {
    const periodo = args.periodo ?? 'mes'
    const desde = inicioDePeriodo(periodo)
    const { data, error } = await sb.from('factura_detalle')
      .select('cantidad, subtotal, producto:productos(precio_compra), factura:facturas(estado, fecha)')
    if (error) throw error

    let ventas = 0
    let costos = 0
    for (const d of data) {
      if (d.factura?.estado === 'anulada') continue
      if (new Date(d.factura?.fecha) < desde) continue
      ventas += Number(d.subtotal)
      costos += d.cantidad * (Number(d.producto?.precio_compra) || 0)
    }
    return {
      periodo,
      ventas_totales: Math.round(ventas * 100) / 100,
      costo_estimado: Math.round(costos * 100) / 100,
      ganancia_estimada: Math.round((ventas - costos) * 100) / 100,
      nota: 'La ganancia usa el costo promedio ACTUAL de cada producto (Kardex), no el costo histórico exacto de cada venta pasada.',
    }
  },

  async metodo_pago_mas_usado(sb: any, args: { periodo?: string }) {
    const periodo = args.periodo ?? 'mes'
    const desde = inicioDePeriodo(periodo)
    const { data, error } = await sb.from('pagos')
      .select('metodo_pago, monto').eq('tipo', 'cobro').gte('fecha', desde.toISOString())
    if (error) throw error

    const porMetodo: Record<string, { monto_total: number; cantidad_pagos: number }> = {}
    for (const p of data) {
      if (!porMetodo[p.metodo_pago]) porMetodo[p.metodo_pago] = { monto_total: 0, cantidad_pagos: 0 }
      porMetodo[p.metodo_pago].monto_total += Number(p.monto)
      porMetodo[p.metodo_pago].cantidad_pagos += 1
    }
    return { periodo, desglose_por_metodo_de_pago: porMetodo }
  },

  async ticket_promedio(sb: any, args: { periodo?: string }) {
    const periodo = args.periodo ?? 'mes'
    const desde = inicioDePeriodo(periodo)
    const { data, error } = await sb.from('facturas')
      .select('total').neq('estado', 'anulada').gte('fecha', desde.toISOString())
    if (error) throw error
    const total = data.reduce((s: number, f: any) => s + Number(f.total), 0)
    const promedio = data.length > 0 ? total / data.length : 0
    return { periodo, ticket_promedio: Math.round(promedio * 100) / 100, cantidad_ventas: data.length }
  },

  async facturas_anuladas(sb: any, args: { periodo?: string }) {
    const periodo = args.periodo ?? 'mes'
    const desde = inicioDePeriodo(periodo)
    const { data, error } = await sb.from('facturas')
      .select('numero_factura, total').eq('estado', 'anulada').gte('fecha', desde.toISOString())
    if (error) throw error
    const totalAnulado = data.reduce((s: number, f: any) => s + Number(f.total), 0)
    return { periodo, cantidad_facturas_anuladas: data.length, monto_total_anulado: Math.round(totalAnulado * 100) / 100 }
  },

  async productos_sin_categoria(sb: any) {
    const { data, error } = await sb.from('productos')
      .select('codigo, nombre').eq('activo', true).is('categoria_id', null)
    if (error) throw error
    return { cantidad: data.length, productos: data }
  },

  async productos_por_vencer(sb: any, args: { dias?: number }) {
    const dias = args.dias ?? 30
    const hoy = new Date()
    const limite = new Date()
    limite.setDate(limite.getDate() + dias)

    const { data, error } = await sb.from('movimientos_inventario')
      .select('producto_id, fecha_vencimiento, producto:productos(codigo, nombre)')
      .not('fecha_vencimiento', 'is', null)
      .gte('fecha_vencimiento', hoy.toISOString().slice(0, 10))
      .lte('fecha_vencimiento', limite.toISOString().slice(0, 10))
      .order('fecha_vencimiento', { ascending: true })
    if (error) throw error

    // Un producto puede tener varias recepciones con distinta fecha —
    // nos quedamos con la más próxima a vencer de cada uno.
    const porProducto = new Map<number, any>()
    for (const m of data) {
      if (!porProducto.has(m.producto_id)) porProducto.set(m.producto_id, m)
    }
    return {
      dias_de_ventana: dias,
      productos: Array.from(porProducto.values()).map((m) => ({
        codigo: m.producto?.codigo, nombre: m.producto?.nombre, fecha_vencimiento: m.fecha_vencimiento,
      })),
    }
  },
}

const DECLARACIONES_HERRAMIENTAS = [{
  functionDeclarations: [
    { name: 'stock_bajo_general', description: 'Lista los productos activos cuyo stock general (almacén) está en o por debajo de su stock mínimo.' },
    { name: 'stock_bajo_estantes', description: 'Lista los estantes cuyo stock lógico está en o por debajo de su mínimo de alerta.' },
    {
      name: 'ventas_periodo',
      description: 'Total vendido y cantidad de ventas en un período.',
      parameters: { type: 'OBJECT', properties: { periodo: { type: 'STRING', enum: ['dia', 'semana', 'mes'] } } },
    },
    {
      name: 'producto_mas_vendido',
      description: 'Top 5 productos más vendidos (por unidades) en un período.',
      parameters: { type: 'OBJECT', properties: { periodo: { type: 'STRING', enum: ['dia', 'semana', 'mes'] } } },
    },
    {
      name: 'producto_menos_vendido',
      description: 'Los 5 productos activos con menos unidades vendidas en un período, incluyendo cuántos productos no se vendieron NADA en ese período.',
      parameters: { type: 'OBJECT', properties: { periodo: { type: 'STRING', enum: ['dia', 'semana', 'mes'] } } },
    },
    {
      name: 'ventas_por_categoria',
      description: 'Cuánto se vendió (en soles) por cada categoría de producto en un período, de mayor a menor.',
      parameters: { type: 'OBJECT', properties: { periodo: { type: 'STRING', enum: ['dia', 'semana', 'mes'] } } },
    },
    { name: 'valor_total_inventario', description: 'Valor monetario total del inventario actual (almacén + estantes), usando el costo promedio ponderado de cada producto.' },
    {
      name: 'ganancia_estimada',
      description: 'Ganancia estimada (ventas menos costo) en un período, usando el costo promedio ponderado actual de cada producto.',
      parameters: { type: 'OBJECT', properties: { periodo: { type: 'STRING', enum: ['dia', 'semana', 'mes'] } } },
    },
    {
      name: 'metodo_pago_mas_usado',
      description: 'Desglose de cuánto se cobró y cuántos pagos hubo por cada método de pago (efectivo, tarjeta, Yape/Plin) en un período.',
      parameters: { type: 'OBJECT', properties: { periodo: { type: 'STRING', enum: ['dia', 'semana', 'mes'] } } },
    },
    {
      name: 'ticket_promedio',
      description: 'Monto promedio por venta (ticket promedio) en un período.',
      parameters: { type: 'OBJECT', properties: { periodo: { type: 'STRING', enum: ['dia', 'semana', 'mes'] } } },
    },
    {
      name: 'facturas_anuladas',
      description: 'Cuántas ventas se anularon y por cuánto dinero en total, en un período.',
      parameters: { type: 'OBJECT', properties: { periodo: { type: 'STRING', enum: ['dia', 'semana', 'mes'] } } },
    },
    { name: 'productos_sin_categoria', description: 'Lista los productos activos que todavía no tienen una categoría asignada.' },
    { name: 'total_por_pagar', description: 'Cuánto dinero se le debe en total a los proveedores (cuentas por pagar pendientes o parciales).' },
    { name: 'resumen_catalogo', description: 'Cuántas categorías y cuántos productos activos hay registrados en el sistema.' },
    {
      name: 'productos_por_vencer',
      description: 'Productos con una fecha de vencimiento próxima (dentro de N días, 30 por defecto).',
      parameters: { type: 'OBJECT', properties: { dias: { type: 'NUMBER' } } },
    },
  ],
}]

const INSTRUCCION_SISTEMA = `Eres el asistente del Dashboard de un ERP para un minimarket en Perú.
Respondes SIEMPRE en español, de forma breve y directa (2-4 oraciones), como para un dueño de minimarket sin conocimientos técnicos.
Usa EXCLUSIVAMENTE los datos que te devuelven las herramientas — nunca inventes cifras ni asumas datos que no consultaste.
Si una herramienta no tiene resultados (ej. no hay ventas todavía), dilo con naturalidad en vez de fingir que hay datos.
Si la pregunta no se puede responder con las herramientas disponibles, dilo claramente y sugiere qué sí puedes responder.`

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// Google devuelve 503 ("high demand") de vez en cuando en los modelos
// gratuitos — es transitorio, no un error nuestro. Reintenta unas pocas
// veces con espera creciente antes de rendirse, para que una demo en vivo
// no falle por mala suerte.
async function llamarGemini(contents: any[], intento = 1): Promise<any> {
  const respuesta = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
      tools: DECLARACIONES_HERRAMIENTAS,
      systemInstruction: { parts: [{ text: INSTRUCCION_SISTEMA }] },
    }),
  })

  if (respuesta.status === 503 && intento < 3) {
    await esperar(intento * 1500)
    return llamarGemini(contents, intento + 1)
  }

  if (!respuesta.ok) {
    throw new Error(`Gemini respondió con error ${respuesta.status}: ${await respuesta.text()}`)
  }
  return respuesta.json()
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS_HEADERS })

  try {
    const { pregunta } = await req.json()
    if (!pregunta || typeof pregunta !== 'string') {
      return new Response(JSON.stringify({ error: 'Falta la pregunta.' }), { status: 400, headers: CORS_HEADERS })
    }

    // Actúa como el usuario que llama (respeta las mismas políticas de
    // RLS que el resto de la app) — no usa la service role key.
    const sb = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    )

    const contents: any[] = [{ role: 'user', parts: [{ text: pregunta }] }]

    // Bucle de "tool use": Gemini puede pedir varias herramientas antes
    // de dar la respuesta final — se limita a 5 vueltas por seguridad.
    for (let vuelta = 0; vuelta < 5; vuelta++) {
      const resultado = await llamarGemini(contents)
      const partes = resultado.candidates?.[0]?.content?.parts ?? []
      const llamadas = partes.filter((p: any) => p.functionCall)

      if (llamadas.length > 0) {
        const respuestas = []
        for (const parte of llamadas) {
          const { name, args } = parte.functionCall
          const herramienta = (HERRAMIENTAS as any)[name]
          let salida
          try {
            salida = herramienta ? await herramienta(sb, args ?? {}) : { error: `Herramienta desconocida: ${name}` }
          } catch (e) {
            salida = { error: e instanceof Error ? e.message : String(e) }
          }
          respuestas.push({ functionResponse: { name, response: salida } })
        }

        // Se reenvía la respuesta de Gemini TAL CUAL la recibió (con su
        // "thought signature" y cualquier otro campo interno), en vez de
        // reconstruirla a mano — los modelos con razonamiento ("thinking")
        // lo exigen para no perder el hilo entre una vuelta y la siguiente.
        contents.push({ role: 'model', parts: partes })
        contents.push({ role: 'user', parts: respuestas })
        continue
      }

      const parteTexto = partes.find((p: any) => p.text)
      const respuestaTexto = parteTexto?.text ?? 'No pude generar una respuesta. Intenta reformular la pregunta.'
      return new Response(JSON.stringify({ respuesta: respuestaTexto }), {
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ respuesta: 'La pregunta necesitó demasiados pasos para responderse. Intenta ser más específico.' }), {
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }
})
