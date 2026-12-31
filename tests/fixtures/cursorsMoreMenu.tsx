import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import Layout from '../../src/components/Layout'

function Preview() {
  const [tab, setTab] = useState('arsavslut')
  const [admin, setAdmin] = useState(false)
  const [logout, setLogout] = useState(0)
  return <>
    <aside className="mx-auto max-w-7xl p-4 text-sm text-slate-600">
      <p>KAN-155 · lokal, skrivfri provvy. Menyn är produktens Layout; sidinnehåll och Admin-val är syntetiska. Ingen inloggning eller databas.</p>
      <label className="mt-2 inline-flex items-center gap-2"><input type="checkbox" checked={admin} onChange={e => setAdmin(e.target.checked)} />Visa syntetisk Admin-roll</label>
    </aside>
    <Layout activeTab={tab} setActiveTab={setTab} isAdmin={admin} onLogout={() => setLogout(n => n + 1)}>
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <h1 className="text-xl font-bold">Vald sida: <span data-selected-tab>{tab}</span></h1>
        <p data-logout>Utloggningsanrop: {logout}</p>
        <p>Provkontroller nedan verifierar gemensamma pekarregler, inga uppgifter sparas.</p>
        <div className="flex flex-wrap gap-4">
          <button data-cursor="button">Aktiv knapp</button>
          <button data-cursor="disabled" disabled>Inaktiv knapp</button>
          <button data-cursor="aria-disabled" aria-disabled="true">ARIA inaktiv</button>
          <a data-cursor="link" href="#example">Länk <span>med text</span></a>
          <a data-cursor="no-link">Text utan länk</a>
          <button data-cursor="icon" aria-label="Ikonknapp"><svg aria-hidden="true" width="20" height="20"><circle cx="10" cy="10" r="8" fill="currentColor" /></svg></button>
          <button data-cursor="card" className="rounded border p-3">Klickbart kort</button>
          <button data-cursor="tab" role="tab" aria-selected="true">Flik</button>
          <select data-cursor="select" aria-label="Val"><option>Välj</option></select>
          <label><input data-cursor="checkbox" type="checkbox" /> Kryssruta</label>
        </div>
        <table><tbody><tr data-cursor="row" role="button" tabIndex={0}><td>Klickbar rad</td></tr><tr data-cursor="plain-row"><td>Vanlig rad</td></tr></tbody></table>
        <details><summary data-cursor="summary">Fäll ut</summary>Detaljer</details>
        <div className="flex flex-wrap gap-4">
          <label className="min-w-0">Textfält <input data-cursor="text" className="max-w-full border" /></label>
          <label className="min-w-0">E-post <input data-cursor="email" type="email" className="max-w-full border" /></label>
          <label className="min-w-0">Belopp <input data-cursor="number" type="number" className="max-w-full border" /></label>
          <label className="min-w-0">Anteckning <textarea data-cursor="textarea" className="max-w-full border" /></label>
          <label className="min-w-0">Fil <input data-cursor="file" type="file" className="max-w-full" /></label>
        </div>
        <fieldset disabled className="flex min-w-0 flex-wrap gap-4"><button data-cursor="fieldset">Spärrad via fältgrupp</button><input data-cursor="disabled-text" aria-label="Spärrad text" className="max-w-full" /><label data-cursor="disabled-label"><input type="checkbox" />Spärrad kryssruta</label></fieldset>
        <div inert><button data-cursor="inert">Inert kontroll</button></div>
        <h2 data-cursor="heading">Vanlig rubrik</h2><p data-cursor="plain">Vanlig text</p>
      </section>
    </Layout>
  </>
}
createRoot(document.getElementById('root')!).render(<Preview />)
