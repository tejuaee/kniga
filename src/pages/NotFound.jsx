import { PageError } from '../components/States';

/** Any address the app doesn't know. */
export function NotFound() {
  return (
    <PageError code="404" title="This page isn't on our shelves">
      The address may be mistyped, or the page may have moved. Try the search, or head back home.
    </PageError>
  );
}
