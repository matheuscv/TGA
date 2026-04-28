import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/Header';
import api from '../services/api';

export default function Edition() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [userVotes, setUserVotes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/editions/${id}/categories`),
      api.get('/votes/me'),
    ]).then(([catRes, votesRes]) => {
      setData(catRes.data);
      setUserVotes(votesRes.data.map((v) => v.category_id));
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <><Header /><p style={{ padding: 40, textAlign: 'center', color: '#888' }}>Carregando...</p></>;
  if (!data) return null;

  const { edition, categories } = data;
  const voted = categories.filter((c) => userVotes.includes(c.id)).length;

  return (
    <>
      <Header />
      <main style={{ maxWidth: 800, margin: '0 auto', padding: '32px 24px' }}>
        <Link to="/" style={{ fontSize: 13, color: '#888' }}>← Voltar</Link>
        <h2 style={{ fontSize: 24, fontWeight: 700, margin: '12px 0 4px' }}>The Game Awards {edition.year}</h2>
        <p style={{ color: '#888', marginBottom: 24, fontSize: 13 }}>
          {voted} de {categories.length} categorias votadas
        </p>
        <div style={{ display: 'grid', gap: 10 }}>
          {categories.map((cat) => {
            const hasVoted = userVotes.includes(cat.id);
            return (
              <Link key={cat.id} to={`/editions/${id}/categories/${cat.id}`} style={{ display: 'block' }}>
                <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                  <div>
                    <span style={{ fontWeight: 600 }}>{cat.name}</span>
                    <span style={{ fontSize: 12, color: '#888', marginLeft: 10 }}>{cat.nominee_count} indicados</span>
                  </div>
                  {hasVoted
                    ? <span style={{ fontSize: 12, color: '#4caf50', fontWeight: 600 }}>✓ Votado</span>
                    : <span style={{ fontSize: 12, color: '#888' }}>Pendente</span>
                  }
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </>
  );
}
