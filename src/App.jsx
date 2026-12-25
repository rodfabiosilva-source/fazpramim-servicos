import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  AlertCircle,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  FileCheck2,
  FilePlus2,
  History,
  LayoutDashboard,
  Menu,
  Plus,
  Printer,
  Save,
  Search,
  Settings,
  Share2,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { db } from './firebase';

const EMPRESA_PADRAO = {
  razaoSocial: 'FAZ PRA MIM SERVIÇOS',
  cnpj: '65.749.272/0001-34',
  endereco: 'Rua Paulo Marin, 1280, Bairro Piscina',
  cidade: 'Andradina – SP',
  cep: '16.901-413',
  telefone: '(18) 2685-0710',
  email: '',
  logoUrl: '',
  pagamento: {
    forma: 'PIX / Transferência',
    chavePix: '',
    favorecido: 'FAZ PRA MIM SERVIÇOS',
    documentoFavorecido: '65.749.272/0001-34',
    banco: '',
    agencia: '',
    conta: '',
    condicoes: 'À vista ou conforme combinado',
    prazo: '7 dias',
    observacoes: '',
  },
};

const STATUS_LISTA = [
  'Em elaboração',
  'Emitido',
  'Aguardando pagamento',
  'Pago',
  'Cancelado',
];

const SUGESTOES_SERVICOS = [
  'Instalação de TV e suporte articulado',
  'Cabeamento de rede estruturado (Cat5e/Cat6)',
  'Instalação / troca de tomada e disjuntor',
  'Vedação e impermeabilização de telhado',
  'Ajuste de mola / fechadura de porta',
  'Manutenção preventiva predial',
  'Instalação de cabo HDMI / canaleta',
  'Reparo de caixa de passagem / alvenaria',
];

const formatBRL = (value) =>
  Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

const formatDateBR = (isoDate) => {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return isoDate;
};

const comprimirImagem = (file, maxSide = 1280, quality = 0.8) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

function LogoSvg({ className = 'h-11 w-auto' }) {
  return (
    <svg viewBox="0 0 210 68" className={`${className} shrink-0`} aria-label="FazPraMim">
      <path
        d="M14 48c7-4 16-4 25 0l26 6c5 1 7 5 5 8-3 4-9 4-15 2l-31-5-14 4-7-11z"
        fill="#2E8B3B"
      />
      <path
        d="M36 37V20l18-13 18 13v17"
        fill="none"
        stroke="#F07A1A"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="54" y1="15" x2="54" y2="34" stroke="#F07A1A" strokeWidth="3" />
      <path d="M47 34h14" stroke="#F07A1A" strokeWidth="3" strokeLinecap="round" />
      <text
        x="82"
        y="41"
        fontSize="23"
        fontWeight="800"
        fill="#2563EB"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        FazPraMim
      </text>
    </svg>
  );
}

function SignaturePad({ label, value, onChange }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = value;
    }
  }, [value]);

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const start = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const { x, y } = getCoords(e);
    drawingRef.current = true;
    ctx.strokeStyle = '#0F2744';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const move = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const end = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    onChange(canvas.toDataURL('image/png'));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    onChange('');
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-[#0F2744]">{label}</span>
        <button
          type="button"
          onClick={clear}
          className="text-xs font-semibold text-red-600 hover:underline"
        >
          Limpar
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={460}
        height={130}
        onMouseDown={start}
        onMouseMove={move}
        onMouseUp={end}
        onMouseLeave={end}
        onTouchStart={start}
        onTouchMove={move}
        onTouchEnd={end}
        className="h-28 w-full touch-none rounded-lg border border-dashed border-slate-300 bg-white"
      />
    </div>
  );
}

const criarPedidoVazio = (empresaConfig) => ({
  id: '',
  numero: '',
  status: 'Em elaboração',
  dataEmissao: new Date().toISOString().slice(0, 10),
  localDataTexto: `Andradina – SP, ${new Date().toLocaleDateString('pt-BR')}`,
  clienteId: '',
  cliente: {
    razaoSocial: '',
    nomeFantasia: '',
    documento: '',
    endereco: '',
    bairro: '',
    cidade: '',
    estado: '',
    cep: '',
    responsavel: '',
    telefone: '',
    email: '',
  },
  localPrestacao: {
    razaoSocial: '',
    nomeFantasia: '',
    documento: '',
    endereco: '',
    bairro: '',
    cidade: '',
    estado: '',
    cep: '',
    responsavel: '',
    telefone: '',
  },
  servicos: [{ descricao: '', quantidade: 1, unidade: 'un', valorUnitario: 0 }],
  materiais: [],
  fotos: [{ antes: '', depois: '', legenda: '' }],
  desconto: 0,
  acrescimo: 0,
  pagamento: {
    ...(empresaConfig?.pagamento || EMPRESA_PADRAO.pagamento),
    vencimento: '',
  },
  assinaturaPrestador: '',
  assinaturaContratante: '',
});

const clienteVazio = {
  id: null,
  razaoSocial: '',
  nomeFantasia: '',
  documento: '',
  endereco: '',
  bairro: '',
  cidade: 'Andradina',
  estado: 'SP',
  cep: '',
  responsavel: '',
  telefone: '',
  email: '',
  favorito: false,
};

const statusBadgeClass = (status) => {
  switch (status) {
    case 'Pago':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Emitido':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Aguardando pagamento':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Cancelado':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [empresa, setEmpresa] = useState(EMPRESA_PADRAO);
  const [clients, setClients] = useState([]);
  const [orders, setOrders] = useState([]);
  const [toast, setToast] = useState(null);

  const [clientForm, setClientForm] = useState(clienteVazio);
  const [clientSearch, setClientSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('todos');

  const [editingOrder, setEditingOrder] = useState(() => criarPedidoVazio(EMPRESA_PADRAO));
  const [previewOrder, setPreviewOrder] = useState(null);
  const [historySearch, setHistorySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [savingOrder, setSavingOrder] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(window.__fazToastTimer);
    window.__fazToastTimer = window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const unsubEmpresa = onSnapshot(doc(db, 'config', 'empresa'), (snap) => {
      if (snap.exists()) {
        setEmpresa((prev) => ({
          ...EMPRESA_PADRAO,
          ...prev,
          ...snap.data(),
          pagamento: {
            ...EMPRESA_PADRAO.pagamento,
            ...(snap.data()?.pagamento || {}),
          },
        }));
      }
    });

    const unsubClients = onSnapshot(collection(db, 'clientes'), (snap) => {
      setClients(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubOrders = onSnapshot(collection(db, 'pedidos'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.numero || '').localeCompare(a.numero || ''));
      setOrders(list);
    });

    return () => {
      unsubEmpresa();
      unsubClients();
      unsubOrders();
    };
  }, []);

  const favoriteClients = useMemo(
    () =>
      clients
        .filter((c) => Boolean(c.favorito))
        .sort((a, b) => (a.razaoSocial || '').localeCompare(b.razaoSocial || '')),
    [clients]
  );

  const sortedClients = useMemo(
    () =>
      [...clients].sort((a, b) => {
        if (Boolean(a.favorito) !== Boolean(b.favorito)) return a.favorito ? -1 : 1;
        return (a.razaoSocial || '').localeCompare(b.razaoSocial || '');
      }),
    [clients]
  );

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return sortedClients.filter((c) => {
      if (clientFilter === 'favoritos' && !c.favorito) return false;
      if (!q) return true;
      return (
        (c.razaoSocial || '').toLowerCase().includes(q) ||
        (c.nomeFantasia || '').toLowerCase().includes(q) ||
        (c.documento || '').toLowerCase().includes(q) ||
        (c.telefone || '').toLowerCase().includes(q) ||
        (c.cidade || '').toLowerCase().includes(q)
      );
    });
  }, [sortedClients, clientFilter, clientSearch]);

  const totais = useMemo(() => {
    const servicos = (editingOrder.servicos || []).reduce(
      (sum, s) => sum + Number(s.quantidade || 0) * Number(s.valorUnitario || 0),
      0
    );
    const materiais = (editingOrder.materiais || []).reduce(
      (sum, m) => sum + Number(m.quantidade || 0) * Number(m.valorUnitario || 0),
      0
    );
    const totalGeral =
      servicos +
      materiais +
      Number(editingOrder.acrescimo || 0) -
      Number(editingOrder.desconto || 0);
    return { servicos, materiais, totalGeral };
  }, [editingOrder]);

  const dashboardStats = useMemo(() => {
    const total = orders.length;
    const emitidos = orders.filter((o) => o.status === 'Emitido').length;
    const aguardando = orders.filter((o) => o.status === 'Aguardando pagamento').length;
    const pagos = orders.filter((o) => o.status === 'Pago').length;
    const cancelados = orders.filter((o) => o.status === 'Cancelado').length;
    const faturamento = orders
      .filter((o) => o.status !== 'Cancelado')
      .reduce((sum, o) => sum + Number(o.valorTotalGeral || 0), 0);
    return { total, emitidos, aguardando, pagos, cancelados, faturamento };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return orders.filter((o) => {
      const okStatus = statusFilter === 'Todos' || o.status === statusFilter;
      if (!okStatus) return false;
      if (!q) return true;
      return (
        (o.numero || '').toLowerCase().includes(q) ||
        (o.cliente?.razaoSocial || '').toLowerCase().includes(q) ||
        (o.cliente?.documento || '').toLowerCase().includes(q) ||
        (o.dataEmissao || '').includes(q)
      );
    });
  }, [orders, statusFilter, historySearch]);

  const handleSaveClient = async (e) => {
    e.preventDefault();
    if (!clientForm.razaoSocial.trim()) {
      showToast('Informe a Razão Social ou Nome do cliente.', 'error');
      return;
    }
    try {
      const id = clientForm.id || `cli_${Date.now()}`;
      const payload = {
        ...clientForm,
        id,
        favorito: Boolean(clientForm.favorito),
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'clientes', id), payload, { merge: true });
      setClientForm(clienteVazio);
      showToast('Cliente salvo com sucesso!');
    } catch (err) {
      console.error(err);
      showToast('Erro ao salvar cliente.', 'error');
    }
  };

  const handleToggleFavorite = async (client) => {
    try {
      const next = !Boolean(client.favorito);
      await updateDoc(doc(db, 'clientes', client.id), { favorito: next });
      if (clientForm.id === client.id) {
        setClientForm((prev) => ({ ...prev, favorito: next }));
      }
      showToast(next ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.');
    } catch (err) {
      console.error(err);
      showToast('Erro ao atualizar favorito.', 'error');
    }
  };

  const handleDeleteClient = async (id) => {
    try {
      await deleteDoc(doc(db, 'clientes', id));
      showToast('Cliente removido.');
    } catch (err) {
      console.error(err);
      showToast('Erro ao remover cliente.', 'error');
    }
  };

  const handleSelectClientForOrder = (clientId) => {
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;
    setEditingOrder((prev) => ({
      ...prev,
      clienteId: client.id,
      cliente: { ...client },
      localPrestacao: prev.localPrestacao?.endereco
        ? prev.localPrestacao
        : {
            razaoSocial: client.razaoSocial || '',
            nomeFantasia: client.nomeFantasia || '',
            documento: client.documento || '',
            endereco: client.endereco || '',
            bairro: client.bairro || '',
            cidade: client.cidade || '',
            estado: client.estado || '',
            cep: client.cep || '',
            responsavel: client.responsavel || '',
            telefone: client.telefone || '',
          },
    }));
  };

  const handleStartOrderForClient = (client) => {
    const base = criarPedidoVazio(empresa);
    base.clienteId = client.id;
    base.cliente = { ...client };
    base.localPrestacao = {
      razaoSocial: client.razaoSocial || '',
      nomeFantasia: client.nomeFantasia || '',
      documento: client.documento || '',
      endereco: client.endereco || '',
      bairro: client.bairro || '',
      cidade: client.cidade || '',
      estado: client.estado || '',
      cep: client.cep || '',
      responsavel: client.responsavel || '',
      telefone: client.telefone || '',
    };
    setEditingOrder(base);
    setActiveTab('new-order');
  };

  const gerarNumeroSequencial = async (ano) => {
    const ref = doc(db, 'contadores', `os_${ano}`);
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const next = (snap.exists() ? Number(snap.data().ultimo || 0) : 0) + 1;
      tx.set(ref, { ano, ultimo: next }, { merge: true });
      return `OS-${ano}-${String(next).padStart(4, '0')}`;
    });
  };

  const handleSaveOrder = async (forcedStatus = null) => {
    setSavingOrder(true);
    try {
      const statusFinal = forcedStatus || editingOrder.status || 'Em elaboração';
      let numero = editingOrder.numero;
      let id = editingOrder.id;

      if (!numero) {
        const year = new Date(editingOrder.dataEmissao || Date.now()).getFullYear();
        numero = await gerarNumeroSequencial(year);
        id = numero;
      }

      const payload = {
        ...editingOrder,
        id,
        numero,
        status: statusFinal,
        totalServicos: totais.servicos,
        totalMateriais: totais.materiais,
        valorTotalGeral: totais.totalGeral,
        atualizadoEm: serverTimestamp(),
      };

      await setDoc(doc(db, 'pedidos', id), payload, { merge: true });
      setEditingOrder(payload);
      setPreviewOrder(payload);
      showToast(`Pedido ${numero} salvo com sucesso!`);
    } catch (err) {
      console.error(err);
      showToast('Erro ao salvar pedido no Firestore.', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleCancelOrderPreservingNumber = async (order) => {
    try {
      await updateDoc(doc(db, 'pedidos', order.id), {
        status: 'Cancelado',
        canceladoEm: serverTimestamp(),
      });
      showToast(`Número ${order.numero} preservado e marcado como Cancelado.`);
    } catch (err) {
      console.error(err);
      showToast('Erro ao cancelar pedido.', 'error');
    }
  };

  const handleDuplicateOrder = (order) => {
    const copy = {
      ...order,
      id: '',
      numero: '',
      status: 'Em elaboração',
      dataEmissao: new Date().toISOString().slice(0, 10),
    };
    setEditingOrder(copy);
    setActiveTab('new-order');
    showToast('Pedido duplicado como novo rascunho.');
  };

  const handleShareWhatsApp = (order) => {
    const o = order || editingOrder;
    const digits = (o.cliente?.telefone || '').replace(/\D/g, '');
    const phone = digits ? (digits.startsWith('55') ? digits : `55${digits}`) : '';
    const msg = encodeURIComponent(
      `*${empresa.razaoSocial}*\nCNPJ: ${empresa.cnpj}\nOS: *${
        o.numero || 'Rascunho'
      }*\nCliente: ${o.cliente?.razaoSocial || '-'}\nStatus: ${o.status}\nTotal: *${formatBRL(
        o.valorTotalGeral ?? totais.totalGeral
      )}*`
    );
    const url = phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleExportPdfA4 = async (order) => {
    const target = order || editingOrder;
    setPreviewOrder(target);
    setGeneratingPdf(true);
    await new Promise((r) => setTimeout(r, 150));
    try {
      const el = document.getElementById('pdf-a4-sheet');
      if (!el) return;
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' });
      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgH = (canvas.height * pageW) / canvas.width;

      let remaining = imgH;
      let y = 0;
      pdf.addImage(imgData, 'JPEG', 0, y, pageW, imgH);
      remaining -= pageH;
      while (remaining > 0) {
        y = remaining - imgH;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, y, pageW, imgH);
        remaining -= pageH;
      }

      const clientSlug = (target.cliente?.razaoSocial || 'Cliente').replace(/\s+/g, '_');
      pdf.save(`${target.numero || 'OS'}_${clientSlug}.pdf`);
      showToast('PDF A4 gerado com sucesso!');
    } catch (err) {
      console.error(err);
      showToast('Erro ao gerar PDF.', 'error');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'config', 'empresa'), empresa, { merge: true });
      showToast('Configurações da empresa salvas!');
    } catch (err) {
      console.error(err);
      showToast('Erro ao salvar configurações.', 'error');
    }
  };

  const docData = previewOrder || editingOrder;

  const navItems = [
    { id: 'dashboard', label: 'Painel / Dashboard', icon: LayoutDashboard },
    { id: 'new-order', label: 'Novo Pedido / OS', icon: FilePlus2 },
    { id: 'clients', label: 'Cadastro de Clientes', icon: Users },
    { id: 'history', label: 'Histórico e Filtros', icon: History },
    { id: 'reports', label: 'Relatórios', icon: BarChart3 },
    { id: 'preview', label: 'Pré-visualização PDF', icon: FileCheck2 },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #FFFFFF !important; }
          #pdf-a4-sheet { box-shadow: none !important; margin: 0 !important; width: 100% !important; }
        }
      `}</style>

      <header className="no-print sticky top-0 z-30 bg-[#0F2744] text-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="rounded-lg bg-[#1B365D] p-2 text-white lg:hidden"
              aria-label="Menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="rounded-lg bg-white px-2.5 py-1">
              {empresa.logoUrl ? (
                <img src={empresa.logoUrl} alt="Logo" className="h-10 w-auto object-contain" />
              ) : (
                <LogoSvg className="h-10 w-auto" />
              )}
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight sm:text-base">
                {empresa.razaoSocial} — Pedidos e OS
              </h1>
              <p className="text-xs text-slate-300">
                CNPJ {empresa.cnpj} • {empresa.cidade}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingOrder(criarPedidoVazio(empresa));
              setActiveTab('new-order');
            }}
            className="hidden items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 sm:flex"
          >
            <Plus className="h-4 w-4" /> Nova OS
          </button>
        </div>
      </header>

      {toast && (
        <div
          className={`no-print fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-[#0F2744]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <Check className="h-4 w-4" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 p-4 lg:grid-cols-[245px_1fr]">
        <aside
          className={`no-print rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm lg:sticky lg:top-20 lg:block lg:self-start ${
            menuOpen ? 'block' : 'hidden'
          }`}
        >
          <nav className="space-y-1">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setMenuOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                  activeTab === id
                    ? 'bg-[#0F2744] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <main className="space-y-5">
          {activeTab === 'dashboard' && (
            <div className="no-print space-y-5">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Emitidos</span>
                    <FileCheck2 className="h-4 w-4 text-[#2563EB]" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-[#0F2744]">{dashboardStats.emitidos}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Aguardando</span>
                    <Clock className="h-4 w-4 text-amber-500" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-amber-700">
                    {dashboardStats.aguardando}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Pagos</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-emerald-700">{dashboardStats.pagos}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Faturamento ativo</p>
                  <p className="mt-2 text-xl font-bold text-[#0F2744]">
                    {formatBRL(dashboardStats.faturamento)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#0F2744]">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                    Clientes Favoritos ({favoriteClients.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('clients')}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    Gerenciar clientes →
                  </button>
                </div>
                {favoriteClients.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Marque clientes com estrela em Cadastro de Clientes para acesso rápido.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {favoriteClients.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleStartOrderForClient(c)}
                        className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-[#0F2744] hover:bg-amber-100"
                      >
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        <span>{c.razaoSocial}</span>
                        <span className="text-amber-700">+ OS</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'new-order' && (
            <div className="no-print space-y-5">
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F2744]">
                      {editingOrder.numero || 'Nova OS (geração automática OS-ANO-XXXX)'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Emissão: {formatDateBR(editingOrder.dataEmissao)}
                    </p>
                  </div>
                  <select
                    value={editingOrder.status}
                    onChange={(e) =>
                      setEditingOrder({ ...editingOrder, status: e.target.value })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium"
                  >
                    {STATUS_LISTA.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Cliente cadastrado
                  </label>
                  <select
                    value={editingOrder.clienteId || ''}
                    onChange={(e) => handleSelectClientForOrder(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="">— Selecione um cliente —</option>
                    {sortedClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.favorito ? '★ ' : ''}
                        {c.razaoSocial} {c.documento ? `(${c.documento})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    placeholder="Local da prestação (endereço)"
                    value={editingOrder.localPrestacao?.endereco || ''}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        localPrestacao: {
                          ...editingOrder.localPrestacao,
                          endereco: e.target.value,
                        },
                      })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  />
                  <input
                    placeholder="Responsável no local"
                    value={editingOrder.localPrestacao?.responsavel || ''}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        localPrestacao: {
                          ...editingOrder.localPrestacao,
                          responsavel: e.target.value,
                        },
                      })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
              </section>

              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0F2744]">Serviços realizados</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingOrder({
                        ...editingOrder,
                        servicos: [
                          ...editingOrder.servicos,
                          { descricao: '', quantidade: 1, unidade: 'un', valorUnitario: 0 },
                        ],
                      })
                    }
                    className="flex items-center gap-1 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> Adicionar serviço
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SUGESTOES_SERVICOS.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() =>
                        setEditingOrder((prev) => ({
                          ...prev,
                          servicos: [
                            ...prev.servicos,
                            { descricao: sug, quantidade: 1, unidade: 'sv', valorUnitario: 0 },
                          ],
                        }))
                      }
                      className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-[#1B365D] hover:bg-blue-100"
                    >
                      + {sug}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  {editingOrder.servicos.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_80px_76px_115px_42px]"
                    >
                      <input
                        placeholder="Descrição do serviço"
                        value={item.descricao}
                        onChange={(e) => {
                          const next = [...editingOrder.servicos];
                          next[idx] = { ...next[idx], descricao: e.target.value };
                          setEditingOrder({ ...editingOrder, servicos: next });
                        }}
                        className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={item.quantidade}
                        onChange={(e) => {
                          const next = [...editingOrder.servicos];
                          next[idx] = { ...next[idx], quantidade: Number(e.target.value) };
                          setEditingOrder({ ...editingOrder, servicos: next });
                        }}
                        className="rounded-xl border border-slate-300 px-2 py-2 text-sm"
                      />
                      <input
                        value={item.unidade}
                        onChange={(e) => {
                          const next = [...editingOrder.servicos];
                          next[idx] = { ...next[idx], unidade: e.target.value };
                          setEditingOrder({ ...editingOrder, servicos: next });
                        }}
                        className="rounded-xl border border-slate-300 px-2 py-2 text-sm"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={item.valorUnitario}
                        onChange={(e) => {
                          const next = [...editingOrder.servicos];
                          next[idx] = { ...next[idx], valorUnitario: Number(e.target.value) };
                          setEditingOrder({ ...editingOrder, servicos: next });
                        }}
                        className="rounded-xl border border-slate-300 px-2 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingOrder({
                            ...editingOrder,
                            servicos: editingOrder.servicos.filter((_, i) => i !== idx),
                          })
                        }
                        className="flex items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#0F2744]">Materiais aplicados</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingOrder({
                        ...editingOrder,
                        materiais: [
                          ...(editingOrder.materiais || []),
                          { descricao: '', quantidade: 1, unidade: 'un', valorUnitario: 0 },
                        ],
                      })
                    }
                    className="flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> Adicionar material
                  </button>
                </div>
                {(editingOrder.materiais || []).map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_80px_76px_115px_42px]"
                  >
                    <input
                      placeholder="Material (ex.: cabo Cat6, suporte TV)"
                      value={item.descricao}
                      onChange={(e) => {
                        const next = [...editingOrder.materiais];
                        next[idx] = { ...next[idx], descricao: e.target.value };
                        setEditingOrder({ ...editingOrder, materiais: next });
                      }}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={item.quantidade}
                      onChange={(e) => {
                        const next = [...editingOrder.materiais];
                        next[idx] = { ...next[idx], quantidade: Number(e.target.value) };
                        setEditingOrder({ ...editingOrder, materiais: next });
                      }}
                      className="rounded-xl border border-slate-300 px-2 py-2 text-sm"
                    />
                    <input
                      value={item.unidade}
                      onChange={(e) => {
                        const next = [...editingOrder.materiais];
                        next[idx] = { ...next[idx], unidade: e.target.value };
                        setEditingOrder({ ...editingOrder, materiais: next });
                      }}
                      className="rounded-xl border border-slate-300 px-2 py-2 text-sm"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={item.valorUnitario}
                      onChange={(e) => {
                        const next = [...editingOrder.materiais];
                        next[idx] = { ...next[idx], valorUnitario: Number(e.target.value) };
                        setEditingOrder({ ...editingOrder, materiais: next });
                      }}
                      className="rounded-xl border border-slate-300 px-2 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingOrder({
                          ...editingOrder,
                          materiais: editingOrder.materiais.filter((_, i) => i !== idx),
                        })
                      }
                      className="flex items-center justify-center rounded-xl border border-rose-200 text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </section>

              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F2744]">
                    <Camera className="h-4 w-4" /> Fotos ANTES / DEPOIS
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingOrder({
                        ...editingOrder,
                        fotos: [...(editingOrder.fotos || []), { antes: '', depois: '', legenda: '' }],
                      })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                  >
                    + Par de fotos
                  </button>
                </div>

                {(editingOrder.fotos || []).map((par, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3 md:grid-cols-2"
                  >
                    <div>
                      <p className="mb-1 text-xs font-bold text-[#0F2744]">ANTES</p>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const img = await comprimirImagem(file);
                          const next = [...editingOrder.fotos];
                          next[idx] = { ...next[idx], antes: img };
                          setEditingOrder({ ...editingOrder, fotos: next });
                        }}
                        className="mb-2 block w-full text-xs"
                      />
                      {par.antes && (
                        <img
                          src={par.antes}
                          alt="Antes"
                          className="max-h-52 w-auto rounded-lg object-contain"
                        />
                      )}
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-bold text-[#0F2744]">DEPOIS</p>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const img = await comprimirImagem(file);
                          const next = [...editingOrder.fotos];
                          next[idx] = { ...next[idx], depois: img };
                          setEditingOrder({ ...editingOrder, fotos: next });
                        }}
                        className="mb-2 block w-full text-xs"
                      />
                      {par.depois && (
                        <img
                          src={par.depois}
                          alt="Depois"
                          className="max-h-52 w-auto rounded-lg object-contain"
                        />
                      )}
                    </div>
                  </div>
                ))}
              </section>

              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-bold text-[#0F2744]">Pagamento e Resumo Financeiro</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    placeholder="Chave PIX"
                    value={editingOrder.pagamento?.chavePix || ''}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        pagamento: { ...editingOrder.pagamento, chavePix: e.target.value },
                      })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Desconto (R$)"
                    value={editingOrder.desconto || 0}
                    onChange={(e) =>
                      setEditingOrder({ ...editingOrder, desconto: Number(e.target.value) })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Acréscimo (R$)"
                    value={editingOrder.acrescimo || 0}
                    onChange={(e) =>
                      setEditingOrder({ ...editingOrder, acrescimo: Number(e.target.value) })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <SignaturePad
                    label="Assinatura do Prestador"
                    value={editingOrder.assinaturaPrestador}
                    onChange={(val) =>
                      setEditingOrder({ ...editingOrder, assinaturaPrestador: val })
                    }
                  />
                  <SignaturePad
                    label="Assinatura do Contratante"
                    value={editingOrder.assinaturaContratante}
                    onChange={(val) =>
                      setEditingOrder({ ...editingOrder, assinaturaContratante: val })
                    }
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F4F6F9] px-4 py-3 text-sm">
                  <span>Serviços: {formatBRL(totais.servicos)}</span>
                  <span>Materiais: {formatBRL(totais.materiais)}</span>
                  <span className="text-base font-bold text-[#0F2744]">
                    Total Geral: {formatBRL(totais.totalGeral)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={savingOrder}
                    onClick={() => handleSaveOrder('Emitido')}
                    className="flex items-center gap-2 rounded-xl bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1B365D]"
                  >
                    <Save className="h-4 w-4" />
                    {savingOrder ? 'Salvando...' : 'Salvar e Emitir OS'}
                  </button>
                  <button
                    type="button"
                    disabled={generatingPdf}
                    onClick={() => handleExportPdfA4(editingOrder)}
                    className="flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Download className="h-4 w-4" />
                    {generatingPdf ? 'Gerando PDF...' : 'PDF A4'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareWhatsApp(editingOrder)}
                    className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <Share2 className="h-4 w-4" /> WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewOrder(editingOrder);
                      setActiveTab('preview');
                    }}
                    className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold"
                  >
                    <Printer className="h-4 w-4" /> Pré-visualizar / Imprimir
                  </button>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'clients' && (
            <div className="no-print space-y-5">
              <form
                onSubmit={handleSaveClient}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2"
              >
                <div className="flex items-center justify-between sm:col-span-2">
                  <h2 className="text-base font-bold text-[#0F2744]">
                    {clientForm.id ? 'Editar Cliente' : 'Novo Cliente'}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setClientForm((prev) => ({ ...prev, favorito: !prev.favorito }))
                    }
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                      clientForm.favorito
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-300 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${
                        clientForm.favorito ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                      }`}
                    />
                    Favorito
                  </button>
                </div>

                <input
                  required
                  placeholder="Razão social / Nome"
                  value={clientForm.razaoSocial}
                  onChange={(e) => setClientForm({ ...clientForm, razaoSocial: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="CNPJ / CPF"
                  value={clientForm.documento}
                  onChange={(e) => setClientForm({ ...clientForm, documento: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Endereço"
                  value={clientForm.endereco}
                  onChange={(e) => setClientForm({ ...clientForm, endereco: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Telefone / WhatsApp"
                  value={clientForm.telefone}
                  onChange={(e) => setClientForm({ ...clientForm, telefone: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="flex gap-2 sm:col-span-2">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0F2744] px-4 py-2 text-sm font-semibold text-white"
                  >
                    Salvar cliente
                  </button>
                  {clientForm.id && (
                    <button
                      type="button"
                      onClick={() => setClientForm(clienteVazio)}
                      className="rounded-xl border px-4 py-2 text-sm"
                    >
                      Cancelar edição
                    </button>
                  )}
                </div>
              </form>

              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setClientFilter('todos')}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                        clientFilter === 'todos'
                          ? 'bg-[#0F2744] text-white'
                          : 'border border-slate-300 text-slate-700'
                      }`}
                    >
                      Todos ({clients.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setClientFilter('favoritos')}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                        clientFilter === 'favoritos'
                          ? 'bg-amber-500 text-white'
                          : 'border border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      Favoritos ({favoriteClients.length})
                    </button>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      placeholder="Buscar cliente..."
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredClients.map((c) => (
                    <div
                      key={c.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${
                        c.favorito
                          ? 'border-l-4 border-l-amber-400 border-amber-200 bg-amber-50/40'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-[#0F2744]">{c.razaoSocial}</p>
                          <p className="text-xs text-slate-600">{c.documento || 'Sem documento'}</p>
                          <p className="text-xs text-slate-500">{c.telefone || 'Sem telefone'}</p>
                        </div>
                        <button type="button" onClick={() => handleToggleFavorite(c)}>
                          <Star
                            className={`h-5 w-5 ${
                              c.favorito ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartOrderForClient(c)}
                          className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Nova OS
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientForm({ ...c, favorito: Boolean(c.favorito) })}
                          className="flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClient(c.id)}
                          className="flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Excluir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="no-print space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap gap-2">
                <input
                  placeholder="Filtrar por OS, cliente, documento ou data..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Todos">Todos os status</option>
                  {STATUS_LISTA.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="divide-y">
                {filteredOrders.map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0F2744]">{o.numero}</span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                            o.status
                          )}`}
                        >
                          {o.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {o.cliente?.razaoSocial || 'Sem cliente'} • {formatBRL(o.valorTotalGeral)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOrder(o);
                          setActiveTab('new-order');
                        }}
                        className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateOrder(o)}
                        className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Copy className="h-3.5 w-3.5" /> Duplicar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportPdfA4(o)}
                        className="rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareWhatsApp(o)}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        WhatsApp
                      </button>
                      {o.status !== 'Cancelado' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrderPreservingNumber(o)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="no-print space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-[#0F2744]">Relatório por Status</h2>
              <div className="space-y-3">
                {STATUS_LISTA.map((status) => {
                  const group = orders.filter((o) => o.status === status);
                  const sum = group.reduce((acc, o) => acc + Number(o.valorTotalGeral || 0), 0);
                  const pct =
                    dashboardStats.faturamento > 0 && status !== 'Cancelado'
                      ? Math.min(100, Math.round((sum / dashboardStats.faturamento) * 100))
                      : 0;
                  return (
                    <div key={status} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>
                          {status} ({group.length})
                        </span>
                        <span>{formatBRL(sum)}</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full bg-[#2563EB]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveCompany}
              className="no-print grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2"
            >
              <h2 className="text-base font-bold text-[#0F2744] sm:col-span-2">
                Configurações da Empresa
              </h2>
              <input
                value={empresa.razaoSocial}
                onChange={(e) => setEmpresa({ ...empresa, razaoSocial: e.target.value })}
                placeholder="Razão social"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={empresa.cnpj}
                onChange={(e) => setEmpresa({ ...empresa, cnpj: e.target.value })}
                placeholder="CNPJ"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={empresa.endereco}
                onChange={(e) => setEmpresa({ ...empresa, endereco: e.target.value })}
                placeholder="Endereço"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={empresa.telefone}
                onChange={(e) => setEmpresa({ ...empresa, telefone: e.target.value })}
                placeholder="Telefone"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Logotipo personalizado (PNG/JPG)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const img = await comprimirImagem(file, 600, 0.9);
                    setEmpresa({ ...empresa, logoUrl: img });
                  }}
                  className="text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white sm:col-span-2"
              >
                Salvar configurações
              </button>
            </form>
          )}

          <div className={activeTab === 'preview' ? 'block space-y-3' : 'sr-only'}>
            {activeTab === 'preview' && (
              <div className="no-print flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleExportPdfA4(docData)}
                  className="flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white"
                >
                  <Download className="h-4 w-4" /> Baixar PDF A4
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-semibold"
                >
                  <Printer className="h-4 w-4" /> Imprimir
                </button>
              </div>
            )}

            <div
              id="pdf-a4-sheet"
              className="mx-auto w-[210mm] max-w-full bg-white p-7 text-xs text-slate-900 shadow-md"
            >
              <div className="flex items-start justify-between border-b-2 border-[#0F2744] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-28 shrink-0">
                    {empresa.logoUrl ? (
                      <img
                        src={empresa.logoUrl}
                        alt="Logo"
                        className="max-h-14 w-auto object-contain"
                      />
                    ) : (
                      <LogoSvg className="h-12 w-auto" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#0F2744]">{empresa.razaoSocial}</p>
                    <p>CNPJ: {empresa.cnpj}</p>
                    <p>
                      {empresa.endereco} — {empresa.cidade} — CEP {empresa.cep}
                    </p>
                    <p>Tel.: {empresa.telefone}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-[#0F2744]">
                    {docData.numero || 'OS-RASCUNHO'}
                  </p>
                  <p className="font-semibold text-[#2563EB]">{docData.status}</p>
                  <p>Emissão: {formatDateBR(docData.dataEmissao)}</p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded border border-slate-200 p-2.5">
                  <p className="font-bold text-[#0F2744]">CONTRATANTE</p>
                  <p>{docData.cliente?.razaoSocial || '-'}</p>
                  <p>{docData.cliente?.documento || '-'}</p>
                  <p>{docData.cliente?.telefone || '-'}</p>
                </div>
                <div className="rounded border border-slate-200 p-2.5">
                  <p className="font-bold text-[#0F2744]">LOCAL DA PRESTAÇÃO</p>
                  <p>{docData.localPrestacao?.endereco || '-'}</p>
                  <p>Resp.: {docData.localPrestacao?.responsavel || '-'}</p>
                </div>
              </div>

              <div className="mt-3">
                <p className="mb-1 font-bold text-[#0F2744]">SERVIÇOS</p>
                <table className="w-full border-collapse border border-slate-300 text-left">
                  <thead>
                    <tr className="bg-[#F4F6F9]">
                      <th className="border p-1.5">Descrição</th>
                      <th className="border p-1.5">Qtd</th>
                      <th className="border p-1.5">Un.</th>
                      <th className="border p-1.5">Unit.</th>
                      <th className="border p-1.5">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(docData.servicos || []).map((s, i) => (
                      <tr key={i}>
                        <td className="border p-1.5">{s.descricao}</td>
                        <td className="border p-1.5">{s.quantidade}</td>
                        <td className="border p-1.5">{s.unidade}</td>
                        <td className="border p-1.5">{formatBRL(s.valorUnitario)}</td>
                        <td className="border p-1.5">
                          {formatBRL(Number(s.quantidade || 0) * Number(s.valorUnitario || 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 space-y-2">
                {(docData.fotos || []).map(
                  (par, idx) =>
                    (par.antes || par.depois) && (
                      <div
                        key={idx}
                        className="grid grid-cols-2 gap-3 rounded border border-slate-200 p-2"
                      >
                        <div>
                          <p className="mb-1 font-bold text-[#0F2744]">ANTES</p>
                          {par.antes && (
                            <img
                              src={par.antes}
                              alt="Antes"
                              className="max-h-44 w-auto object-contain"
                            />
                          )}
                        </div>
                        <div>
                          <p className="mb-1 font-bold text-[#0F2744]">DEPOIS</p>
                          {par.depois && (
                            <img
                              src={par.depois}
                              alt="Depois"
                              className="max-h-44 w-auto object-contain"
                            />
                          )}
                        </div>
                      </div>
                    )
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-6 pt-4">
                <div className="border-t border-slate-400 pt-1 text-center">
                  {docData.assinaturaPrestador && (
                    <img
                      src={docData.assinaturaPrestador}
                      alt="Assinatura Prestador"
                      className="mx-auto mb-1 h-12 object-contain"
                    />
                  )}
                  <p className="font-semibold">Prestador — {empresa.razaoSocial}</p>
                </div>
                <div className="border-t border-slate-400 pt-1 text-center">
                  {docData.assinaturaContratante && (
                    <img
                      src={docData.assinaturaContratante}
                      alt="Assinatura Contratante"
                      className="mx-auto mb-1 h-12 object-contain"
                    />
                  )}
                  <p className="font-semibold">
                    Contratante — {docData.cliente?.razaoSocial || ''}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#0F2744] pt-2">
                <span>{docData.localDataTexto}</span>
                <span className="text-sm font-bold text-[#0F2744]">
                  TOTAL: {formatBRL(docData.valorTotalGeral ?? totais.totalGeral)}
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
