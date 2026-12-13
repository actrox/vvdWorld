import { t } from '@/lib/i18n'
import type { StudioMode } from './model'

/** 由页面持有分区状态；切换不卸载表单，不干预保存和 AI 生命周期。 */
export function WorkshopNavigation({
  mode,
  active,
  onSelect,
}: {
  mode: StudioMode
  active: string
  onSelect: (section: string) => void
}) {
  const sections =
    mode === 'tavern'
      ? [
          ['draft', t('创作草稿')],
          ['library', t('角色卡收藏')],
          ['scenario', t('角色场景卡')],
          ['book', t('世界书制作')],
        ]
      : mode === 'trpg'
        ? [
            ['scene', t('场景')],
            ['clues', t('线索与秘密')],
            ['session', t('副本库')],
            ['log', t('团务记录')],
            ['draft', t('备团资料')],
          ]
        : [['draft', t('变更条件')]]
  return (
    <nav className="workshop-section-nav" aria-label={t('工作台分区')}>
      {sections.map(([id, label], index) => (
        <button
          key={id}
          aria-current={active === id ? 'page' : undefined}
          aria-controls={`workshop-${id}`}
          onClick={() => onSelect(id)}
        >
          <span>{String(index + 1).padStart(2, '0')}</span>
          {label}
        </button>
      ))}
    </nav>
  )
}
