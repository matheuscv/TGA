import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/Header';
import api from '../services/api';

export default function Results() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/editions/${id}/results`)
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.error || 'Erro ao carregar resultados'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <><Header /><p style={{ padding: 40, textAlign: 'center', color: '#888' }}>Carregando...</p></>;

  return (
    <>
      <Header />
      <main style={{ maxWidth: 800, margin: '0 auto', padding: '32px 24px' }}>
        <Link to={`/editions/${id}`} style={{ fontSize: 13, color: '#888' }}>← Voltar</Link>
        <h2 style={{ fontSize: 24, fontWeight: 700, margin: '12px 0 24px' }}>
          Resultados — TGA {data?.edition?.year}
        </h2>
        {error && (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <p style={{ color: '#888' }}>{error}</p>
          </div>
        )}
        {data?.categories.map((cat) => (
          <div key={cat.category_id} className="card" style={{ marginBottom: 16 }}>
            <h3 style={{ fontWeight: 700, marginBottom: 14, color: '#f0c040' }}>{cat.category_name}</h3>
            <div style={{ display: 'grid', gap: 10 }}>
              {cat.nominees.map((n) => (
                <div key={n.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, alignItems: 'center' }}>
                    <div>
                      <span style={{ fontWeight: n.winner ? 700 : 400 }}>{n.name}</span>
                      {n.winner && <span style={{ fontSize: 11, color: '#f0c040', marginLeft: 8, fontWeight: 600 }}>🏆 Vencedor Oficial</span>}
                      {n.company && <span style={{ fontSize: 12, color: '#888', marginLeft: 8 }}>{n.company}</span>}
                    </div>
                    <span style={{ fontSize: 13, color: '#aaa', minWidth: 50, textAlign: 'right' }}>
                      {n.vote_percentage}% ({n.vote_count})
                    </span>
                  </div>
                  <div style={{ background: '#2a2a35', borderRadius: 4, height: 6 }}>
                    <div style={{ background: n.winner ? '#f0c040' : '#5b9cf6', borderRadius: 4, height: '100%', width: `${n.vote_percentage}%`, transition: 'width 0.4s' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </main>
    </>
  );
}
