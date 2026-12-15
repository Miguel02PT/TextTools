import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import { loadBlogPosts, loadLocalizedContent } from './locale-data'
import { showStartupError } from './startup-error'

const root = document.getElementById('root')!

async function renderApp() {
  const [{ default: App }, localizedContent, blogPosts] = await Promise.all([
    import('./App.tsx'),
    loadLocalizedContent(window.location.pathname, import.meta.env.BASE_URL),
    loadBlogPosts(window.location.pathname, import.meta.env.BASE_URL),
  ])
  const app = (
    <StrictMode>
      <App localizedContent={localizedContent} blogPosts={blogPosts} />
    </StrictMode>
  )

  if (root.dataset.prerendered === 'true') {
    hydrateRoot(root, app)
  } else {
    createRoot(root).render(app)
  }
}

function startApp() {
  void renderApp().catch((error: unknown) => {
    console.error('Unable to initialize the TextTools application.', error)
    showStartupError(root, import.meta.env.BASE_URL, () => window.location.reload())
  })
}

if (root.dataset.prerendered === 'true') {
  window.requestAnimationFrame(() => window.requestAnimationFrame(startApp))
} else {
  startApp()
}
