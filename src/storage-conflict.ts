import type { Locale } from './tool-logic'

export const storageConflictMessage: Record<Locale, string> = {
  en: 'This data changed in another tab. Changes here will not be saved. Copy any unsaved work, then reload this page.',
  'pt-BR': 'Estes dados foram alterados em outra aba. As alterações aqui não serão salvas. Copie o trabalho não salvo e recarregue esta página.',
  es: 'Estos datos cambiaron en otra pestaña. Los cambios aquí no se guardarán. Copia el trabajo sin guardar y recarga esta página.',
  fr: 'Ces données ont changé dans un autre onglet. Les modifications ici ne seront pas enregistrées. Copiez le travail non enregistré, puis rechargez cette page.',
  'zh-CN': '这些数据已在其他标签页中更改。此处的更改不会保存。请复制尚未保存的内容，然后重新加载此页面。',
}
