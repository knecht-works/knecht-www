// The path carries the locale prefix, so it doubles as the per-locale cache key.
export const useUpdate = (path: string) => {
  const { updates } = useContentCollections()

  return useAsyncData(`update-${path}`, () => queryCollection(updates.value).path(path).first())
}

// The index page and the article pages share this key, so the list is fetched
// at most once per locale.
export const useUpdates = () => {
  const { updates, locale } = useContentCollections()

  return useAsyncData(`updates-index-${locale.value}`, () =>
    queryCollection(updates.value)
      .select('id', 'path', 'title', 'description', 'date', 'tag')
      .order('date', 'DESC')
      .all())
}

export const useHomeUpdates = () => {
  const { updates, locale } = useContentCollections()

  return useAsyncData(`home-updates-${locale.value}`, () =>
    queryCollection(updates.value).order('date', 'DESC').limit(4).all())
}
