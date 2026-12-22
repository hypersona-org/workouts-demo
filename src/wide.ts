// Whether the window has room for things side by side, for the pages that then show more or show it differently.
// style.css (.page.roomy) and the pages' own styles use the same width.
import { onScopeDispose, readonly, ref, type Ref } from 'vue'

export const WIDE = '(min-width: 1180px)'

export function useWide(): Readonly<Ref<boolean>> {
  const media = matchMedia(WIDE)
  const wide = ref(media.matches)
  const follow = () => { wide.value = media.matches }
  media.addEventListener('change', follow)
  onScopeDispose(() => media.removeEventListener('change', follow))
  return readonly(wide)
}
