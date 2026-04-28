import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import api from '../services/api';

function statusBadge(status) {
  if (status === 'Resultados disponíveis') return <span className="badge badge-blue">{status}</span>;
  if (status === 'Votação encerrada') return <span className="badge badge-yellow">{status}</span>;
  return <span className="badge badge-green">{status}</span>;
}

export default function Home() {
  const [editions, setEditions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/editions').then(({ data }) => setEditions(data)).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Header />
      <main style={{ maxWidth: 800, margin: '0 auto', padding: '32px 24px' }}>
        <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 24 }}>Edições do TGA</h2>
        {loading && <p style={{ color: '#888' }}>Carregando...</p>}
        <div style={{ display: 'grid', gap: 14 }}>
          {editions.map((e) => (
            <div key={e.id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ fontSize: 20, fontWeight: 700, marginRight: 12 }}>{e.year}</span>
                {statusBadge(e.status)}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                {e.results_visible && (
                  <Link to={`/editions/${e.id}/results`}>
                    <button className="btn-secondary" style={{ padding: '6px 14px' }}>Resultados</button>
                  </Link>
                )}
                <Link to={`/editions/${e.id}`}>
                  <button className="btn-primary" style={{ padding: '6px 14px' }}>Explorar</button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
