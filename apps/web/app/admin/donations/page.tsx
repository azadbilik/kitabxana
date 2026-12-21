'use client';

import { Fragment, useEffect, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

/** Texts people give to the open corpus from azadbilik.org/bagisla. Nothing goes into a release until accepted here */

type Donation = {
  id: string;
  text: string;
  title: string | null;
  kind: string;
  script: string;
  region: string | null;
  yearWritten: number | null;
  email: string | null;
  consentVersion: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  reviewNote: string | null;
  createdAt: string;
};

const TABS = [
  { key: 'PENDING', label: 'Gözləyən' },
  { key: 'ACCEPTED', label: 'Qəbul edilən' },
  { key: 'REJECTED', label: 'Rədd edilən' },
  { key: '', label: 'Hamısı' },
];

const statusBadge: Record<string, string> = {
  PENDING: 'badge--pending',
  ACCEPTED: 'badge--approved',
  REJECTED: 'badge--rejected',
};

const statusLabel: Record<string, string> = {
  PENDING: 'Gözləyir',
  ACCEPTED: 'Qəbul edildi',
  REJECTED: 'Rədd edildi',
};

const kindLabel: Record<string, string> = {
  letter: 'Məktub',
  essay: 'Esse',
  story: 'Hekayə',
  diary: 'Gündəlik',
  poem: 'Şeir',
  memoir: 'Xatirə',
  message: 'Mesaj',
  other: 'Digər',
};

const scriptLabel: Record<string, string> = { LATIN: 'Latın', CYRILLIC: 'Kiril', ARABIC: 'Ərəb' };

/** What an editor checks before accepting: the same promises the donor ticked on the form */
const CHECKS = [
  'Başqasının adı, telefonu, ünvanı, e-poçtu yoxdur',
  'Donorun öz sözlərinə oxşayır (kitabdan, saytdan, xəbərdən köçürülməyib)',
  'Spam, reklam, təhqir deyil',
  'Kimisə təhlükəyə atacaq bir şey yoxdur',
];

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export default function AdminDonationsPage() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('PENDING');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  const load = () => {
    setLoading(true);
    const status = filter ? `status=${filter}&` : '';
    fetch(`${API}/admin/donations?${status}limit=100`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => r.json())
      .then((data) => {
        setDonations(data.data ?? []);
        setTotal(data.meta?.total ?? 0);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(load, [filter]);

  const review = async (d: Donation, status: Donation['status']) => {
    const reviewNote = (notes[d.id] ?? '').trim();
    setBusy(d.id);
    setNotice(null);
    try {
      const res = await fetch(`${API}/admin/donations/${d.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({ status, reviewNote }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ text: `Xəta: ${result.message ?? res.status}`, error: true });
      } else {
        setNotice({
          text: status === 'ACCEPTED' ? 'Qəbul edildi: növbəti korpus buraxılışına düşəcək.'
            : status === 'REJECTED' ? 'Rədd edildi.' : 'Yenidən gözləyənlərə qaytarıldı.',
        });
        setNotes(({ [d.id]: _, ...rest }) => rest);
        setExpandedId(null);
        load();
        window.dispatchEvent(new Event('adm:reviewed'));
      }
    } catch {
      setNotice({ text: 'Xəta: serverə qoşulmaq alınmadı.', error: true });
    }
    setBusy(null);
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('az-AZ', { day: 'numeric', month: 'short', year: 'numeric' });

  const preview = (d: Donation) => d.title || d.text.slice(0, 80).replace(/\s+/g, ' ') + (d.text.length > 80 ? '…' : '');

  return (
    <div>
      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">Bağışlar</h1>
          <p className="adm-subtitle">
            azadbilik.org/bagisla-dan gələn mətnlər (CC0). Qəbul edilməyən heç nə korpusa düşmür.
          </p>
        </div>
      </div>

      <div className="adm-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`adm-tab ${filter === tab.key ? 'active' : ''}`}
            onClick={() => {
              setFilter(tab.key);
              setExpandedId(null);
            }}
          >
            {tab.label}
            {filter === tab.key && !loading ? ` (${total})` : ''}
          </button>
        ))}
      </div>

      {notice && (
        <div className={`adm-notice${notice.error ? ' adm-notice--error' : ''}`} role="status">
          {notice.text}
        </div>
      )}

      {loading ? (
        <div className="adm-loading">Yüklənir…</div>
      ) : donations.length === 0 ? (
        <div className="adm-empty">Bağış yoxdur.</div>
      ) : (
        <table className="adm-table">
          <thead>
            <tr>
              <th>Mətn</th>
              <th>Növ</th>
              <th>Söz</th>
              <th>Bölgə</th>
              <th>Tarix</th>
              <th>Status</th>
              <th><span className="sr-only">Əməliyyatlar</span></th>
            </tr>
          </thead>
          <tbody>
            {donations.map((d) => (
              <Fragment key={d.id}>
                <tr>
                  <td className="bold">{preview(d)}</td>
                  <td><span className="badge badge--info">{kindLabel[d.kind] ?? d.kind}</span></td>
                  <td className="muted">{words(d.text)}</td>
                  <td className="muted">{d.region || '—'}</td>
                  <td className="muted">{formatDate(d.createdAt)}</td>
                  <td>
                    <span className={`badge ${statusBadge[d.status] ?? ''}`}>{statusLabel[d.status] ?? d.status}</span>
                  </td>
                  <td>
                    <button
                      className="adm-expand-btn"
                      aria-expanded={expandedId === d.id}
                      onClick={() => setExpandedId(expandedId === d.id ? null : d.id)}
                    >
                      {expandedId === d.id ? '−' : '+'}
                    </button>
                  </td>
                </tr>
                {expandedId === d.id && (
                  <tr>
                    <td colSpan={7} style={{ padding: 0 }}>
                      <div className="adm-detail">
                        <div className="adm-detail-meta">
                          <span>Əlifba: {scriptLabel[d.script] ?? d.script}</span>
                          <span>Yazılıb: {d.yearWritten ?? '—'}</span>
                          <span>Razılıq: {d.consentVersion}</span>
                          <span>
                            E-poçt:{' '}
                            {d.email ? <a href={`mailto:${d.email}`}>{d.email}</a> : '—'}
                          </span>
                          <span>ID: {d.id}</span>
                        </div>
                        {d.title && <div className="adm-detail-source">Başlıq: {d.title}</div>}
                        <div
                          className="adm-detail-body"
                          dir={d.script === 'ARABIC' ? 'rtl' : undefined}
                          style={{ whiteSpace: 'pre-wrap' }}
                        >
                          {d.text}
                        </div>
                        {d.reviewNote && <div className="adm-detail-source">Redaktor qeydi: {d.reviewNote}</div>}
                        {d.status === 'PENDING' && (
                          <>
                            <ul className="adm-detail-source" style={{ paddingLeft: '1.1rem', fontStyle: 'normal' }}>
                              {CHECKS.map((c) => <li key={c}>{c}</li>)}
                            </ul>
                            <label className="adm-field adm-review-note">
                              <span className="adm-label">Redaktor qeydi (rədd üçün vacib; donora görünmür)</span>
                              <textarea
                                className="adm-textarea"
                                rows={2}
                                style={{ minHeight: '4.5rem' }}
                                maxLength={2000}
                                placeholder="Niyə rədd edilir: şəxsi məlumat, köçürmə, spam…"
                                value={notes[d.id] ?? ''}
                                onChange={(e) => setNotes((n) => ({ ...n, [d.id]: e.target.value }))}
                              />
                            </label>
                            <div className="adm-detail-actions">
                              <button
                                className="adm-btn adm-btn-ok"
                                disabled={busy === d.id}
                                onClick={() => review(d, 'ACCEPTED')}
                              >
                                Qəbul et
                              </button>
                              <button
                                className="adm-btn adm-btn-no"
                                disabled={busy === d.id || !(notes[d.id] ?? '').trim()}
                                title="Qeyd yazın: niyə rədd edilir"
                                onClick={() => review(d, 'REJECTED')}
                              >
                                Rədd et
                              </button>
                            </div>
                          </>
                        )}
                        {d.status !== 'PENDING' && (
                          <div className="adm-detail-actions">
                            <button
                              className="adm-btn adm-btn-sec"
                              disabled={busy === d.id}
                              onClick={() => review(d, 'PENDING')}
                            >
                              Gözləyənlərə qaytar
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
