import { useEffect, useState } from 'react';
import Header from '../components/Header';
import api from '../services/api';

function Modal({ title, onClose, children }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div className="card" style={{ width: 420, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ fontWeight: 700 }}>{title}</h3>
          <button onClick={onClose} style={{ background: 'none', color: '#aaa', fontSize: 18 }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Editions Tab ─────────────────────────────────────────────
function EditionsTab() {
  const [editions, setEditions] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ year: '', voting_closes_at: '' });
  const [error, setError] = useState('');

  const load = () => api.get('/editions').then(({ data }) => setEditions(data));
  useEffect(() => { load(); }, []);

  function openCreate() { setForm({ year: '', voting_closes_at: '' }); setModal('create'); setError(''); }
  function openEdit(e) { setForm({ year: e.year, voting_closes_at: e.voting_closes_at ? e.voting_closes_at.slice(0, 16) : '' }); setModal({ type: 'edit', id: e.id }); setError(''); }

  async function handleSave() {
    setError('');
    try {
      const payload = { year: parseInt(form.year), voting_closes_at: form.voting_closes_at || null };
      if (modal === 'create') await api.post('/admin/editions', payload);
      else await api.put(`/admin/editions/${modal.id}`, payload);
      setModal(null);
      load();
    } catch (err) { setError(err.response?.data?.error || 'Erro'); }
  }

  async function handleDelete(id) {
    if (!confirm('Remover edição e todos os dados relacionados?')) return;
    await api.delete(`/admin/editions/${id}`);
    load();
  }

  async function handleCloseVoting(id) {
    await api.post(`/admin/editions/${id}/close-voting`);
    load();
  }

  async function handleRevealResults(id) {
    await api.post(`/admin/editions/${id}/reveal-results`);
    load();
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ fontWeight: 700 }}>Edições</h3>
        <button className="btn-primary" onClick={openCreate}>+ Nova Edição</button>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {editions.map((e) => (
          <div key={e.id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <span style={{ fontWeight: 700, marginRight: 10 }}>{e.year}</span>
              <span style={{ fontSize: 12, color: '#888' }}>{e.status}</span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {!e.results_visible && (
                <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => handleRevealResults(e.id)}>Revelar Resultados</button>
              )}
              {(!e.voting_closes_at || new Date(e.voting_closes_at) > new Date()) && (
                <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => handleCloseVoting(e.id)}>Encerrar Votação</button>
              )}
              <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => openEdit(e)}>Editar</button>
              <button className="btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => handleDelete(e.id)}>Remover</button>
            </div>
          </div>
        ))}
      </div>
      {modal && (
        <Modal title={modal === 'create' ? 'Nova Edição' : 'Editar Edição'} onClose={() => setModal(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={{ fontSize: 13, color: '#aaa', display: 'block', marginBottom: 6 }}>Ano</label>
              <input type="number" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 13, color: '#aaa', display: 'block', marginBottom: 6 }}>Encerramento da Votação</label>
              <input type="datetime-local" value={form.voting_closes_at} onChange={(e) => setForm({ ...form, voting_closes_at: e.target.value })} />
            </div>
            {error && <p className="error-msg">{error}</p>}
            <button className="btn-primary" onClick={handleSave}>Salvar</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── Categories Tab ────────────────────────────────────────────
function CategoriesTab() {
  const [editions, setEditions] = useState([]);
  const [selectedEdition, setSelectedEdition] = useState('');
  const [categories, setCategories] = useState([]);
  const [modal, setModal] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { api.get('/editions').then(({ data }) => setEditions(data)); }, []);

  const loadCats = (eid) => api.get(`/editions/${eid}/categories`).then(({ data }) => setCategories(data.categories));

  function handleEditionChange(e) {
    setSelectedEdition(e.target.value);
    if (e.target.value) loadCats(e.target.value);
    else setCategories([]);
  }

  async function handleCreate() {
    setError('');
    try {
      await api.post(`/admin/editions/${selectedEdition}/categories`, { name });
      setModal(false);
      setName('');
      loadCats(selectedEdition);
    } catch (err) { setError(err.response?.data?.error || 'Erro'); }
  }

  async function handleDelete(id) {
    if (!confirm('Remover categoria e indicados?')) return;
    await api.delete(`/admin/categories/${id}`);
    loadCats(selectedEdition);
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, alignItems: 'center' }}>
        <select value={selectedEdition} onChange={handleEditionChange} style={{ background: '#1a1a22', color: '#e8e8e8', border: '1px solid #333', borderRadius: 6, padding: '8px 12px' }}>
          <option value="">Selecione uma edição</option>
          {editions.map((e) => <option key={e.id} value={e.id}>{e.year}</option>)}
        </select>
        <button className="btn-primary" disabled={!selectedEdition} onClick={() => { setModal(true); setName(''); setError(''); }}>+ Nova Categoria</button>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {categories.map((c) => (
          <div key={c.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 500 }}>{c.name}</span>
            <button className="btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => handleDelete(c.id)}>Remover</button>
          </div>
        ))}
      </div>
      {modal && (
        <Modal title="Nova Categoria" onClose={() => setModal(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input placeholder="Nome da categoria" value={name} onChange={(e) => setName(e.target.value)} />
            {error && <p className="error-msg">{error}</p>}
            <button className="btn-primary" onClick={handleCreate}>Criar</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── Nominees Tab ──────────────────────────────────────────────
function NomineesTab() {
  const [editions, setEditions] = useState([]);
  const [selectedEdition, setSelectedEdition] = useState('');
  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [nominees, setNominees] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: '', company: '', winner: false });
  const [error, setError] = useState('');

  useEffect(() => { api.get('/editions').then(({ data }) => setEditions(data)); }, []);

  function handleEditionChange(e) {
    setSelectedEdition(e.target.value);
    setSelectedCat('');
    setNominees([]);
    if (e.target.value) api.get(`/editions/${e.target.value}/categories`).then(({ data }) => setCategories(data.categories));
    else setCategories([]);
  }

  function handleCatChange(e) {
    setSelectedCat(e.target.value);
    if (e.target.value) api.get(`/editions/${selectedEdition}/categories/${e.target.value}`).then(({ data }) => setNominees(data.nominees));
    else setNominees([]);
  }

  const reload = () => api.get(`/editions/${selectedEdition}/categories/${selectedCat}`).then(({ data }) => setNominees(data.nominees));

  async function handleCreate() {
    setError('');
    try {
      await api.post(`/admin/categories/${selectedCat}/nominees`, form);
      setModal(false);
      reload();
    } catch (err) { setError(err.response?.data?.error || 'Erro'); }
  }

  async function handleDelete(id) {
    await api.delete(`/admin/nominees/${id}`);
    reload();
  }

  const selectStyle = { background: '#1a1a22', color: '#e8e8e8', border: '1px solid #333', borderRadius: 6, padding: '8px 12px' };

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={selectedEdition} onChange={handleEditionChange} style={selectStyle}>
          <option value="">Edição</option>
          {editions.map((e) => <option key={e.id} value={e.id}>{e.year}</option>)}
        </select>
        <select value={selectedCat} onChange={handleCatChange} disabled={!selectedEdition} style={selectStyle}>
          <option value="">Categoria</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="btn-primary" disabled={!selectedCat} onClick={() => { setModal(true); setForm({ name: '', company: '', winner: false }); setError(''); }}>+ Novo Indicado</button>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {nominees.map((n) => (
          <div key={n.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontWeight: 500 }}>{n.name}</span>
              {n.company && <span style={{ fontSize: 12, color: '#888', marginLeft: 8 }}>{n.company}</span>}
              {n.winner && <span style={{ fontSize: 11, color: '#f0c040', marginLeft: 8 }}>🏆</span>}
            </div>
            <button className="btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => handleDelete(n.id)}>Remover</button>
          </div>
        ))}
      </div>
      {modal && (
        <Modal title="Novo Indicado" onClose={() => setModal(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input placeholder="Nome do jogo/indicado" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input placeholder="Empresa (opcional)" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#aaa', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.winner} onChange={(e) => setForm({ ...form, winner: e.target.checked })} style={{ width: 'auto' }} />
              Vencedor Oficial do TGA
            </label>
            {error && <p className="error-msg">{error}</p>}
            <button className="btn-primary" onClick={handleCreate}>Criar</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── Admin Page ────────────────────────────────────────────────
export default function Admin() {
  const tabs = ['Edições', 'Categorias', 'Indicados'];
  const [activeTab, setActiveTab] = useState(0);

  return (
    <>
      <Header />
      <main style={{ maxWidth: 900, margin: '0 auto', padding: '32px 24px' }}>
        <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 24 }}>Painel Admin</h2>
        <div style={{ display: 'flex', gap: 4, marginBottom: 24, borderBottom: '1px solid #2a2a35' }}>
          {tabs.map((t, i) => (
            <button
              key={t}
              onClick={() => setActiveTab(i)}
              style={{
                background: 'none',
                color: activeTab === i ? '#f0c040' : '#888',
                borderBottom: activeTab === i ? '2px solid #f0c040' : '2px solid transparent',
                borderRadius: 0,
                padding: '8px 16px',
                fontSize: 14,
                fontWeight: activeTab === i ? 700 : 400,
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {activeTab === 0 && <EditionsTab />}
        {activeTab === 1 && <CategoriesTab />}
        {activeTab === 2 && <NomineesTab />}
      </main>
    </>
  );
}
