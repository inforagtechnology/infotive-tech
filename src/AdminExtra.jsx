import { useEffect, useState } from 'react';
import { supabase } from './api.js';
import routes from './routes.js';

const values = (e) => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
const Field = ({ label, ...p }) => (
  <div className="adm-field"><label>{label}<input className="adm-input" {...p} /></label></div>
);

export default function AdminExtra({ tab, posts = [], notify }) {
  const [path, setPath] = useState('/');
  const [seo, setSeo] = useState(null);
  const [hook, setHook] = useState(null);
  const done = (error, text) => notify(error ? 'err' : 'ok', error ? error.message : text);

  useEffect(() => {
    if (tab !== 'seo') return;
    setSeo(null);
    supabase.from('page_seo').select('*').eq('path', path).maybeSingle()
      .then(({ data, error }) => (error ? done(error) : setSeo(data || {})));
  }, [tab, path]);

  useEffect(() => {
    if (tab !== 'alerts') return;
    supabase.from('settings').select('value').eq('key', 'webhook').maybeSingle()
      .then(({ data, error }) => (error ? done(error) : setHook(data?.value || '')));
  }, [tab]);

  const saveSeo = async (e) => {
    const v = values(e);
    const { error } = await supabase.from('page_seo').upsert({ path, ...v });
    done(error, 'Page SEO saved.');
  };
  const saveHook = async (e) => {
    const { url } = values(e);
    const { error } = await supabase.from('settings').upsert({ key: 'webhook', value: url.trim() });
    done(error, 'Alert link saved.');
  };
  const account = async (e) => {
    const { password, confirm } = values(e);
    if (password !== confirm) return notify('err', 'The passwords do not match.');
    const { error } = await supabase.auth.updateUser({ password });
    done(error, 'Password updated.');
  };
  const backup = async () => {
    const out = {};
    for (const table of ['posts', 'inquiries', 'page_seo']) {
      const { data, error } = await supabase.from(table).select('*');
      if (error) return done(error);
      out[table] = data;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    a.download = 'site-backup.json';
    a.click();
  };

  if (tab === 'seo') {
    const issues = posts.map((p) => ({
      p,
      list: [p.title.length > 60 && 'title over 60 characters', !p.excerpt && 'no excerpt', !p.image && 'no cover image'].filter(Boolean),
    })).filter((x) => x.list.length);
    return (
      <>
        <div className="adm-card">
          <h2>Page title and description</h2>
          <select className="adm-select" value={path} onChange={(e) => setPath(e.target.value)}>
            {[...routes.map((r) => r[0]), '/blog'].map((r) => <option key={r}>{r}</option>)}
          </select>
          {seo && (
            <form key={path} onSubmit={saveSeo}>
              <Field label="Search title" name="title" defaultValue={seo.title} maxLength={70} />
              <Field label="Search description" name="description" defaultValue={seo.description} maxLength={170} />
              <button className="adm-btn adm-btn-primary">Save page SEO</button>
            </form>
          )}
        </div>
        <div className="adm-card">
          <h2>Blog posts to improve</h2>
          {!issues.length && <p>No issues found.</p>}
          {issues.map(({ p, list }) => <div key={p._id} className="adm-stat-row"><span>{p.title}</span><strong>{list.join(', ')}</strong></div>)}
        </div>
      </>
    );
  }

  if (tab === 'account') return (
    <>
      <form className="adm-card" onSubmit={account}>
        <h2>Change password</h2>
        <Field label="New password" name="password" type="password" minLength={6} required />
        <Field label="Confirm new password" name="confirm" type="password" minLength={6} required />
        <button className="adm-btn adm-btn-primary">Update password</button>
      </form>
    </>
  );

  if (tab === 'alerts') return (
    <>
      {hook !== null && (
        <form className="adm-card" onSubmit={saveHook}>
          <h2>Instant lead alerts</h2>
          <Field label="Slack, Discord or n8n webhook link" name="url" type="url" defaultValue={hook} />
          <button className="adm-btn adm-btn-primary">Save webhook</button>
        </form>
      )}
      <div className="adm-card">
        <h2>Site backup</h2>
        <button type="button" className="adm-btn" onClick={backup}>Download backup file</button>
      </div>
    </>
  );
  return null;
}
