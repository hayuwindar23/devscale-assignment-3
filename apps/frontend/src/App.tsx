import { FormEvent, useCallback, useEffect, useState } from 'react';

type Status = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

type School = {
  name: string;
  type: 'SMA' | 'SMK';
  location: string;
  majors?: readonly string[];
  minimumScore?: number;
  fitScore?: number;
};

type Result = {
  profileAnalysis?: unknown;
  recommendations?: unknown;
  evaluation?: unknown;
};

type Recommendation = {
  id: string;
  studentName: string;
  score: number;
  preferredMajor: string;
  preferredLocation: string;
  schoolType: 'SMA' | 'SMK';
  notes?: string | null;
  status: Status;
  result?: Result | null;
  errorMessage?: string | null;
  createdAt: string;
};

type FormData = {
  studentName: string;
  score: string;
  preferredMajor: string;
  preferredLocation: string;
  schoolType: 'SMA' | 'SMK';
  notes: string;
};

const initialForm: FormData = {
  studentName: '',
  score: '',
  preferredMajor: '',
  preferredLocation: 'Sleman',
  schoolType: 'SMA',
  notes: ''
};

const statusLabels: Record<Status, string> = {
  PENDING: 'Menunggu',
  PROCESSING: 'Diproses',
  COMPLETED: 'Selesai',
  FAILED: 'Gagal'
};

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(body.message || 'Permintaan tidak berhasil.');
  }

  return body as T;
}

export default function App() {
  const [form, setForm] = useState<FormData>(initialForm);
  const [history, setHistory] = useState<Recommendation[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [selected, setSelected] = useState<Recommendation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [historyResponse, schoolsResponse] = await Promise.all([
        request<{ success: boolean; data: Recommendation[] }>('/api/recommendations'),
        request<{ success: boolean; data: School[] }>('/api/schools')
      ]);

      const historyData = Array.isArray(historyResponse.data)
        ? historyResponse.data
        : [];
      const schoolData = Array.isArray(schoolsResponse.data)
        ? schoolsResponse.data
        : [];

      setHistory(historyData);
      setSchools(schoolData);
      setSelected((current) => {
        if (!current) return historyData[0] ?? null;
        return historyData.find((item) => item.id === current.id) ?? current;
      });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengambil data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const hasActiveJob = history.some(
      (item) => item.status === 'PENDING' || item.status === 'PROCESSING'
    );

    if (!hasActiveJob) return;

    const timer = window.setInterval(() => void loadData(), 2500);
    return () => window.clearInterval(timer);
  }, [history, loadData]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const response = await request<{
        success: boolean;
        data: { id: string };
      }>('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          score: Number(form.score),
          notes: form.notes.trim() || undefined
        })
      });

      setForm(initialForm);
      await loadData();

      const detail = await request<{
        success: boolean;
        data: Recommendation;
      }>(`/api/recommendations/${response.data.id}`);

      setSelected(detail.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim data.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <nav>
          <div className="brand"><span>SM</span> SchoolMatch AI</div>
          <a href="#form" className="nav-cta">Buat rekomendasi</a>
        </nav>

        <div className="hero-grid">
          <section>
            <p className="eyebrow">Assignment 2 · AI Product</p>
            <h1>Temukan sekolah yang paling sesuai dengan profil siswa.</h1>
            <p className="hero-copy">
              Masukkan nilai, jurusan, lokasi, dan preferensi. Worker akan
              memproses data melalui queue dan menampilkan rekomendasi SMA atau
              SMK secara otomatis.
            </p>

            <div className="hero-stats">
              <div><strong>{schools.length}</strong><span>Sekolah contoh</span></div>
              <div><strong>{history.length}</strong><span>Pengajuan</span></div>
              <div><strong>AI</strong><span>Analisis profil</span></div>
            </div>
          </section>

          <aside className="hero-card">
            <span className="mini-label">Cara kerja</span>
            <ol>
              <li><b>1</b><span>Isi profil dan preferensi siswa.</span></li>
              <li><b>2</b><span>API menyimpan data dan membuat queue.</span></li>
              <li><b>3</b><span>Worker menghasilkan rekomendasi.</span></li>
            </ol>
          </aside>
        </div>
      </header>

      <main>
        {error && <div className="alert">{error}</div>}

        <section className="workspace" id="form">
          <div className="panel form-panel">
            <div className="section-heading">
              <div><p className="eyebrow">Profil siswa</p><h2>Buat rekomendasi baru</h2></div>
              <span className="step-pill">01</span>
            </div>

            <form onSubmit={submit}>
              <label>
                Nama siswa
                <input
                  required
                  minLength={2}
                  value={form.studentName}
                  onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                  placeholder="Contoh: Budi Santoso"
                />
              </label>

              <div className="form-row">
                <label>
                  Nilai rata-rata
                  <input
                    required
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={form.score}
                    onChange={(e) => setForm({ ...form, score: e.target.value })}
                    placeholder="84.5"
                  />
                </label>

                <label>
                  Jenis sekolah
                  <select
                    value={form.schoolType}
                    onChange={(e) => setForm({
                      ...form,
                      schoolType: e.target.value as 'SMA' | 'SMK'
                    })}
                  >
                    <option value="SMA">SMA</option>
                    <option value="SMK">SMK</option>
                  </select>
                </label>
              </div>

              <div className="form-row">
                <label>
                  Jurusan yang diminati
                  <input
                    required
                    minLength={2}
                    value={form.preferredMajor}
                    onChange={(e) => setForm({ ...form, preferredMajor: e.target.value })}
                    placeholder="IPA / Teknik Komputer"
                  />
                </label>

                <label>
                  Lokasi pilihan
                  <select
                    value={form.preferredLocation}
                    onChange={(e) => setForm({ ...form, preferredLocation: e.target.value })}
                  >
                    <option value="Kota Yogyakarta">Kota Yogyakarta</option>
                    <option value="Sleman">Sleman</option>
                    <option value="Bantul">Bantul</option>
                    <option value="Kulon Progo">Kulon Progo</option>
                    <option value="Gunungkidul">Gunungkidul</option>
                  </select>
                </label>
              </div>

              <label>
                Catatan tambahan
                <textarea
                  rows={4}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Contoh: Ingin sekolah dengan peluang masuk realistis."
                />
              </label>

              <button className="primary-button" disabled={submitting}>
                {submitting ? 'Mengirim data...' : 'Dapatkan rekomendasi →'}
              </button>
            </form>
          </div>

          <div className="panel result-panel">
            <div className="section-heading">
              <div><p className="eyebrow">Hasil analisis</p><h2>Rekomendasi sekolah</h2></div>
              <span className="step-pill">02</span>
            </div>

            {!selected ? (
              <div className="empty-state">
                <div className="empty-icon">✦</div>
                <h3>Belum ada hasil</h3>
                <p>Isi form untuk membuat rekomendasi pertama.</p>
              </div>
            ) : (
              <ResultView recommendation={selected} />
            )}
          </div>
        </section>

        <section className="history-section">
          <div className="section-heading wide-heading">
            <div><p className="eyebrow">Riwayat</p><h2>Pengajuan sebelumnya</h2></div>
            <button className="ghost-button" onClick={() => void loadData()}>
              Muat ulang
            </button>
          </div>

          {loading ? (
            <p>Memuat data...</p>
          ) : history.length === 0 ? (
            <p className="muted">Belum ada pengajuan.</p>
          ) : (
            <div className="history-grid">
              {history.map((item) => (
                <button
                  key={item.id}
                  className={`history-card ${selected?.id === item.id ? 'active' : ''}`}
                  onClick={() => setSelected(item)}
                >
                  <div className="history-top">
                    <span className={`status ${item.status.toLowerCase()}`}>
                      {statusLabels[item.status]}
                    </span>
                    <span>{new Date(item.createdAt).toLocaleDateString('id-ID')}</span>
                  </div>
                  <h3>{item.studentName}</h3>
                  <p>{item.schoolType} · {item.preferredMajor} · {item.preferredLocation}</p>
                  <strong>Nilai {item.score}</strong>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="catalog-section">
          <div className="section-heading wide-heading">
            <div><p className="eyebrow">Data referensi</p><h2>Katalog sekolah</h2></div>
          </div>

          <div className="school-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Sekolah</th>
                  <th>Jenis</th>
                  <th>Lokasi</th>
                  <th>Jurusan</th>
                  <th>Nilai minimum</th>
                </tr>
              </thead>
              <tbody>
                {schools.map((school, index) => (
                  <tr key={`${school.name}-${index}`}>
                    <td><strong>{school.name}</strong></td>
                    <td>{school.type}</td>
                    <td>{school.location}</td>
                    <td>{(school.majors ?? []).join(', ') || '-'}</td>
                    <td>{school.minimumScore ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer>SchoolMatch AI · Devscale Assignment 2 · Full-stack monorepo</footer>
    </div>
  );
}

function renderValue(value: unknown, fallback: string): string {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => renderValue(item, '')).filter(Boolean).join(', ') || fallback;
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => `${key}: ${renderValue(item, '-')}`)
      .join(' | ');
  }
  return fallback;
}

function normalizeSchools(value: unknown): School[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      name: renderValue(item.name ?? item.schoolName, 'Nama sekolah tidak tersedia'),
      type: item.type === 'SMK' ? 'SMK' : 'SMA',
      location: renderValue(item.location, 'Lokasi tidak tersedia'),
      majors: Array.isArray(item.majors)
        ? item.majors.map((major) => renderValue(major, '')).filter(Boolean)
        : [],
      minimumScore: typeof item.minimumScore === 'number' ? item.minimumScore : undefined,
      fitScore: typeof item.fitScore === 'number' ? item.fitScore : undefined
    }));
}

function ResultView({ recommendation }: { recommendation: Recommendation }) {
  if (recommendation.status === 'PENDING' || recommendation.status === 'PROCESSING') {
    return (
      <div className="processing">
        <div className="spinner" />
        <h3>{statusLabels[recommendation.status]}</h3>
        <p>Worker sedang menyusun rekomendasi. Halaman akan diperbarui otomatis.</p>
      </div>
    );
  }

  if (recommendation.status === 'FAILED') {
    return (
      <div className="empty-state error-state">
        <h3>Proses gagal</h3>
        <p>{recommendation.errorMessage || 'Terjadi kesalahan pada worker.'}</p>
      </div>
    );
  }

  const result = recommendation.result;

  const analysisObject =
    result?.profileAnalysis &&
    typeof result.profileAnalysis === 'object' &&
    !Array.isArray(result.profileAnalysis)
      ? (result.profileAnalysis as Record<string, unknown>)
      : null;

  const recommendations = normalizeSchools(
    result?.recommendations ?? analysisObject?.suitableSchools
  );

  return (
    <div className="result-content">
      <div className="profile-summary">
        <span className="status completed">Selesai</span>
        <h3>{recommendation.studentName}</h3>
        <p>{renderValue(result?.profileAnalysis, 'Analisis profil tersedia.')}</p>
      </div>

      <div className="recommendation-list">
        {recommendations.length === 0 ? (
          <div className="empty-state">
            <h3>Belum ada rekomendasi</h3>
            <p>Worker selesai, tetapi belum mengembalikan daftar sekolah.</p>
          </div>
        ) : (
          recommendations.map((school, index) => {
            const majors = Array.isArray(school.majors) ? school.majors : [];

            return (
              <article
                className="recommendation-card"
                key={`${school.name ?? 'school'}-${index}`}
              >
                <div className="rank">{index + 1}</div>
                <div>
                  <h4>{school.name || 'Nama sekolah tidak tersedia'}</h4>
                  <p>
                    {school.location || 'Lokasi tidak tersedia'} ·{' '}
                    {school.type || 'Jenis sekolah tidak tersedia'}
                  </p>
                  <div className="tags">
                    {majors.length > 0 ? (
                      majors.map((major) => <span key={major}>{major}</span>)
                    ) : (
                      <span>Jurusan tidak tersedia</span>
                    )}
                  </div>
                </div>
                <div className="fit">
                  <strong>{Math.round(Number(school.fitScore ?? 0))}</strong>
                  <span>fit score</span>
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="evaluation">
        <strong>Evaluasi</strong>
        <p>{renderValue(result?.evaluation, 'Tidak ada evaluasi tambahan.')}</p>
      </div>
    </div>
  );
}