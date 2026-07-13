import { useState, useEffect, useCallback } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "react-toastify";
import api from "../api";
import { useAuth } from "../context/AuthContext";

const METODOS_PAGO = [
  { value: "efectivo", label: "Efectivo" },
  { value: "tarjeta_debito", label: "Tarjeta Débito" },
  { value: "tarjeta_credito", label: "Tarjeta Crédito" },
  { value: "transferencia", label: "Transferencia" },
];

function formatCurrency(value) {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "$0";
  return "$" + Math.round(num).toLocaleString();
}

function formatCurrencyDec(value) {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "$0";
  return "$" + Number(num).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function PedidoTable({ detalles }) {
  const pendientes = (detalles || []).filter((d) => (d.cantidad_pagada || 0) < d.cantidad);
  if (pendientes.length === 0) return null;
  return (
    <table className="w-full text-sm table-fixed">
      <colgroup>
        <col className="w-[50%]" />
        <col className="w-[10%]" />
        <col className="w-[20%]" />
        <col className="w-[20%]" />
      </colgroup>
      <thead>
        <tr>
          <th className="text-left text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">Producto</th>
          <th className="text-center text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">Can</th>
          <th className="text-right text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">Precio</th>
          <th className="text-right text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        {pendientes.map((d) => {
          const restante = d.cantidad - (d.cantidad_pagada || 0);
          return (
            <tr key={d.id}>
              <td className="px-3 py-2 border-b border-border-light dark:border-slate-700 text-slate-900 dark:text-slate-200 truncate">{d.producto}</td>
              <td className="px-3 py-2 border-b border-border-light dark:border-slate-700 text-slate-900 dark:text-slate-200 text-center">{restante}</td>
              <td className="px-3 py-2 border-b border-border-light dark:border-slate-700 text-slate-900 dark:text-slate-200 text-right font-medium">{formatCurrency(d.precio_unitario)}</td>
              <td className="px-3 py-2 border-b border-border-light dark:border-slate-700 text-slate-900 dark:text-slate-200 text-right font-medium">{formatCurrency(restante * d.precio_unitario)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function PrintStyles() {
  return (
    <style>{`
      #factura-print-area {
        display: none;
      }
      @media print {
        body {
          background: white !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          margin: 0;
          padding: 0;
        }
        body * {
          visibility: hidden;
        }
        #factura-print-area,
        #factura-print-area * {
          display: block;
          visibility: visible;
        }
        #factura-print-area {
          position: absolute;
          left: 50%;
          transform: translateX(-50%);
          top: 0;
          width: 72mm;
          padding: 6px 4mm;
          font-family: 'Courier New', Courier, monospace;
          font-size: 9.5px;
          line-height: 1.25;
          background: white !important;
          color: #000 !important;
        }
        #factura-print-area table th,
        #factura-print-area table td {
          padding: 1px 0 !important;
          font-size: 9px !important;
        }
        .no-print {
          display: none !important;
        }
        @page {
          margin: 0;
          size: 72mm auto;
        }
      }
    `}</style>
  );
}

function FacturaPrintContent({ factura, metodosPago, user }) {
  if (!factura) return null;
  const metodoLabel = metodosPago.find((m) => m.value === factura.metodo_pago)?.label || factura.metodo_pago;
  return (
    <div id="factura-print-area">
      <div style={{ textAlign: "center", marginBottom: 6 }}>
        <div style={{ fontSize: 14, fontWeight: "bold", textTransform: "uppercase" }}>
          {user?.restaurant_nombre || "RESTAURANTE"}
        </div>
        <div style={{ fontSize: 11, fontWeight: "bold", marginTop: 2 }}>FACTURA</div>
      </div>
      <div style={{ borderTop: "1px dashed #000", margin: "4px 0" }} />
      <div style={{ fontSize: 8.5, marginBottom: 4 }}>
        <div>N°: {factura.numero_factura}</div>
        {factura.nit && <div>NIT: {factura.nit}</div>}
        {factura.razon_social && <div>{factura.razon_social}</div>}
        <div>{factura.fecha_emision ? new Date(factura.fecha_emision).toLocaleString() : "-"}</div>
      </div>
      <div style={{ borderTop: "1px dashed #000", margin: "4px 0" }} />
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 9 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", borderBottom: "1px solid #000", padding: "1px 0" }}>Producto</th>
            <th style={{ textAlign: "center", borderBottom: "1px solid #000", padding: "1px 0" }}>Can</th>
            <th style={{ textAlign: "right", borderBottom: "1px solid #000", padding: "1px 0" }}>Precio</th>
            <th style={{ textAlign: "right", borderBottom: "1px solid #000", padding: "1px 0" }}>Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {factura.detalles_print?.map((d, i) => (
            <tr key={i}>
              <td style={{ padding: "1px 0" }}>{d.producto}</td>
              <td style={{ textAlign: "center", padding: "1px 0" }}>{d.cantidad}</td>
              <td style={{ textAlign: "right", padding: "1px 0" }}>{formatCurrencyDec(d.precio_unitario)}</td>
              <td style={{ textAlign: "right", padding: "1px 0" }}>{formatCurrencyDec(d.cantidad * d.precio_unitario)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ borderTop: "1px dashed #000", margin: "4px 0" }} />
      <div style={{ fontSize: 9 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>Subtotal</span><span>{formatCurrencyDec(factura.subtotal || 0)}</span></div>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>IVA 19%</span><span>{formatCurrencyDec(factura.impuestos || 0)}</span></div>
        {factura.propina > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>Propina</span><span>{formatCurrencyDec(factura.propina)}</span></div>}
        {factura.descuento > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>Descuento</span><span>-{formatCurrencyDec(factura.descuento)}</span></div>}
        <div style={{ borderTop: "1px solid #000", margin: "4px 0" }} />
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: "bold" }}>
          <span>TOTAL</span><span>{formatCurrencyDec(factura.total || 0)}</span>
        </div>
        <div style={{ marginTop: 4 }}>Pago: {metodoLabel}</div>
        {factura.cufe && <div style={{ fontSize: 7, marginTop: 3, wordBreak: "break-all" }}>CUFE: {factura.cufe}</div>}
      </div>
      <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
      <div style={{ textAlign: "center", fontSize: 8 }}>
        ¡Gracias por su visita!
      </div>
    </div>
  );
}

export default function Facturacion() {
  const { user } = useAuth();
  const esCajero = user?.nombre_rol === "Administrador" || user?.nombre_rol === "Cajero";

  const [cajaAbierta, setCajaAbierta] = useState(null);
  const [montoInicial, setMontoInicial] = useState("0");
  const [showCajaForm, setShowCajaForm] = useState(false);
  const [pedidos, setPedidos] = useState([]);
  const [selectedPedido, setSelectedPedido] = useState(null);
  const [facturaForm, setFacturaForm] = useState({ metodo_pago: "efectivo", impuestos: "0", propina: "0", descuento: "0" });
  const [facturaResult, setFacturaResult] = useState(null);
  const [showDatosFiscales, setShowDatosFiscales] = useState(false);
  const [datosFiscales, setDatosFiscales] = useState({ nit: "", razon_social: "" });
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showParcial, setShowParcial] = useState(false);
  const [parcialItems, setParcialItems] = useState({});
  const [parcialMetodo, setParcialMetodo] = useState("efectivo");
  const [loadingParcial, setLoadingParcial] = useState(false);

  const [showClienteModal, setShowClienteModal] = useState(false);
  const [clienteBusqueda, setClienteBusqueda] = useState("");
  const [clienteResultado, setClienteResultado] = useState(null);
  const [clienteNoEncontrado, setClienteNoEncontrado] = useState(false);
  const [clienteRegistro, setClienteRegistro] = useState({ nombre: "", telefono: "", perfil_usuario: null, preferencia_consumo: null, acompanante_habitual: null });
  const [regDia, setRegDia] = useState("");
  const [regMes, setRegMes] = useState("");
  const [loadingCliente, setLoadingCliente] = useState(false);
  const [clienteActivo, setClienteActivo] = useState(null);
  const [aplicandoBono, setAplicandoBono] = useState(false);

  const [reporte, setReporte] = useState(null);
  const [rangoActivo, setRangoActivo] = useState("dia");
  const [cargandoReporte, setCargandoReporte] = useState(false);

  const cargarPedidosEntregados = useCallback(async () => {
    try {
      const { data } = await api.get("/meseros-cocina/pedidos", { params: { estado: "ENTREGADO", size: 50 } });
      setPedidos(Array.isArray(data.items) ? data.items : []);
    } catch { setPedidos([]); }
  }, []);

  const cargarReporte = useCallback(async (rango) => {
    setCargandoReporte(true);
    try {
      const { data } = await api.get("/facturacion/reporte", { params: { rango } });
      setReporte(data);
    } catch { setReporte(null); }
    setCargandoReporte(false);
  }, []);

  const descargarPDFReporte = useCallback(() => {
    if (!reporte) return;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageW = 190;

    let y = 20;
    doc.setFontSize(20);
    doc.setTextColor(79, 70, 229);
    doc.text("RestoPro", pageW / 2, y, { align: "center" });
    y += 8;
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(10);
    const rf = reporte.fecha_inicio ? new Date(reporte.fecha_inicio).toLocaleDateString() : "-";
    const rt = reporte.fecha_fin ? new Date(reporte.fecha_fin).toLocaleDateString() : "-";
    doc.text(`Reporte de Ventas  |  ${rf} — ${rt}`, pageW / 2, y, { align: "center" });
    y += 10;

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.text("Resumen Ejecutivo", 10, y);
    y += 7;
    doc.setFontSize(10);
    const resumen = [
      ["Total Facturado", "$" + Math.round(reporte.total_neto).toLocaleString()],
      ["Subtotal Bruto", "$" + Math.round(reporte.total_bruto).toLocaleString()],
      ["IVA Recaudado", "$" + Math.round(reporte.total_impuestos).toLocaleString()],
      ["Propinas", "$" + Math.round(reporte.total_propinas || 0).toLocaleString()],
      ["Facturas Emitidas", String(reporte.total_facturas)],
    ];
    autoTable(doc, { startY: y, head: [["Concepto", "Valor"]], body: resumen, theme: "striped", headStyles: { fillColor: [79, 70, 229] }, styles: { fontSize: 9 }, columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 80, halign: "right" } } });
    y = doc.lastAutoTable.finalY + 10;

    if (reporte.desglose_metodos?.length) {
      doc.setFontSize(12);
      doc.text("Desglose por Método de Pago", 10, y);
      y += 7;
      const metBody = reporte.desglose_metodos.map((m) => [
        m.etiqueta,
        String(m.cantidad),
        "$" + Math.round(m.total).toLocaleString(),
      ]);
      autoTable(doc, { startY: y, head: [["Método", "Cantidad", "Total"]], body: metBody, theme: "striped", headStyles: { fillColor: [79, 70, 229] }, styles: { fontSize: 9 }, columnStyles: { 0: { cellWidth: 80 }, 1: { cellWidth: 40, halign: "center" }, 2: { cellWidth: 60, halign: "right" } } });
      y = doc.lastAutoTable.finalY + 10;
    }

    if (reporte.facturas?.length) {
      doc.setFontSize(12);
      doc.text("Listado de Facturas", 10, y);
      y += 7;
      const facBody = reporte.facturas.map((f) => [
        f.numero_factura,
        new Date(f.fecha_emision).toLocaleString(),
        "$" + Math.round(f.subtotal).toLocaleString(),
        "$" + Math.round(f.total).toLocaleString(),
      ]);
      autoTable(doc, { startY: y, head: [["N° Factura", "Fecha", "Subtotal", "Total"]], body: facBody, theme: "striped", headStyles: { fillColor: [79, 70, 229] }, styles: { fontSize: 8 }, columnStyles: { 0: { cellWidth: 30 }, 1: { cellWidth: 70 }, 2: { cellWidth: 40, halign: "right" }, 3: { cellWidth: 40, halign: "right" } } });
    }

    doc.save(`reporte_${reporte.rango}_${new Date().toISOString().slice(0, 10)}.pdf`);
  }, [reporte, user]);

  useEffect(() => { cargarPedidosEntregados(); }, [cargarPedidosEntregados]);

  useEffect(() => {
    const handler = () => cargarPedidosEntregados();
    window.addEventListener("ws-notification", handler);
    return () => window.removeEventListener("ws-notification", handler);
  }, [cargarPedidosEntregados]);

  useEffect(() => {
    if (selectedPedido) {
      const subtotal = selectedPedido.detalles.filter((d) => (d.cantidad_pagada || 0) < d.cantidad).reduce((sum, d) => sum + (d.cantidad - (d.cantidad_pagada || 0)) * d.precio_unitario, 0);
      setFacturaForm((prev) => ({ ...prev, impuestos: String((subtotal * 0.19).toFixed(2)) }));
    }
  }, [selectedPedido]);

  useEffect(() => {
    if (copied) {
      const id = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(id);
    }
  }, [copied]);

  useEffect(() => {
    const handleEsc = (e) => { if (e.key === "Escape") { setShowParcial(false); setShowClienteModal(false); } };
    if (showParcial || showClienteModal) {
      window.addEventListener("keydown", handleEsc);
      return () => window.removeEventListener("keydown", handleEsc);
    }
  }, [showParcial, showClienteModal]);

  useEffect(() => {
    if (cajaAbierta) cargarReporte(rangoActivo);
  }, [cajaAbierta, rangoActivo, cargarReporte]);

  const intentarAbrirCaja = async (monto = 0) => {
    setError("");
    try {
      const { data } = await api.post("/caja/apertura", { monto_inicial: monto });
      setCajaAbierta(data);
      return true;
    } catch (err) {
      if (err.response?.status === 400) {
        setCajaAbierta({ estado: "ABIERTA" });
        return true;
      }
      if (err.response?.status === 422) {
        setError("El servidor rechazó la apertura. Verifica el monto inicial.");
      } else {
        setError(err.response?.data?.detail || "No se pudo abrir la caja automáticamente.");
      }
      return false;
    }
  };

  useEffect(() => {
    if (esCajero && !cajaAbierta && !showCajaForm) {
      intentarAbrirCaja(0).then((ok) => { if (!ok) setShowCajaForm(true); });
    }
  }, [esCajero, cajaAbierta, showCajaForm]);

  const handleAbrirCaja = async (e) => {
    e.preventDefault();
    setLoading(true);
    await intentarAbrirCaja(parseFloat(montoInicial));
    setLoading(false);
  };

  const handleProcesarFactura = async (e) => {
    e.preventDefault();
    if (!selectedPedido) return;
    setError("");
    setLoading(true);
    try {
      const body = {
        pedido_id: selectedPedido.id,
        metodo_pago: facturaForm.metodo_pago,
        impuestos: parseFloat(facturaForm.impuestos),
        propina: parseFloat(facturaForm.propina),
        descuento: parseFloat(facturaForm.descuento),
        bono_bienvenida: clienteActivo?.bono_bienvenida || false,
        cliente_id: clienteActivo?.id || null,
      };
      if (showDatosFiscales && datosFiscales.nit.trim()) {
        body.nit = datosFiscales.nit.trim();
        body.razon_social = datosFiscales.razon_social.trim();
      }
      const { data } = await api.post("/facturas/procesar", body);
      setFacturaResult({ ...data, detalles_print: selectedPedido.detalles });
      setSelectedPedido(null);
      setShowDatosFiscales(false);
      setDatosFiscales({ nit: "", razon_social: "" });
      setClienteActivo(null);
      setAplicandoBono(false);
      cargarPedidosEntregados();
    } catch (err) {
      setError(err.response?.data?.detail || "Error al procesar factura");
    }
    setLoading(false);
  };

  const toggleParcialItem = (detalleId, cantidadDisponible) => {
    setParcialItems((prev) => {
      if (prev[detalleId]) {
        const next = { ...prev };
        delete next[detalleId];
        return next;
      }
      return { ...prev, [detalleId]: cantidadDisponible };
    });
  };

  const setParcialCantidad = (detalleId, qty) => {
    setParcialItems((prev) => ({ ...prev, [detalleId]: qty }));
  };

  const parcialSubtotal = selectedPedido && showParcial
    ? selectedPedido.detalles.reduce((sum, d) => {
        const cant = parcialItems[d.id];
        return cant ? sum + cant * d.precio_unitario : sum;
      }, 0)
    : 0;

  const openParcial = () => {
    if (!selectedPedido) return;
    setParcialItems({});
    setParcialMetodo("efectivo");
    setShowParcial(true);
  };

  const handleProcesarParcial = async () => {
    if (!selectedPedido) return;
    const items = Object.entries(parcialItems).map(([detalleId, cantidad]) => ({
      detalle_id: parseInt(detalleId),
      cantidad,
    }));
    if (items.length === 0) return;
    setError("");
    setLoadingParcial(true);
    try {
      const body = {
        pedido_id: selectedPedido.id,
        items,
        metodo_pago: parcialMetodo,
        impuestos: 0,
        propina: 0,
        descuento: 0,
      };
      const { data } = await api.post("/facturas/parcial", body);
      setFacturaResult({ ...data, detalles_print: items.map((it) => {
        const det = selectedPedido.detalles.find((d) => d.id === it.detalle_id);
        return { producto: det.producto, cantidad: it.cantidad, precio_unitario: det.precio_unitario };
      }) });
      setShowParcial(false);
      setSelectedPedido(null);
      cargarPedidosEntregados();
    } catch (err) {
      setError(err.response?.data?.detail || "Error al procesar factura parcial");
    }
    setLoadingParcial(false);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCompartir = async () => {
    if (!facturaResult) return;
    const metodoLabel = METODOS_PAGO.find((m) => m.value === facturaResult.metodo_pago)?.label || facturaResult.metodo_pago;
    let text = "=== FACTURA ===\n";
    text += `${user?.restaurant_nombre || "RESTAURANTE"}\n`;
    text += `N° Factura: ${facturaResult.numero_factura}\n`;
    if (facturaResult.nit) text += `NIT: ${facturaResult.nit}\n`;
    if (facturaResult.razon_social) text += `Razón Social: ${facturaResult.razon_social}\n`;
    text += `Fecha: ${facturaResult.fecha_emision ? new Date(facturaResult.fecha_emision).toLocaleString() : "-"}\n`;
    text += "----------------------\n";
    if (facturaResult.detalles_print) {
      for (const d of facturaResult.detalles_print) {
        text += `${d.producto} x${d.cantidad}  ${formatCurrency(d.cantidad * d.precio_unitario)}\n`;
      }
    }
    text += "----------------------\n";
    text += `Subtotal: ${formatCurrencyDec(facturaResult.subtotal || 0)}\n`;
    text += `IVA 19%: ${formatCurrencyDec(facturaResult.impuestos || 0)}\n`;
    if (facturaResult.propina > 0) text += `Propina: ${formatCurrencyDec(facturaResult.propina)}\n`;
    if (facturaResult.descuento > 0) text += `Descuento: -${formatCurrencyDec(facturaResult.descuento)}\n`;
    text += `TOTAL: ${formatCurrencyDec(facturaResult.total || 0)}\n`;
    text += `Método de pago: ${metodoLabel}\n`;
    text += "======================";
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
    }
  };

  const openClienteModal = () => {
    setClienteBusqueda("");
    setClienteResultado(null);
    setClienteNoEncontrado(false);
    setClienteRegistro({ nombre: "", telefono: "", perfil_usuario: null, preferencia_consumo: null, acompanante_habitual: null });
    setRegDia(""); setRegMes("");
    setShowClienteModal(true);
  };

  const handleBuscarCliente = async () => {
    if (!clienteBusqueda.trim()) return;
    setLoadingCliente(true);
    setClienteResultado(null);
    setClienteNoEncontrado(false);
    try {
      const { data } = await api.post("/campanas/clientes/buscar", { busqueda: clienteBusqueda.trim() });
      setClienteResultado(data);
      if (!data.bono_bienvenida_redimido) {
        setClienteActivo({ id: data.id, nombre: data.nombre, bono_bienvenida: true });
        setAplicandoBono(true);
        setShowClienteModal(false);
      } else {
        setClienteActivo(null);
        setAplicandoBono(false);
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setClienteNoEncontrado(true);
        setClienteRegistro({ nombre: "", telefono: clienteBusqueda.trim(), perfil_usuario: null, preferencia_consumo: null, acompanante_habitual: null });
        setRegDia(""); setRegMes("");
      } else {
        toast.error(err.response?.data?.detail || "Error al buscar cliente");
      }
    }
    setLoadingCliente(false);
  };

  const handleRegistrarClientePOS = async () => {
    const fecha_nacimiento = regDia && regMes ? `2000-${regMes}-${regDia}` : "";
    if (!clienteRegistro.nombre.trim() || !clienteRegistro.telefono.trim() || !fecha_nacimiento) {
      toast.error("Nombre, teléfono y cumpleaños son obligatorios");
      return;
    }
    setLoadingCliente(true);
    try {
      const payload = {
        restaurante_id: user.restaurante_id,
        nombre: clienteRegistro.nombre.trim(),
        telefono: clienteRegistro.telefono.trim(),
        fecha_nacimiento,
        perfil_usuario: clienteRegistro.perfil_usuario,
        preferencia_consumo: clienteRegistro.preferencia_consumo,
        acompanante_habitual: clienteRegistro.acompanante_habitual,
      };
      const { data } = await api.post("/campanas/clientes/registro-pos", payload);
      setClienteActivo({ id: data.id, nombre: data.nombre, bono_bienvenida: true });
      setAplicandoBono(true);
      setClienteNoEncontrado(false);
      setShowClienteModal(false);
      setClienteResultado({
        id: data.id,
        nombre: data.nombre,
        telefono: data.telefono,
        bono_bienvenida_redimido: false,
        mensaje: `¡${data.nombre} registrado! Tu bono del 15% está disponible.`,
      });
      toast.success("Cliente registrado exitosamente");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Error al registrar cliente");
    }
    setLoadingCliente(false);
  };

  const handleAplicarBono = () => {
    if (clienteActivo && !clienteActivo.bono_bienvenida) return;
    setAplicandoBono(true);
    toast.success(`Bono del 15% aplicado para ${clienteActivo.nombre}`);
    setShowClienteModal(false);
  };

  const handleLimpiarCliente = () => {
    setClienteActivo(null);
    setAplicandoBono(false);
  };

  const subtotal = selectedPedido
    ? selectedPedido.detalles.filter((d) => (d.cantidad_pagada || 0) < d.cantidad).reduce((sum, d) => sum + (d.cantidad - (d.cantidad_pagada || 0)) * d.precio_unitario, 0)
    : 0;
  const impuestos = parseFloat(facturaForm.impuestos) || 0;
  const propina = parseFloat(facturaForm.propina) || 0;
  const descuento = parseFloat(facturaForm.descuento) || 0;
  const descuentoBono = (aplicandoBono && clienteActivo?.bono_bienvenida) ? subtotal * 0.15 : 0;
  const total = subtotal + impuestos + propina - descuento - descuentoBono;

  return (
    <>
      <PrintStyles />
      <FacturaPrintContent factura={facturaResult} metodosPago={METODOS_PAGO} user={user} />
      <div className="no-print max-w-5xl mx-auto px-5 py-6 space-y-6">
        <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Facturación</h2>

        {showCajaForm && esCajero && (
          <form onSubmit={handleAbrirCaja} className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-5 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100">Abrir Caja</h3>
            <p className="text-sm text-amber-600 dark:text-amber-400">
              La caja registra el dinero que ingresa durante el turno. Ingresa el efectivo con el que inicias ($0 si no hay).
            </p>
            <div className="flex items-center gap-3">
              <input value={montoInicial} onChange={(e) => setMontoInicial(e.target.value)} type="number" step="0.01" min="0" placeholder="Monto inicial" required className="w-full px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all" />
              <button type="submit" disabled={loading} className="bg-primary hover:bg-primary-hover text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer disabled:opacity-50">{loading ? "Abriendo..." : "Abrir Caja"}</button>
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
          </form>
        )}

        {cajaAbierta && (
          <div>
            <span className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-sm font-semibold px-3 py-1 rounded-full inline-block">Caja abierta</span>
          </div>
        )}

        {error && cajaAbierta && <p className="text-sm text-danger">{error}</p>}

        {cajaAbierta && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* ── COLUMNA OPERATIVA (Izquierda) ── */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Pedidos Entregados</h3>
                {pedidos.length === 0 ? (
                  <p className="text-center py-16 text-gray-400 dark:text-slate-500">No hay pedidos entregados pendientes de facturar.</p>
                ) : (
                  <div className="space-y-4">
                    {pedidos.map((p) => {
                      const totalPedido = p.detalles.filter((d) => (d.cantidad_pagada || 0) < d.cantidad).reduce((s, d) => s + (d.cantidad - (d.cantidad_pagada || 0)) * d.precio_unitario, 0);
                      return (
                        <div
                          key={p.id}
                          onClick={() => { setSelectedPedido(p); setFacturaResult(null); setShowDatosFiscales(false); }}
                          className={"bg-white dark:bg-slate-800 rounded-xl border p-5 shadow-sm cursor-pointer hover:border-primary transition-all duration-200" + (selectedPedido?.id === p.id ? " border-primary ring-1 ring-primary" : " border-gray-200 dark:border-slate-700")}
                        >
                          <div className="flex items-center justify-between mb-3">
                            <strong className="text-gray-900 dark:text-slate-100">{p.mesa}</strong>
                            <span className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs font-semibold px-2 py-0.5 rounded-full">{p.estado}</span>
                          </div>
                          <p className="text-xs text-gray-400 dark:text-slate-500 mb-3">{new Date(p.created_at).toLocaleString()}</p>
                          <PedidoTable detalles={p.detalles} />
                          <p className="text-right font-bold text-gray-900 dark:text-slate-100 mt-2">{formatCurrency(totalPedido)}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedPedido && esCajero && !facturaResult && (
                <form onSubmit={handleProcesarFactura} className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-5 shadow-sm space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100">Facturar - {selectedPedido.mesa}</h3>
                  <PedidoTable detalles={selectedPedido.detalles} />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between py-1">
                      <span className="text-sm text-text-secondary dark:text-slate-400">Subtotal</span>
                      <span className="text-sm font-semibold text-text-primary dark:text-slate-100">{formatCurrency(subtotal)}</span>
                    </div>

                    <div className="flex items-center justify-between py-1">
                      <span className="text-sm text-text-secondary dark:text-slate-400">Impuestos (IVA 19%)</span>
                      <span className="text-sm font-semibold text-text-primary dark:text-slate-100 tabular-nums">{formatCurrency(impuestos)}</span>
                    </div>

                    <div className="flex items-center justify-between py-1">
                      <span className="text-sm text-text-secondary dark:text-slate-400">Propina</span>
                      <div className="flex items-center gap-2">
                          <input
                            value={facturaForm.propina}
                            onChange={(e) => setFacturaForm({ ...facturaForm, propina: e.target.value })}
                            type="number" step="0.01" min="0"
                            className="w-24 px-3 py-1.5 border border-border dark:border-slate-600 rounded-lg text-sm text-right bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                          />
                        {subtotal > 0 && (
                          <button
                            type="button"
                            onClick={() => setFacturaForm((f) => ({ ...f, propina: String(Math.round(subtotal * 0.1)) }))}
                            className="text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-md px-2 py-1 transition-colors cursor-pointer border-none"
                          >
                            +10%
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-1">
                      <span className="text-sm text-text-secondary dark:text-slate-400">Descuento ($)</span>
                        <input
                          value={facturaForm.descuento}
                          onChange={(e) => setFacturaForm({ ...facturaForm, descuento: e.target.value })}
                          type="number" step="0.01" min="0"
                          className="w-24 px-3 py-1.5 border border-border dark:border-slate-600 rounded-lg text-sm text-right bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                        />
                    </div>

                    {descuentoBono > 0 && (
                      <div className="flex items-center justify-between py-1 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg px-3 -mx-3">
                        <span className="text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                          Bono Bienvenida (-15%)
                        </span>
                        <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">-{formatCurrency(descuentoBono)}</span>
                      </div>
                    )}

                    {clienteActivo && (
                      <div className="flex items-center justify-between py-1 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg px-3 -mx-3">
                        <span className="text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                          {clienteActivo.nombre}
                          {aplicandoBono && <span className="text-xs font-bold bg-emerald-200 dark:bg-emerald-800 text-emerald-800 dark:text-emerald-200 px-1.5 py-0.5 rounded">-15%</span>}
                        </span>
                        <button type="button" onClick={handleLimpiarCliente} className="text-xs text-red-500 hover:text-red-600 bg-transparent border-none cursor-pointer">Quitar</button>
                      </div>
                    )}

                    {!clienteActivo && (
                      <button
                        type="button"
                        onClick={openClienteModal}
                        className="w-full flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:hover:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-medium rounded-lg px-4 py-2.5 text-sm transition-all duration-200 cursor-pointer border border-emerald-200 dark:border-emerald-700"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="12" y1="15" x2="12" y2="23"/></svg>
                        Aplicar Descuento / Cliente
                      </button>
                    )}

                    <hr className="border-t border-border-light dark:border-slate-700 my-2" />

                    <div className="flex items-center justify-between py-1 text-lg font-bold text-text-primary dark:text-slate-100">
                      <span>Total</span>
                      <span>{formatCurrency(Math.max(0, total))}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {!showDatosFiscales ? (
                      <button
                        type="button"
                        onClick={() => setShowDatosFiscales(true)}
                        className="text-sm text-indigo-600 hover:text-indigo-700 font-medium bg-transparent border-none cursor-pointer transition-colors"
                      >
                        + Agregar datos para factura (NIT / Empresa)
                      </button>
                    ) : (
                      <div className="bg-gray-50 dark:bg-slate-700/50 rounded-lg border border-gray-200 dark:border-slate-600 p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Datos Fiscales</span>
                          <button
                            type="button"
                            onClick={() => { setShowDatosFiscales(false); setDatosFiscales({ nit: "", razon_social: "" }); }}
                            className="text-xs text-red-500 hover:text-red-600 bg-transparent border-none cursor-pointer"
                          >
                            Quitar
                          </button>
                        </div>
                        <input
                          value={datosFiscales.nit}
                          onChange={(e) => setDatosFiscales((prev) => ({ ...prev, nit: e.target.value }))}
                          placeholder="NIT"
                          className="w-full px-3 py-2 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                        />
                        <input
                          value={datosFiscales.razon_social}
                          onChange={(e) => setDatosFiscales((prev) => ({ ...prev, razon_social: e.target.value }))}
                          placeholder="Razón Social"
                          className="w-full px-3 py-2 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-3">
                      <select value={facturaForm.metodo_pago} onChange={(e) => setFacturaForm({ ...facturaForm, metodo_pago: e.target.value })} className="w-full px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all cursor-pointer">
                        {METODOS_PAGO.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                      </select>
                      <button type="submit" disabled={loading || total < 0} className="bg-primary hover:bg-primary-hover text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer disabled:opacity-50">
                        {loading ? "Procesando..." : "Cobrar y Facturar"}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={openParcial}
                      className="w-full flex items-center justify-center gap-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 dark:hover:bg-amber-900/30 text-amber-700 dark:text-amber-300 font-medium rounded-lg px-4 py-2.5 text-sm transition-all duration-200 cursor-pointer border border-amber-200 dark:border-amber-700"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 3h5v5" /><path d="M8 3H3v5" /><path d="M12 22v-8.3a4 4 0 00-1.172-2.872L3 3" /><path d="m15 9 6-6" />
                      </svg>
                      Pagar por Partes
                    </button>
                  </div>
                </form>
              )}

              {facturaResult && (
                <div className="bg-white dark:bg-slate-800 border-2 border-green-500 rounded-xl p-6 space-y-2 shadow-sm">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100">Factura Generada</h3>
                  {facturaResult.nit && (
                    <>
                      <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">NIT</span><strong className="text-gray-900 dark:text-slate-100">{facturaResult.nit}</strong></div>
                      <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">Razón Social</span><strong className="text-gray-900 dark:text-slate-100">{facturaResult.razon_social || "-"}</strong></div>
                    </>
                  )}
                  <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">N° Factura</span><strong className="text-gray-900 dark:text-slate-100">{facturaResult.numero_factura}</strong></div>
                  <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">Subtotal</span><span className="text-gray-900 dark:text-slate-100">{formatCurrency(facturaResult.subtotal || 0)}</span></div>
                  <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">Impuestos</span><span className="text-gray-900 dark:text-slate-100">{formatCurrency(facturaResult.impuestos || 0)}</span></div>
                  <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">Propina</span><span className="text-gray-900 dark:text-slate-100">{formatCurrency(facturaResult.propina || 0)}</span></div>
                  <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">Descuento</span><span className="text-gray-900 dark:text-slate-100">-{formatCurrency(facturaResult.descuento || 0)}</span></div>
                  <hr className="border-t border-gray-200 dark:border-slate-700 my-2" />
                  <div className="flex items-center justify-between py-1 text-xl font-bold text-gray-900 dark:text-slate-100">
                    <span>Total</span><span>{formatCurrency(facturaResult.total || 0)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">Método de pago</span><span className="text-gray-900 dark:text-slate-100">{METODOS_PAGO.find(m => m.value === facturaResult.metodo_pago)?.label || facturaResult.metodo_pago}</span></div>
                  <div className="flex items-center justify-between py-1 text-sm"><span className="text-gray-500 dark:text-slate-400">Fecha</span><span className="text-gray-900 dark:text-slate-100">{facturaResult.fecha_emision ? new Date(facturaResult.fecha_emision).toLocaleString() : "-"}</span></div>

                  <div className="flex items-center gap-2 pt-2">
                    <button onClick={() => { setFacturaResult(null); setShowDatosFiscales(false); setDatosFiscales({ nit: "", razon_social: "" }); }} className="flex-1 bg-primary hover:bg-primary-hover text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer flex items-center justify-center gap-2">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14" /></svg>
                      Nueva Factura
                    </button>
                    <button onClick={handlePrint} className="flex-1 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 text-gray-700 dark:text-slate-200 font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer flex items-center justify-center gap-2 border border-gray-300 dark:border-slate-600">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></svg>
                      Imprimir
                    </button>
                    <button onClick={handleCompartir} className="flex-1 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 text-gray-700 dark:text-slate-200 font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer flex items-center justify-center gap-2 border border-gray-300 dark:border-slate-600 relative">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></svg>
                      {copied ? "¡Copiado!" : "Compartir"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ── COLUMNA DE DESCARGA (Derecha) ── */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Reportes de Ventas</h3>
                  <div className="flex gap-2 shrink-0">
                    {["dia", "semana", "mes"].map((r) => (
                      <button
                        key={r}
                        onClick={() => setRangoActivo(r)}
                         className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all duration-200 cursor-pointer ${
                          rangoActivo === r
                            ? "bg-primary text-white border-primary"
                            : "bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-600 hover:border-primary hover:text-primary"
                        }`}
                      >
                        {r === "dia" ? "Hoy" : r === "semana" ? "Semana" : "Mes"}
                      </button>
                    ))}
                  </div>
                </div>

                {cargandoReporte ? (
                  <p className="text-center py-8 text-slate-400 dark:text-slate-500">Cargando reporte...</p>
                ) : (
                  <button
                    onClick={descargarPDFReporte}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg px-4 py-3 text-sm transition-all duration-300 cursor-pointer flex items-center justify-center gap-2 border-none shadow-sm"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><path d="M12 18v-6" /><path d="M9 15l3 3 3-3" /></svg>
                    Descargar Reporte PDF
                  </button>
                )}
              </div>
            </div>

          </div>
        )}
      </div>

      {/* Modal Pagar por Partes */}
      {showParcial && selectedPedido && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-5" onClick={() => setShowParcial(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 pt-6 pb-0 shrink-0">
              <div>
                <h3 className="m-0 text-lg font-semibold text-gray-900 dark:text-slate-100">Pagar por Partes</h3>
                <p className="m-0 text-xs text-gray-500 dark:text-slate-400 mt-1">{selectedPedido.mesa} — Selecciona los ítems a cobrar</p>
              </div>
              <button onClick={() => setShowParcial(false)} className="w-8 h-8 flex items-center justify-center border-none rounded-lg bg-gray-100 dark:bg-slate-700 cursor-pointer text-text-secondary dark:text-slate-400">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="px-6 py-4 overflow-y-auto flex-1 space-y-2">
              {selectedPedido.detalles.map((d) => {
                const pendiente = d.cantidad - (d.cantidad_pagada || 0);
                if (pendiente <= 0) return null;
                const seleccionado = parcialItems[d.id] || 0;
                const activo = seleccionado > 0;
                return (
                  <div
                    key={d.id}
                    onClick={() => !activo && toggleParcialItem(d.id, pendiente)}
                    className={`flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 ${
                      activo
                        ? "border-amber-400 dark:border-amber-500 bg-amber-50 dark:bg-amber-900/20"
                        : "border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-gray-300 dark:hover:border-slate-600 cursor-pointer"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
                      activo ? "border-amber-500 bg-amber-500" : "border-gray-300 dark:border-slate-600"
                    }`}>
                      {activo && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-slate-100 truncate m-0">{d.producto}</p>
                      <p className="text-xs text-gray-500 dark:text-slate-400 m-0">{pendiente} × ${Math.round(d.precio_unitario).toLocaleString()}</p>
                    </div>
                    {activo ? (
                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => seleccionado <= 1 ? toggleParcialItem(d.id, pendiente) : setParcialCantidad(d.id, seleccionado - 1)}
                          className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 flex items-center justify-center text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-600 cursor-pointer text-sm font-bold transition-colors"
                        >-</button>
                        <span className="w-7 text-center text-sm font-bold text-gray-900 dark:text-slate-100">{seleccionado}</span>
                        <button
                          onClick={() => seleccionado < pendiente && setParcialCantidad(d.id, seleccionado + 1)}
                          disabled={seleccionado >= pendiente}
                          className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 flex items-center justify-center text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-600 cursor-pointer text-sm font-bold transition-colors disabled:opacity-40"
                        >+</button>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-slate-500 shrink-0">{pendiente} disp.</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-4 bg-gray-50 dark:bg-slate-700/50 border-t border-border-light dark:border-slate-700 shrink-0 space-y-3">
              <div className="flex items-center gap-3">
                <select value={parcialMetodo} onChange={(e) => setParcialMetodo(e.target.value)} className="flex-1 px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all cursor-pointer">
                  {METODOS_PAGO.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500 dark:text-slate-400">Ítems seleccionados</span>
                <span className="text-sm font-medium text-gray-700 dark:text-slate-300">{Object.keys(parcialItems).length}</span>
              </div>
              <div className="flex items-center justify-between text-lg font-bold">
                <span className="text-gray-900 dark:text-slate-100">Total a cobrar</span>
                <span className="text-gray-900 dark:text-slate-100">{formatCurrency(parcialSubtotal)}</span>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowParcial(false)} disabled={loadingParcial} className="flex-1 bg-white dark:bg-slate-800 border border-border dark:border-slate-600 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary rounded-lg px-4 py-2.5 text-sm transition-all duration-300 cursor-pointer">Cancelar</button>
                <button onClick={handleProcesarParcial} disabled={loadingParcial || Object.keys(parcialItems).length === 0 || parcialSubtotal <= 0} className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-medium rounded-lg px-4 py-2.5 text-sm transition-all duration-300 cursor-pointer disabled:opacity-50">
                  {loadingParcial ? "Procesando..." : "Cobrar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Aplicar Descuento / Cliente */}
      {showClienteModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-5" onClick={() => setShowClienteModal(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 pt-6 pb-0 shrink-0">
              <div>
                <h3 className="m-0 text-lg font-semibold text-gray-900 dark:text-slate-100">Aplicar Descuento / Cliente</h3>
                <p className="m-0 text-xs text-gray-500 dark:text-slate-400 mt-1">Busque por teléfono o código de bono (4 dígitos del celular)</p>
              </div>
              <button onClick={() => setShowClienteModal(false)} className="w-8 h-8 flex items-center justify-center border-none rounded-lg bg-gray-100 dark:bg-slate-700 cursor-pointer text-text-secondary dark:text-slate-400">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
              {!clienteNoEncontrado && !clienteResultado && (
                <>
                  <div className="relative">
                    <input
                      type="text"
                      value={clienteBusqueda}
                      onChange={(e) => setClienteBusqueda(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleBuscarCliente()}
                      placeholder="Teléfono o Código de Bono (4 dígitos)"
                      className="w-full px-4 py-3 border border-gray-200 dark:border-slate-600 rounded-xl text-sm bg-gray-50 dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all pr-10"
                      autoFocus
                    />
                    <button
                      onClick={handleBuscarCliente}
                      disabled={loadingCliente || !clienteBusqueda.trim()}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white border-none cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {loadingCliente ? (
                        <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 dark:text-slate-500 text-center m-0">Ingrese el teléfono o el código de 4 dígitos que recibe el cliente en su celular</p>
                </>
              )}

              {clienteResultado && !clienteNoEncontrado && (
                <div className="space-y-3">
                  <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-xl p-4">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold text-sm">
                        {clienteResultado.nombre.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200 m-0">{clienteResultado.nombre}</p>
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 m-0">{clienteResultado.telefono}</p>
                      </div>
                    </div>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 m-0">{clienteResultado.mensaje}</p>
                  </div>
                  <button
                    onClick={handleAplicarBono}
                    disabled={clienteResultado.bono_bienvenida_redimido}
                    className={`w-full font-medium rounded-lg px-4 py-3 text-sm transition-all duration-200 cursor-pointer border-none ${
                      clienteResultado.bono_bienvenida_redimido
                        ? "bg-gray-100 dark:bg-slate-700 text-gray-400 dark:text-slate-500 cursor-not-allowed"
                        : "bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm"
                    }`}
                  >
                    {clienteResultado.bono_bienvenida_redimido ? "Bono ya redimido" : "Aplicar 15% Descuento de Bienvenida"}
                  </button>
                </div>
              )}

              {clienteNoEncontrado && (
                <div className="space-y-3">
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl p-4">
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-200 m-0">Cliente no encontrado</p>
                    <p className="text-xs text-amber-600 dark:text-amber-400 m-0 mt-1">Regístrelo rápido para aplicar el descuento</p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">Nombre *</label>
                      <input
                        type="text"
                        value={clienteRegistro.nombre}
                        onChange={(e) => setClienteRegistro({ ...clienteRegistro, nombre: e.target.value })}
                        placeholder="Nombre completo"
                        className="w-full px-3 py-2.5 border border-gray-200 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">Teléfono *</label>
                      <input
                        type="text"
                        value={clienteRegistro.telefono}
                        onChange={(e) => setClienteRegistro({ ...clienteRegistro, telefono: e.target.value })}
                        placeholder="Número de celular"
                        className="w-full px-3 py-2.5 border border-gray-200 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">Cumpleaños *</label>
                      <div className="flex gap-2">
                        <select value={regDia} onChange={(e) => setRegDia(e.target.value)} className="flex-1 px-3 py-2.5 border border-gray-200 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all">
                          <option value="">Día</option>
                          {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={String(i + 1).padStart(2, "0")}>{i + 1}</option>)}
                        </select>
                        <select value={regMes} onChange={(e) => setRegMes(e.target.value)} className="flex-1 px-3 py-2.5 border border-gray-200 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all">
                          <option value="">Mes</option>
                          {["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"].map((m, i) => (
                            <option key={i + 1} value={String(i + 1).padStart(2, "0")}>{m}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1.5">¿Qué eres?</label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { v: "ESTUDIANTE", l: "Estudiante", i: "M12 14l9-5-9-5-9 5 9 5z" },
                          { v: "OFICINISTA", l: "Oficinista", i: "M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" },
                          { v: "INDEPENDIENTE", l: "Independiente", i: "M13 10V3L4 14h7v7l9-11h-7z" },
                          { v: "CORPORATIVO", l: "Corporativo", i: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16" },
                          { v: "OTRO", l: "Otro", i: "M16 7a4 4 0 11-8 0 4 4 0 018 0z" },
                        ].map((o) => (
                          <button
                            key={o.v}
                            type="button"
                            onClick={() => setClienteRegistro({ ...clienteRegistro, perfil_usuario: clienteRegistro.perfil_usuario === o.v ? null : o.v })}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                              clienteRegistro.perfil_usuario === o.v
                                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                                : "border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-600 dark:text-slate-400 hover:border-emerald-300"
                            }`}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={o.i} /></svg>
                            {o.l}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1.5">¿Qué te gusta?</label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { v: "COMIDA", l: "Comida", e: "🍽️" },
                          { v: "CAFE_POSTRES", l: "Café/Postres", e: "☕" },
                          { v: "LICORES_COCTELERIA", l: "Licores", e: "🍸" },
                          { v: "RUMBAS_EVENTOS", l: "Rumbas", e: "🎉" },
                        ].map((o) => (
                          <button
                            key={o.v}
                            type="button"
                            onClick={() => setClienteRegistro({ ...clienteRegistro, preferencia_consumo: clienteRegistro.preferencia_consumo === o.v ? null : o.v })}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                              clienteRegistro.preferencia_consumo === o.v
                                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                                : "border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-600 dark:text-slate-400 hover:border-emerald-300"
                            }`}
                          >
                            <span className="text-xs">{o.e}</span>
                            {o.l}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1.5">¿Con quién vienes?</label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { v: "AMIGOS", l: "Amigos", e: "👥" },
                          { v: "PAREJA", l: "Pareja", e: "💑" },
                          { v: "FAMILIA", l: "Familia", e: "👨‍👩‍👧‍👦" },
                          { v: "SOLO", l: "Solo", e: "🧑" },
                        ].map((o) => (
                          <button
                            key={o.v}
                            type="button"
                            onClick={() => setClienteRegistro({ ...clienteRegistro, acompanante_habitual: clienteRegistro.acompanante_habitual === o.v ? null : o.v })}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                              clienteRegistro.acompanante_habitual === o.v
                                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                                : "border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-600 dark:text-slate-400 hover:border-emerald-300"
                            }`}
                          >
                            <span className="text-xs">{o.e}</span>
                            {o.l}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={handleRegistrarClientePOS}
                    disabled={loadingCliente || !clienteRegistro.nombre.trim() || !clienteRegistro.telefono.trim()}
                    className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-medium rounded-lg px-4 py-3 text-sm transition-all duration-200 cursor-pointer border-none disabled:opacity-50"
                  >
                    {loadingCliente ? "Registrando..." : "Registrar y Aplicar 15%"}
                  </button>
                  <button
                    onClick={() => { setClienteNoEncontrado(false); setClienteResultado(null); setClienteBusqueda(""); }}
                    className="w-full bg-transparent hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-600 dark:text-slate-400 font-medium rounded-lg px-4 py-2 text-sm transition-all duration-200 cursor-pointer border border-gray-200 dark:border-slate-600"
                  >
                    Volver a buscar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
