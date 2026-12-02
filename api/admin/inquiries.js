import {requireAdmin} from '../_lib/auth.js'
import {INQUIRY_STATUSES, isUuid, isValidInquiryStatus, replyLinks} from '../_lib/contactLinks.js'
import {json, readJson} from '../_lib/http.js'
import {getInquiry, listInquiries, signInquiryImage, updateInquiryStatus} from '../_lib/supabase.js'

const PREVIEW_LENGTH = 90

export const toListItem = (row) => ({
  id: row.id,
  createdAt: row.created_at,
  type: row.type,
  name: row.name,
  contact: row.contact,
  phone: row.phone || null,
  serviceName: row.service_name,
  preview: String(row.message || '').slice(0, PREVIEW_LENGTH),
  hasPhoto: Boolean(row.reference_image_path),
  status: row.status,
})

export const toDetail = (row, imageUrl) => ({
  id: row.id,
  createdAt: row.created_at,
  type: row.type,
  name: row.name,
  contact: row.contact,
  phone: row.phone || null,
  message: row.message,
  roomType: row.room_type,
  budgetRange: row.budget_range,
  serviceName: row.service_name,
  serviceSlug: row.service_slug,
  hasPhoto: Boolean(row.reference_image_path),
  imageUrl: imageUrl || null,
  status: row.status,
  replies: replyLinks(row),
})

export const countByStatus = (rows) => {
  const counts = {all: rows.length}
  for (const status of INQUIRY_STATUSES) counts[status] = rows.filter((row) => row.status === status).length
  return counts
}

const queryId = (req) => new URL(req.url, 'http://localhost').searchParams.get('id')

/**
 * GET   /api/admin/inquiries          list, newest first, with status counts
 * GET   /api/admin/inquiries?id=...   one inquiry, with a 5-minute signed photo link
 * PATCH /api/admin/inquiries?id=...   body {status: new | contacted | closed}
 * One file serves all three because the Hobby plan allows 12 functions.
 */
export default async function handler(req, res) {
  if (!(await requireAdmin(req, res))) return
  const id = queryId(req)
  if (id !== null && !isUuid(id)) return json(res, 400, {error: 'Invalid inquiry id.'})

  try {
    if (req.method === 'GET' && id === null) {
      const rows = await listInquiries()
      return json(res, 200, {inquiries: rows.map(toListItem), counts: countByStatus(rows)})
    }

    if (req.method === 'GET') {
      const row = await getInquiry(id)
      if (!row) return json(res, 404, {error: 'Inquiry not found.'})
      // A photo that cannot be signed is shown as missing; the inquiry itself still opens.
      const imageUrl = row.reference_image_path ? await signInquiryImage(row.reference_image_path).catch(() => null) : null
      return json(res, 200, {inquiry: toDetail(row, imageUrl)})
    }

    if (req.method === 'PATCH') {
      if (id === null) return json(res, 400, {error: 'Inquiry id is required.'})
      const body = await readJson(req)
      if (!isValidInquiryStatus(body.status)) return json(res, 400, {error: 'Invalid status.'})
      const row = await updateInquiryStatus(id, body.status)
      if (!row) return json(res, 404, {error: 'Inquiry not found.'})
      return json(res, 200, {inquiry: toListItem(row)})
    }

    return json(res, 405, {error: 'Method not allowed.'})
  } catch {
    return json(res, 500, {error: 'Unable to load inquiries.'})
  }
}
