import { hrefs } from '../router'

export function NotFoundPage() {
  return (
    <section className="empty-state">
      <h1>Page not found</h1>
      <p>This practice set, writing task, speaking topic or page does not exist. It may have been renamed or removed.</p>
      <a className="button" href={hrefs.library}>
        Back to practice sets
      </a>
    </section>
  )
}
