import {requireAdmin} from '../_lib/auth.js'
import {homepageEditorView, validateHomepageInput} from '../_lib/homepage.js'
import {json, readJson} from '../_lib/http.js'
import {contentRow, contentRows, patchContentRow} from '../_lib/supabase.js'

const HOMEPAGE_ID = 'homepage'

async function categories(res) {
  try {
    const rows = await contentRows({type: 'collection', status: 'published'})
    const list = rows
      .map((row) => ({_id: row.id, name: row.data.name, slug: row.data.slug, active: true}))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    return json(res, 200, {categories: list})
  } catch {
    return json(res, 500, {error: 'Unable to load categories.'})
  }
}

/** GET returns the editable homepage fields; PATCH writes them (and only them) back to the row. */
async function homepage(req, res) {
  try {
    const row = await contentRow(HOMEPAGE_ID)
    if (!row || row.type !== 'homepage') return json(res, 404, {error: 'Homepage content not found.'})

    if (req.method === 'GET') return json(res, 200, {homepage: homepageEditorView(row.data), updatedAt: row.updated_at})

    if (req.method === 'PATCH') {
      const body = await readJson(req)
      const result = validateHomepageInput(body.homepage || {})
      if ('errors' in result) return json(res, 400, {error: result.errors.join(' '), fields: result.errors})
      await patchContentRow(HOMEPAGE_ID, {data: {...row.data, ...result.fields}})
      return json(res, 200, {ok: true})
    }

    return json(res, 405, {error: 'Method not allowed.'})
  } catch {
    return json(res, 500, {error: 'Unable to load or save the homepage content.'})
  }
}

// This file serves three routes because the Hobby plan allows 12 functions and the
// project uses all of them (vercel.json rewrites /api/admin/categories and
// /api/admin/content here):
//   GET   /api/admin/dashboard    product counts and recent products
//   GET   /api/admin/categories   published categories (resource=categories)
//   GET   /api/admin/content      editable homepage content (resource=homepage)
//   PATCH /api/admin/content      save it
export default async function handler(req, res) {
  if (!(await requireAdmin(req, res))) return
  const url = new URL(req.url, 'http://localhost')
  const resource = url.searchParams.get('resource')

  if (resource === 'homepage' || url.pathname.endsWith('/content')) return homepage(req, res)

  if (req.method !== 'GET') return json(res, 405, {error: 'Method not allowed.'})
  if (resource === 'categories' || url.pathname.endsWith('/categories')) return categories(res)
  try {
    const rows = await contentRows()
    const products = rows.filter((row) => row.type === 'product')
    const recentProducts = products
      .slice()
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
      .slice(0, 5)
      .map((row) => ({
        _id: row.id,
        _updatedAt: row.updated_at,
        name: row.data.name,
        status: row.data.status,
        category: row.data.collection?.name || null,
      }))

    return json(res, 200, {
      totalProducts: products.length,
      activeProducts: products.filter((row) => row.status === 'published' && row.data.status === 'active').length,
      draftProducts: products.filter((row) => row.status === 'draft').length,
      totalCategories: rows.filter((row) => row.type === 'collection').length,
      recentProducts,
    })
  } catch {
    return json(res, 500, {error: 'Unable to load dashboard data.'})
  }
}
