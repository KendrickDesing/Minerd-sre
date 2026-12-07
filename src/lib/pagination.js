export async function fetchAllRows(createQuery, pageSize = 500) {
  const rows = []
  let offset = 0

  while (true) {
    const { data, error } = await createQuery().range(offset, offset + pageSize - 1)
    if (error) throw error
    const batch = data || []
    rows.push(...batch)
    if (batch.length < pageSize) return rows
    offset += pageSize
  }
}
