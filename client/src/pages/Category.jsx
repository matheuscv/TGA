import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/Header';
import api from '../services/api';

export default function Category() {
  const { id, catId } = useParams();
  const [data, setData] = useState(null);
  const [votedNomineeId, setVotedNomineeId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get(`/editions/${id}/categories/${catId}`),
      api.get('/votes/me'),
    ]).then(([catRes, votesRes]) => {
      setData(catRes.data);
      const myVote = votesRes.data.find((v) => v.category_id === parseInt(catId));
      if (myVote) setVotedNomineeId(myVote.nominee_id);
    }).finally(() => setLoading(false));
  }, [id, catId]);

  async function handleVote(nomineeId) {
    if (voting || votedNomineeId) return;
    setVoting(true);
    setError('');
    try {
      await api.post('/votes', { category_id: parseInt(catId), nominee_id: nomineeId });
      setVotedNomineeId(nomineeId);
    } catch (err) {
      setError(err.response?.data?.error || 'Erro ao votar');
    } finally {
      setVoting(false);
    }
  }

  if (loading) return <><Header /><p style={{ padding: 40, textAlign: 'center', color: '#888' }}>Carregando...</p></>;
  if (!data) return null;

  const { category, nominees } = data;
  const isClosed = category.voting_closes_at && new Date(category.voting_closes_at) < new Date();

  return (
    <>
      <Header />
      <main style={{ maxWidth: 700, margin: '0 auto', padding: '32px 24px' }}>
        <Link to={`/editions/${id}`} style={{ fontSize: 13, color: '#888' }}>← Voltar</Link>
        <h2 style={{ fontSize: 22, fontWeight: 700, margin: '12px 0 6px' }}>{category.name}</h2>
        {isClosed && <p style={{ color: '#f0c040', fontSize: 13, marginBottom: 16 }}>⚠ Votação encerrada para esta edição</p>}
        {votedNomineeId && !isClosed && <p style={{ color: '#4caf50', fontSize: 13, marginBottom: 16 }}>✓ Seu voto foi registrado</p>}
        {error && <p className="error-msg" style={{ marginBottom: 16 }}>{error}</p>}
        <div style={{ display: 'grid', gap: 10 }}>
          {nominees.map((n) => {
            const isSelected = votedNomineeId === n.id;
            return (
              <div
                key={n.id}
                className="card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderColor: isSelected ? '#f0c040' : '#2a2a35',
                }}
              >
                <div>
                  <p style={{ fontWeight: 600 }}>{n.name}</p>
                  {n.company && <p style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{n.company}</p>}
                </div>
                <button
                  className={isSelected ? 'btn-primary' : 'btn-secondary'}
                  style={{ padding: '6px 14px', minWidth: 80 }}
                  onClick={() => handleVote(n.id)}
                  disabled={!!votedNomineeId || isClosed || voting}
                >
                  {isSelected ? '✓ Votado' : 'Votar'}
                </button>
              </div>
            );
          })}
        </div>
      </main>
    </>
  );
}
