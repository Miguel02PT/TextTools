const messages: Record<string, { explanation: string; reload: string }> = {
  en: {
    explanation: 'The interactive tools could not load. Reload the page to try again; any text entered since opening it may be lost.',
    reload: 'Reload page',
  },
  es: {
    explanation: 'No se pudieron cargar las herramientas interactivas. Recarga la página para volver a intentarlo; el texto introducido desde que la abriste podría perderse.',
    reload: 'Recargar página',
  },
  fr: {
    explanation: 'Les outils interactifs n’ont pas pu se charger. Rechargez la page pour réessayer ; le texte saisi depuis son ouverture pourrait être perdu.',
    reload: 'Recharger la page',
  },
  'pt-br': {
    explanation: 'Não foi possível carregar as ferramentas interativas. Recarregue a página para tentar novamente; o texto digitado desde que a abriu pode ser perdido.',
    reload: 'Recarregar página',
  },
  'zh-cn': {
    explanation: '交互工具无法加载。请重新加载页面后重试；打开页面后输入的文字可能会丢失。',
    reload: '重新加载页面',
  },
}

export function showStartupError(root: HTMLElement, basePath: string, reload: () => void) {
  const document = root.ownerDocument
  const pathname = document.location.pathname
  const pathWithinBase = pathname.startsWith(basePath)
    ? pathname.slice(basePath.length)
    : pathname.replace(/^\/+/, '')
  const prefix = pathWithinBase.split('/')[0]
  const message = Object.hasOwn(messages, prefix) ? messages[prefix] : messages.en
  const alert = document.createElement('div')
  alert.setAttribute('role', 'alert')
  alert.className = 'border-b border-amber-300 bg-amber-50 px-4 py-4 text-sm text-amber-950'

  const explanation = document.createElement('p')
  explanation.textContent = message.explanation
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = message.reload
  button.className = 'mt-3 rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900'
  button.addEventListener('click', reload)
  alert.append(explanation, button)
  root.before(alert)
}
