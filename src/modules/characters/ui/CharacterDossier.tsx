import { BookOpen, Feather, Users, Compass, History, Link } from 'lucide-react'
import { t } from '@/lib/i18n'
import type { CharacterProfile } from '../domain/profile'

/** 阅读视图只投影已保存档案；不为装饰生成虚构关系或人物属性。 */
export function CharacterDossier({
  profile,
  cover,
  busy,
  onCreateCard,
}: {
  profile: CharacterProfile
  cover?: string
  busy: boolean
  onCreateCard: () => void
}) {
  const { fields } = profile
  const text = (value: string) => value || t('等待补充角色故事')
  return (
    <section className="character-reading dossier-layout">
      <aside className="portrait-card">
        <img src={cover} alt="" />
        <h1>{fields.name}</h1>
        <p>{fields.concept}</p>
        <div className="dossier-meta">
          <span>{t('修订')}</span>
          <strong>{profile.revision}</strong>
        </div>
        <div className="dossier-appearance">
          <h2>{t('外貌')}</h2>
          <p>{text(fields.appearance)}</p>
        </div>
      </aside>
      <div className="dossier-main">
        <article className="notebook-panel">
          <h2>
            <Feather size={20} />
            {t('角色概念')}
          </h2>
          <p>{text(fields.concept)}</p>
        </article>
        <article className="notebook-panel">
          <h2>
            <Compass size={20} />
            {t('性格与动机')}
          </h2>
          <h3>{t('性格')}</h3>
          <p>{text(fields.personality)}</p>
          <h3>{t('动机')}</h3>
          <p>{text(fields.motivation)}</p>
        </article>
        <article className="notebook-panel">
          <h2>
            <BookOpen size={20} />
            {t('背景经历')}
          </h2>
          <p>{text(fields.background)}</p>
        </article>
      </div>
      <aside className="dossier-context">
        <article className="notebook-panel">
          <h2>
            <Users size={20} />
            {t('角色关系')}
          </h2>
          <p>{text(fields.relationships)}</p>
        </article>
        <article className="notebook-panel dossier-note">
          <h2>
            <Feather size={20} />
            {t('成长弧线')}
          </h2>
          <p>{text(fields.arc)}</p>
        </article>
        <article className="notebook-panel">
          <h2>
            <Link size={20} />
            {t('酒馆角色卡')}
          </h2>
          <p>{t('从当前档案创建可同步的角色卡。')}</p>
          <button className="studio-primary" disabled={busy || profile.revision === 0} onClick={onCreateCard}>
            {t('生成关联酒馆卡')}
          </button>
        </article>
        <article className="notebook-panel">
          <h2>
            <History size={20} />
            {t('历史修订')}
          </h2>
          <p>
            {profile.history.length} {t('个历史版本')}
          </p>
        </article>
      </aside>
    </section>
  )
}
