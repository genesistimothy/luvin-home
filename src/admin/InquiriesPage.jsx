import {useEffect, useMemo, useState} from 'react'
import {ArrowLeft, ExternalLink, Image as ImageIcon, Mail, MessageCircle, Search} from 'lucide-react'
import {adminRequest} from './adminApi'
import {AdminLink} from './AdminApp'
import {EmptyState, ErrorState} from './DashboardPage'
import './inquiries.css'

const STATUSES = ['new', 'contacted', 'closed']
const STATUS_LABEL = {new: 'New', contacted: 'Contacted', closed: 'Closed'}

function formatDateTime(value) {
  if (!value) return '—'
  return `${new Intl.DateTimeFormat('en-GB', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta'}).format(new Date(value))} WIB`
}

function StatusBadge({status}) {
  return <em className={`admin-status admin-status-${status}`}>{STATUS_LABEL[status] || status}</em>
}

export function InquiriesPage() {
  const [state, setState] = useState({loading: true, inquiries: [], counts: {}, error: ''})
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    adminRequest('/api/admin/inquiries')
      .then((data) => setState({loading: false, inquiries: data.inquiries, counts: data.counts, error: ''}))
      .catch((error) => setState({loading: false, inquiries: [], counts: {}, error: error.message}))
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return state.inquiries.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false
      if (!term) return true
      return [item.name, item.contact, item.phone, item.serviceName, item.preview].some((value) => String(value || '').toLowerCase().includes(term))
    })
  }, [state.inquiries, filter, search])

  if (state.error) return <ErrorState message={state.error}/>
  return <div className="admin-page">
    <div className="admin-page-heading"><div><p className="admin-eyebrow">INQUIRIES</p><h1>Customer inquiries.</h1><p>Messages and consultation requests from the website, newest first.</p></div></div>
    <section className="admin-panel">
      <div className="admin-filters">
        <div className="admin-tabs" role="tablist" aria-label="Filter by status">
          {['all', ...STATUSES].map((item) => <button key={item} role="tab" aria-selected={filter === item} className={filter === item ? 'is-active' : ''} onClick={() => setFilter(item)}>{item === 'all' ? 'All' : STATUS_LABEL[item]} <span>{state.counts[item] ?? 0}</span></button>)}
        </div>
        <label className="admin-search"><Search size={17}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, contact, service or message"/></label>
      </div>
      {state.loading ? <div className="admin-table-loading admin-skeleton"/> : filtered.length ? <div className="admin-product-table-wrap"><table className="admin-product-table admin-inquiry-table"><thead><tr><th>Received</th><th>Name</th><th>Contact</th><th>About</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}>
        <td>{formatDateTime(item.createdAt)}</td>
        <td><strong>{item.name}</strong></td>
        <td>{item.contact}{item.phone ? <small className="admin-inquiry-phone">{item.phone}</small> : null}</td>
        <td><span className="admin-inquiry-about">{item.serviceName || 'General message'}{item.hasPhoto ? <ImageIcon size={13} aria-label="Has reference photo"/> : null}<small>{item.preview}</small></span></td>
        <td><StatusBadge status={item.status}/></td>
        <td><AdminLink className="admin-icon-link" to={`/admin/inquiries/${item.id}`}>Open</AdminLink></td>
      </tr>)}</tbody></table></div> : <EmptyState title="No inquiries here" text={state.inquiries.length ? 'Adjust the status filter or search.' : 'New inquiries from the website will appear here.'}/>}
    </section>
  </div>
}

function Field({label, children}) {
  return <div className="admin-inquiry-field"><dt>{label}</dt><dd>{children || <span className="admin-muted">—</span>}</dd></div>
}

export function InquiryDetailPage({id}) {
  const [state, setState] = useState({loading: true, inquiry: null, error: ''})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    adminRequest(`/api/admin/inquiries?id=${encodeURIComponent(id)}`)
      .then((data) => setState({loading: false, inquiry: data.inquiry, error: ''}))
      .catch((error) => setState({loading: false, inquiry: null, error: error.message}))
  }, [id])

  const setStatus = async (status) => {
    setSaving(true)
    setSaveError('')
    try {
      await adminRequest(`/api/admin/inquiries?id=${encodeURIComponent(id)}`, {method: 'PATCH', body: JSON.stringify({status})})
      setState((current) => ({...current, inquiry: {...current.inquiry, status}}))
    } catch (error) {
      setSaveError(error.message)
    } finally {
      setSaving(false)
    }
  }

  if (state.loading) return <div className="admin-page"><div className="admin-table-loading admin-skeleton"/></div>
  if (state.error) return <ErrorState message={state.error}/>
  const {inquiry} = state
  return <div className="admin-page">
    <div className="admin-page-heading"><div>
      <AdminLink to="/admin/inquiries" className="admin-back-link"><ArrowLeft size={15}/> All inquiries</AdminLink>
      <p className="admin-eyebrow">{inquiry.type === 'service' ? 'SERVICE REQUEST' : 'CONTACT MESSAGE'}</p>
      <h1>{inquiry.name}</h1>
      <p>Received {formatDateTime(inquiry.createdAt)}</p>
    </div><StatusBadge status={inquiry.status}/></div>
    <div className="admin-inquiry-layout">
      <section className="admin-panel admin-inquiry-main">
        <dl className="admin-inquiry-fields">
          <Field label="Contact">{inquiry.contact}</Field>
          <Field label="Phone">{inquiry.phone}</Field>
          <Field label="Service">{inquiry.serviceName}</Field>
          <Field label="Room type">{inquiry.roomType}</Field>
          <Field label="Budget">{inquiry.budgetRange}</Field>
        </dl>
        <h2 className="admin-inquiry-heading">Message</h2>
        <p className="admin-inquiry-message">{inquiry.message || 'No message.'}</p>
        {inquiry.hasPhoto && <>
          <h2 className="admin-inquiry-heading">Reference photo</h2>
          {inquiry.imageUrl
            ? <a href={inquiry.imageUrl} target="_blank" rel="noreferrer" className="admin-inquiry-photo"><img src={inquiry.imageUrl} alt="Customer's reference upload"/><span><ExternalLink size={14}/> Open full size (link expires in 5 minutes)</span></a>
            : <p className="admin-muted">The photo could not be loaded. Reload the page to try again.</p>}
        </>}
      </section>
      <aside className="admin-panel admin-inquiry-side">
        <h2 className="admin-inquiry-heading">Reply</h2>
        {inquiry.replies.length
          ? <div className="admin-reply-buttons">
            {inquiry.replies.map((reply, index) => <div key={reply.kind}>
              <a className={index === 0 ? 'admin-primary-button' : 'admin-secondary-button'} href={reply.url} target="_blank" rel="noreferrer">{reply.kind === 'whatsapp' ? <MessageCircle size={17}/> : <Mail size={17}/>} {reply.kind === 'whatsapp' ? 'Reply on WhatsApp' : 'Reply in Gmail'}</a>
              {reply.mailto && <a className="admin-muted-link admin-reply-alt" href={reply.mailto}>Open in mail app</a>}
            </div>)}
          </div>
          : <p className="admin-muted">No reply link: there is no phone number or email.</p>}
        <h2 className="admin-inquiry-heading">Status</h2>
        <div className="admin-status-buttons">
          {STATUSES.map((status) => <button key={status} disabled={saving || inquiry.status === status} className={`admin-secondary-button ${inquiry.status === status ? 'is-current' : ''}`} onClick={() => setStatus(status)}>{STATUS_LABEL[status]}</button>)}
        </div>
        {saveError && <div className="admin-alert admin-alert-error">{saveError}</div>}
      </aside>
    </div>
  </div>
}
