import { CatalogScreen } from '@/components/CatalogScreen'

export default function MoviesScreen() {
  return <CatalogScreen kind="movie" title="Movies" emptyLibrary="No movie libraries were found on this server." />
}
