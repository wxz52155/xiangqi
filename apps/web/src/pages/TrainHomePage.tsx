import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Crown,
  Layers,
  ShieldCheck,
  Target,
} from 'lucide-react';
import {
  contentStats,
  endgameLessons,
  openingLessons,
  tacticExercises,
  type TrainingKind,
} from '@qilian/content';
import { listTrainingProgress } from '../lib/storage';
import type { TrainingProgress } from '../types';

const kindCards: Array<{
  kind: TrainingKind;
  title: string;
  eyebrow: string;
  description: string;
  detail: string;
  icon: typeof Target;
  tone: string;
  to: string;
}> = [
  {
    kind: 'tactics',
    eyebrow: '一步杀法',
    title: '找到那步将死',
    description: '古谱与原创短题，即时反馈。先把“看见杀形”变成条件反射。',
    detail: `${contentStats.tactics} 道一步杀`,
    icon: Target,
    tone: 'red',
    to: '/train/tactics',
  },
  {
    kind: 'endgame',
    eyebrow: '残棋定式',
    title: '把残棋走成胜势',
    description: '从短杀到长步追杀，按难度由浅入深；古谱多步杀法也收在这里。',
    detail: `${contentStats.endgame} 节残棋 · 难度排序`,
    icon: Crown,
    tone: 'green',
    to: '/train/endgame',
  },
  {
    kind: 'opening',
    eyebrow: '开局训练',
    title: '把开局顺序走顺',
    description: '从经典开局主线理解出动、护中和占位，再逐步扩展变化。',
    detail: `${contentStats.opening} 套开局 · 含古谱`,
    icon: BookOpen,
    tone: 'gold',
    to: '/train/opening',
  },
];

export function TrainHomePage() {
  const [progress, setProgress] = useState<TrainingProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    void listTrainingProgress().then((items) => {
      if (!alive) return;
      setProgress(items);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  const completedByKind = useMemo(() => {
    return progress.reduce<Record<string, number>>((acc, item) => {
      if (item.status === 'completed') acc[item.kind] = (acc[item.kind] ?? 0) + 1;
      return acc;
    }, {});
  }, [progress]);

  const totalCompleted = progress.filter((item) => item.status === 'completed').length;
  const totalItems = contentStats.tactics + contentStats.endgame + contentStats.opening;

  return (
    <div className="page train-page">
      <section className="page-heading">
        <h1>象棋训练</h1>
        <p className="muted">找一步杀、拆残棋定式、走开局主线。进度保存在这台设备上。</p>
      </section>

      <div className="training-grid training-grid-large">
        {kindCards.map((card) => {
          const Icon = card.icon;
          const count = contentStats[card.kind];
          const done = completedByKind[card.kind] ?? 0;
          return (
            <Link to={card.to} className={`training-card training-card-${card.tone}`} key={card.kind}>
              <div className="training-card-icon">
                <Icon size={24} aria-hidden="true" />
              </div>
              <div>
                <span className="training-kicker">{card.eyebrow}</span>
                <h2>{card.title}</h2>
                <p>{card.description}</p>
              </div>
              <div className="training-footer">
                <span>{card.detail}</span>
                <span className="training-progress-label">
                  {done}/{count}
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </div>
              <div className="training-progress">
                <span style={{ width: `${count ? Math.min(100, (done / count) * 100) : 0}%` }} />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="train-summary">
        <div className="panel train-progress-panel">
          <div className="section-heading compact">
            <div>
              <span className="eyebrow">总进度</span>
              <h2>{loading ? '读取中…' : `${totalCompleted} / ${totalItems} 项`}</h2>
            </div>
            <Layers size={22} className="muted-icon" aria-hidden="true" />
          </div>
          <div className="progress-track large">
            <span style={{ width: `${totalItems ? (totalCompleted / totalItems) * 100 : 0}%` }} />
          </div>
          <p className="muted small">完成一次独立解答或走完一条主线，就会记录在这里。</p>
        </div>

        <div className="panel train-note-panel">
          <div className="section-heading compact">
            <div>
              <span className="eyebrow">内容原则</span>
              <h2>少而能讲清</h2>
            </div>
            <ShieldCheck size={22} className="muted-icon" aria-hidden="true" />
          </div>
          <ul className="plain-list">
            <li><CheckCircle2 size={15} aria-hidden="true" /> 每题都经规则核校验合法性与终局</li>
            <li><CheckCircle2 size={15} aria-hidden="true" /> 残局演示验证了黑方全部应手</li>
            <li><CheckCircle2 size={15} aria-hidden="true" /> 开局主线由公开布局常识整理</li>
          </ul>
          <p className="source-line">
            首批内容：{tacticExercises.length} 道一步杀、{endgameLessons.length} 节残棋定式、
            {openingLessons.length} 套开局 · 原创编排，CC0-1.0
          </p>
        </div>
      </div>

      <section className="train-tip">
        <span className="tip-mark">练</span>
        <div>
          <strong>训练时先想，再看解释。</strong>
          <p>答错不会扣分；点提示或看答案会计入记录，但不会阻止你继续练。</p>
        </div>
      </section>
    </div>
  );
}
