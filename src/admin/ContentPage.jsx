import {useEffect, useState} from 'react'
import {ImagePlus, LoaderCircle, Plus, Save, Trash2} from 'lucide-react'
import {adminRequest} from './adminApi'
import {ErrorState} from './DashboardPage'
import {heroOverlayValue, mission as defaultMission, segments as defaultSegments, splitInitial, vision as defaultVision} from '../data/homeCopy'
import {dropRetired, RETIRED_COPY} from '../data/retiredCopy'
import {fallbackContent} from '../data/fallbackContent'
import './inquiries.css'

const MAX_MISSION_LINES = 8
const hero = fallbackContent.homepage

function Field({label, hint = '', children, wide = false}) {
  return <label className={`admin-field ${wide ? 'is-wide' : ''}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}

/**
 * The editor always shows something: the saved value, else the same fallback the website uses. A saved value
 * that is retired copy (see retiredCopy.js) is shown as the current copy, so saving the form fixes the row.
 */
const toForm = (saved) => {
  const homepage = dropRetired(saved, RETIRED_COPY.homepage, hero)
  return {
    heroEyebrow: homepage.heroEyebrow ?? hero.heroEyebrow,
    heroTitle: homepage.heroTitle ?? hero.heroTitle,
    heroDescription: homepage.heroDescription ?? hero.heroDescription,
    heroImage: homepage.heroImage || null,
    heroStyle: homepage.heroStyle === 'fullbleed' ? 'fullbleed' : 'arch',
    heroOverlay: heroOverlayValue(homepage.heroOverlay),
    vision: homepage.vision ?? defaultVision,
    mission: homepage.mission?.length ? homepage.mission : defaultMission,
    segments: defaultSegments.map((fallback) => ({...fallback, ...(homepage.segments || []).find((segment) => segment.key === fallback.key)})),
  }
}

export function ContentPage() {
  const [form, setForm] = useState(null)
  const [state, setState] = useState({loading: true, saving: false, uploading: false, error: '', success: ''})
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    adminRequest('/api/admin/content')
      .then((data) => { setForm(toForm(data.homepage)); setState((current) => ({...current, loading: false})) })
      .catch((error) => setState((current) => ({...current, loading: false, error: error.message})))
  }, [])

  useEffect(() => {
    const beforeUnload = (event) => { if (dirty) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty])

  const update = (field, value) => {
    setForm((current) => ({...current, [field]: value}))
    setDirty(true)
    setState((current) => ({...current, error: '', success: ''}))
  }
  const updateMission = (index, value) => update('mission', form.mission.map((line, i) => i === index ? value : line))
  const updateSegment = (key, field, value) => update('segments', form.segments.map((segment) => segment.key === key ? {...segment, [field]: value} : segment))

  const save = async () => {
    if (state.saving || state.uploading) return
    setState((current) => ({...current, saving: true, error: '', success: ''}))
    try {
      await adminRequest('/api/admin/content', {method: 'PATCH', body: JSON.stringify({homepage: form})})
      setDirty(false)
      setState((current) => ({...current, saving: false, success: 'Saved. The website shows the new content within a minute.'}))
    } catch (error) {
      setState((current) => ({...current, saving: false, error: error.message}))
    }
  }

  const upload = async (file) => {
    if (!file) return
    setState((current) => ({...current, uploading: true, error: '', success: ''}))
    try {
      const data = await adminRequest('/api/admin/upload', {method: 'POST', body: file, headers: {'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name)}})
      update('heroImage', {url: data.url, variants: data.variants, altText: form.heroImage?.altText || hero.heroImage.altText})
    } catch (error) {
      setState((current) => ({...current, error: error.message}))
    } finally {
      setState((current) => ({...current, uploading: false}))
    }
  }

  if (state.loading) return <div className="admin-page"><div className="admin-form-skeleton admin-skeleton"/></div>
  if (!form) return <ErrorState message={state.error || 'Unable to load the content.'}/>

  const busy = state.saving || state.uploading
  const imageUrl = form.heroImage?.url || ''
  return <div className="admin-page admin-product-form-page">
    <div className="admin-page-heading">
      <div><p className="admin-eyebrow">CONTENT</p><h1>Homepage content.</h1><p>The hero, the vision, the mission and the space cards on the home page.</p></div>
      <div className="admin-form-actions"><button disabled={busy || !dirty} className="admin-primary-button" onClick={save}>{state.saving ? <LoaderCircle className="admin-spin" size={17}/> : <Save size={16}/>} Save changes</button></div>
    </div>
    {state.error && <div className="admin-alert admin-alert-error">{state.error}</div>}
    {state.success && <div className="admin-alert admin-alert-success">{state.success}</div>}

    <div className="admin-form-layout">
      <div className="admin-form-main">
        <section className="admin-panel admin-form-section"><div><p className="admin-eyebrow">HERO</p><h2>First impression</h2></div><div className="admin-form-grid">
          <Field label="Hero style" hint="Arch: text with an arch photo frame. Full-bleed: a large photo behind the text (use it once real photography is in)."><select value={form.heroStyle} onChange={(event) => update('heroStyle', event.target.value)}><option value="arch">Arch</option><option value="fullbleed">Full-bleed</option></select></Field>
          <Field label="Full-bleed overlay" hint={`Darkness of the veil over a full-bleed photo: ${form.heroOverlay}% (20-60). Only used with the full-bleed style.`}><input type="range" min="20" max="60" step="5" value={form.heroOverlay} onChange={(event) => update('heroOverlay', Number(event.target.value))}/></Field>
          <Field label="Badge" hint="The small line above the headline."><input maxLength={120} value={form.heroEyebrow} onChange={(event) => update('heroEyebrow', event.target.value)}/></Field>
          <Field label="Headline" wide><input required maxLength={160} value={form.heroTitle} onChange={(event) => update('heroTitle', event.target.value)}/></Field>
          <Field label="Subheadline" wide><textarea rows={3} maxLength={400} value={form.heroDescription} onChange={(event) => update('heroDescription', event.target.value)}/></Field>
        </div></section>

        <section className="admin-panel admin-form-section"><div><p className="admin-eyebrow">VISION</p><h2>Our vision</h2></div><div className="admin-form-grid">
          <Field label="Vision" wide><textarea required rows={4} maxLength={500} value={form.vision} onChange={(event) => update('vision', event.target.value)}/></Field>
        </div></section>

        <section className="admin-panel admin-form-section"><div><p className="admin-eyebrow">MISSION</p><h2>Our mission</h2></div>
          <p className="admin-muted">Write each line as Phrase — description: the phrase shows in bold next to a large gold letter, the description below it. Start the phrases with L, U, V, I, N to spell LUVIN.</p>
          <div className="admin-mission-list">
            {form.mission.map((line, index) => <div key={index} className="admin-mission-row">
              <span className="admin-mission-initial" aria-hidden="true">{splitInitial(line).initial || '·'}</span>
              <input aria-label={`Mission line ${index + 1}`} maxLength={200} value={line} onChange={(event) => updateMission(index, event.target.value)}/>
              <button type="button" className="admin-icon-button" aria-label={`Remove mission line ${index + 1}`} disabled={form.mission.length <= 1} onClick={() => update('mission', form.mission.filter((_, i) => i !== index))}><Trash2 size={15}/></button>
            </div>)}
          </div>
          {form.mission.length < MAX_MISSION_LINES && <button type="button" className="admin-secondary-button admin-mission-add" onClick={() => update('mission', [...form.mission, ''])}><Plus size={15}/> Add a line</button>}
        </section>

        <section className="admin-panel admin-form-section"><div><p className="admin-eyebrow">SPACES</p><h2>Space cards</h2></div>
          <p className="admin-muted">Each card links to the contact form with that space pre-selected.</p>
          <div className="admin-form-grid">
            {form.segments.map((segment) => <div key={segment.key} className="admin-field is-wide admin-segment-edit">
              <strong>{segment.key.toUpperCase()}</strong>
              <input aria-label={`${segment.key} title`} maxLength={40} value={segment.title} onChange={(event) => updateSegment(segment.key, 'title', event.target.value)}/>
              <input aria-label={`${segment.key} tagline`} maxLength={160} value={segment.tagline} onChange={(event) => updateSegment(segment.key, 'tagline', event.target.value)}/>
            </div>)}
          </div>
        </section>
      </div>

      <aside className="admin-form-aside">
        <section className="admin-panel admin-form-section"><div><p className="admin-eyebrow">HERO IMAGE</p><h2>Photography</h2></div>
          {imageUrl
            ? <div className="admin-image-preview"><img src={imageUrl} alt={form.heroImage?.altText || ''}/><button type="button" onClick={() => update('heroImage', null)}><Trash2 size={15}/> Remove</button></div>
            : <label className="admin-image-upload"><ImagePlus size={26}/><strong>{state.uploading ? 'Uploading…' : 'Upload image'}</strong><small>JPG, PNG, or WebP · max 4 MB. Without one the built-in photo is shown.</small><input disabled={state.uploading} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => upload(event.target.files?.[0])}/></label>}
          {form.heroImage && <Field label="Alternative text"><input maxLength={160} value={form.heroImage.altText || ''} onChange={(event) => update('heroImage', {...form.heroImage, altText: event.target.value})}/></Field>}
        </section>
      </aside>
    </div>
  </div>
}
