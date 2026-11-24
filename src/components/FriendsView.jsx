import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { supabase } from '../lib/supabaseClient';
import {
  addFriend, resetFriendCode, removeFriend, fetchFriends, friendSummary, friendError, sendCheer,
  normalizeCode, inviteLink, takePendingCode, INVITE_PARAM,
} from '../lib/friends';
import { confirmDialog } from '../lib/dialog';
import { showToast } from '../lib/toast';
import { useAuth } from '../context/authContext';
import { plural } from '../lib/plural';
import { localDay } from '../lib/gameRules';
import { PHRASES, phraseText } from '../lib/phrases';
import Avatar from './ui/Avatar';
import LeagueCard from './LeagueCard';
import SquadCard from './SquadCard';
import { fetchSquad, inviteToSquad, SQUAD_MAX } from '../lib/squads';
import { IconFlame, IconFriends, IconSwords, IconTarget } from './Icons';
import { fetchDuels, startDuel, duelsByFriend } from '../lib/duels';
import {
  fetchChallenges, sendChallenge, acceptChallenge, declineChallenge, CHALLENGE_IDEAS, CHALLENGE_TITLE_MAX, CHALLENGE_BONUS_XP,
} from '../lib/challenges';
import { fetchDuoStatus, setDuoPartner, DUO_TARGET, DUO_BONUS_XP } from '../lib/duo';
import { fetchReferrals, REFERRAL_TARGET, REFERRAL_INVITER_XP, REFERRAL_INVITEE_XP } from '../lib/referrals';

const CARD = 'p-4 sm:p-5 rounded-2xl border border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.05)]';
const cardStyle = { background: 'rgb(var(--white) / 0.7)' };

// Экран «Друзья»: твой код, добавить друга, лента друзей.
// Друг видит только цифры: уровень, серию, дела за сегодня и опыт за неделю.
export default function FriendsView() {
  const user = useAppStore((s) => s.user);
  const isLocal = useAppStore((s) => s.isLocal);
  if (!user || isLocal) return <GuestNote />;
  return <Friends userId={user.id} />;
}

function GuestNote() {
  const { leaveDemo } = useAuth();
  return (
    <div className="flex-1 h-full overflow-y-auto p-3 sm:p-6">
      <div className={`${CARD} max-w-xl mx-auto text-center`} style={cardStyle}>
        <IconFriends className="w-10 h-10 mx-auto text-brand-500" />
        <h2 className="mt-3 text-lg font-bold text-gray-800">Друзья — только с аккаунтом</h2>
        <p className="mt-1 text-sm text-gray-500">
          В гостевом режиме всё хранится в этом браузере, и друзьям нечего показать.
          Создай аккаунт: всё, что сделано в демо, можно перенести.
        </p>
        <div className="mt-4 flex flex-col sm:flex-row gap-2 justify-center">
          <button type="button" onClick={() => leaveDemo('signup')}
            className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition-colors">
            Создать аккаунт
          </button>
          <button type="button" onClick={() => leaveDemo('signin')}
            className="px-4 py-2.5 rounded-xl bg-white text-gray-700 text-sm font-semibold border border-gray-200 hover:bg-gray-50 transition-colors">
            У меня есть аккаунт
          </button>
        </div>
      </div>
    </div>
  );
}

function Friends({ userId }) {
  const [params, setParams] = useSearchParams();
  const [myCode, setMyCode] = useState('');
  const [rows, setRows] = useState(null); // null — ещё грузим
  const [loadError, setLoadError] = useState('');
  const [code, setCode] = useState(() => normalizeCode(params.get(INVITE_PARAM)) || normalizeCode(takePendingCode()));
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [duels, setDuels] = useState([]);
  const [challenges, setChallenges] = useState([]);
  const [duo, setDuo] = useState(null);
  const [squad, setSquad] = useState(null);
  const [referrals, setReferrals] = useState(null);
  const completions = useAppStore((s) => s.completions);

  const reload = useCallback(async () => {
    try {
      setRows(await fetchFriends());
      setLoadError('');
    } catch (e) {
      setRows([]);
      setLoadError(friendError(e));
    }
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.from('profiles').select('friend_code').eq('id', userId).maybeSingle()
      .then(({ data }) => { if (alive) setMyCode(data?.friend_code || ''); });
    fetchFriends()
      .then((data) => { if (alive) { setRows(data); setLoadError(''); } })
      .catch((e) => { if (alive) { setRows([]); setLoadError(friendError(e)); } });
    // Дуэли — отдельно: если этот этап schema.sql ещё не применён, рейтинг всё равно работает.
    fetchDuels().then((data) => { if (alive) setDuels(data); }).catch(() => {});
    fetchChallenges().then((data) => { if (alive) setChallenges(data); }).catch(() => {});
    fetchDuoStatus().then((data) => { if (alive) setDuo(data); }).catch(() => {});
    fetchSquad().then((data) => { if (alive) setSquad(data); }).catch(() => {});
    // Пока этап «приглашения» не применён в базе, награды за приглашение просто не показываем.
    fetchReferrals().then((data) => { if (alive) setReferrals(data); }).catch(() => {});
    return () => { alive = false; };
  }, [userId]);

  // Ссылку-приглашение убираем из адреса, чтобы не добавлять повторно при обновлении.
  useEffect(() => {
    if (params.has(INVITE_PARAM)) setParams({}, { replace: true });
  }, [params, setParams]);

  const friends = useMemo(() => {
    const list = (rows || []).map((r) => friendSummary(r));
    const activity = new Map((rows || []).map((r) => [r.id, Array.isArray(r.activity) ? r.activity : []]));
    const byFriend = duelsByFriend(duels, userId, completions, activity);
    return list
      .map((f) => ({
        ...f,
        duel: byFriend.get(f.id) || null,
        // Мои испытания этому другу, которые ещё не закрыты отказом.
        sent: challenges.filter((c) => c.from_user === userId && c.to_user === f.id && c.status !== 'declined').slice(0, 2),
      }))
      .sort((a, b) => b.weekXp - a.weekXp);
  }, [rows, duels, challenges, userId, completions]);

  const names = useMemo(() => new Map((rows || []).map((r) => [r.id, r.name || 'Друг'])), [rows]);
  const incoming = challenges.filter((c) => c.to_user === userId && c.status === 'pending');
  const reloadChallenges = async () => setChallenges(await fetchChallenges());

  const challenge = async (f, title) => {
    try {
      await sendChallenge(f.id, title);
      await reloadChallenges();
      showToast({ message: `Испытание отправлено. ${f.name} увидит его при входе ⚔️` });
      return true;
    } catch (err) {
      showToast({ message: friendError(err) });
      return false;
    }
  };

  const answer = async (ch, accept) => {
    try {
      if (accept) {
        await acceptChallenge(ch, names.get(ch.from_user) || 'друга');
        showToast({ message: `Задача добавлена на сегодня. Сделаешь — +${CHALLENGE_BONUS_XP} XP бонус вам обоим` });
      } else {
        await declineChallenge(ch);
      }
      await reloadChallenges();
    } catch (err) {
      showToast({ message: friendError(err) });
    }
  };

  const pickPartner = async (f, on) => {
    try {
      await setDuoPartner(on ? f.id : null);
      const next = await fetchDuoStatus();
      setDuo(next);
      if (on) {
        showToast({ message: next.mutual
          ? `${f.name} теперь твой напарник. Парный квест уже на главной 🤝`
          : `Позвал ${f.name} в напарники. Квест начнётся, когда он выберет тебя` });
      }
    } catch (err) {
      showToast({ message: friendError(err) });
    }
  };

  const reloadSquad = async () => setSquad(await fetchSquad());

  const squadInvite = async (f) => {
    try {
      await inviteToSquad(f.id);
      await reloadSquad();
      showToast({ message: `Позвал ${f.name} в отряд. Он увидит приглашение у себя в «Друзьях»` });
    } catch (err) {
      showToast({ message: friendError(err) });
    }
  };

  const duel = async (f) => {
    try {
      await startDuel(f.id);
      setDuels(await fetchDuels());
      showToast({ message: `Дуэль с ${f.name} началась: у кого больше XP к воскресенью ⚔️` });
    } catch (err) {
      showToast({ message: friendError(err) });
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const clean = normalizeCode(code);
    if (!clean) { setAddError('Код из 6 символов, например K7M-2QX.'); return; }
    setAdding(true);
    setAddError('');
    try {
      const friend = await addFriend(clean);
      setCode('');
      showToast({ message: `${friend?.name || 'Друг'} теперь в друзьях 🤝` });
      await reload();
    } catch (err) {
      setAddError(friendError(err));
    } finally {
      setAdding(false);
    }
  };

  const remove = async (f) => {
    const ok = await confirmDialog({
      title: `Убрать ${f.name} из друзей?`,
      message: 'Вы перестанете видеть прогресс друг друга. Добавить снова можно по коду.',
      confirmText: 'Убрать',
      danger: true,
    });
    if (!ok) return;
    try {
      await removeFriend(f.id);
      setRows((prev) => (prev || []).filter((r) => r.id !== f.id));
    } catch (err) {
      showToast({ message: friendError(err) });
    }
  };

  const cheer = async (f, emoji = '🔥') => {
    const today = localDay();
    // Сразу показываем «отправлено»: ответа базы ждать не нужно, при ошибке вернём.
    const mark = (value) => setRows((prev) => (prev || []).map((r) => (r.id === f.id ? { ...r, cheered_on: value } : r)));
    const before = rows?.find((r) => r.id === f.id)?.cheered_on ?? null;
    mark(today);
    try {
      await sendCheer(f.id, today, emoji);
      showToast({ message: `${f.name} получит: ${emoji} ${phraseText(emoji)}` });
    } catch (err) {
      mark(before);
      showToast({ message: friendError(err) });
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto scroll-fade p-3 sm:p-6 custom-scrollbar">
      <div className="max-w-3xl mx-auto space-y-4 pb-6">
        {incoming.length > 0 && <IncomingChallenges list={incoming} names={names} onAnswer={answer} />}
        <LeagueCard className={CARD} style={cardStyle} />
        <SquadCard status={squad} userId={userId} onChange={reloadSquad} className={CARD} style={cardStyle} />
        <MyCode code={myCode} referrals={referrals} onReset={setMyCode} />

        <form onSubmit={submit} className={CARD} style={cardStyle}>
          <label htmlFor="friend-code" className="block text-sm font-semibold text-gray-700">Добавить друга</label>
          <p className="text-xs text-gray-500 mt-0.5">Попроси у друга его код или ссылку из этого раздела.</p>
          <div className="mt-3 flex gap-2">
            <input
              id="friend-code"
              value={code}
              onChange={(e) => { setCode(e.target.value.toUpperCase()); setAddError(''); }}
              placeholder="K7M-2QX"
              maxLength={9}
              autoComplete="off"
              spellCheck={false}
              className="flex-1 min-w-0 px-4 py-2.5 text-base font-mono tracking-widest uppercase bg-white/80 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-400"
            />
            <button
              type="submit"
              disabled={adding || !code.trim()}
              className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold shadow disabled:opacity-50 transition-opacity"
            >
              {adding ? 'Добавляю…' : 'Добавить'}
            </button>
          </div>
          {addError && <p className="mt-2 text-xs text-red-600" role="alert">{addError}</p>}
        </form>

        <section className={CARD} style={cardStyle} aria-label="Друзья">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-gray-700">Рейтинг недели</h2>
            <span className="text-[11px] text-gray-500">опыт с понедельника</span>
          </div>
          {loadError && <p className="mt-3 text-sm text-red-600">{loadError}</p>}
          {rows === null && <div className="mt-3 h-16 rounded-xl skeleton" aria-hidden="true" />}
          {rows && !friends.length && !loadError && (
            <p className="mt-3 text-sm text-gray-500">
              Пока никого. Отправь другу свою ссылку: вдвоём держать серию проще.
            </p>
          )}
          <ul className="mt-2 divide-y divide-gray-200/60">
            {friends.map((f, i) => <FriendRow key={f.id} f={f} place={i + 1} onRemove={() => remove(f)} onCheer={(emoji) => cheer(f, emoji)} onDuel={() => duel(f)} onChallenge={(title) => challenge(f, title)} duo={duo} onPartner={(on) => pickPartner(f, on)} squad={squad} onSquad={() => squadInvite(f)} />)}
          </ul>
        </section>

        <p className="text-[11px] text-gray-500 text-center px-4">
          Друзья видят твоё имя, аватарку, уровень, серию и сколько дел ты сделал. Названия задач не видит никто. Одну фразу («Красава» или другую из списка) можно отправить каждому другу раз в день.
        </p>
      </div>
    </div>
  );
}

function MyCode({ code, referrals, onReset }) {
  const link = code ? inviteLink(code) : '';
  // Ссылка ушла не тем людям или удалённый друг добавляется снова — меняем код.
  const reset = async () => {
    const ok = await confirmDialog({
      title: 'Сменить код друга?',
      message: 'Старый код и все отправленные ссылки перестанут работать. Те, кто уже в друзьях, останутся.',
      confirmText: 'Сменить',
    });
    if (!ok) return;
    try {
      onReset(await resetFriendCode());
      showToast({ message: 'Код обновлён' });
    } catch (err) {
      showToast({ message: friendError(err) });
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      showToast({ message: 'Ссылка скопирована' });
    } catch {
      showToast({ message: `Твой код: ${code}` });
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: 'Winfinity', text: 'Давай качаться вместе в Winfinity! Мой код друга:', url: link });
    } catch { /* закрыл окно — ничего страшного */ }
  };
  return (
    <section className={CARD} style={cardStyle} aria-label="Твой код">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-gray-500">Твой код друга</p>
          <p className="mt-0.5 text-3xl font-extrabold font-mono tracking-[0.15em] text-gray-800 select-all">
            {code || '···-···'}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={copy} disabled={!code}
            className="px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-gray-200 text-sm font-medium text-gray-700 disabled:opacity-50">
            Скопировать ссылку
          </button>
          {typeof navigator !== 'undefined' && navigator.share && (
            <button type="button" onClick={share} disabled={!code}
              className="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold shadow disabled:opacity-50">
              Поделиться
            </button>
          )}
        </div>
      </div>
      <button type="button" onClick={reset} disabled={!code}
        className="mt-2 text-xs font-medium text-gray-500 hover:text-gray-700 underline disabled:opacity-50">
        Сменить код
      </button>
      {referrals && <Referrals status={referrals} />}
    </section>
  );
}

// Награда за приглашение: условие и прогресс каждого приглашённого.
function Referrals({ status }) {
  const { invited, inviter } = status;
  return (
    <div className="mt-3 pt-3 border-t border-gray-200/70">
      <p className="text-xs text-gray-600">
        Друг пришёл по твоей ссылке и сделал первые {REFERRAL_TARGET} дела: тебе <b className="text-gray-800">+{REFERRAL_INVITER_XP} XP</b>, ему +{REFERRAL_INVITEE_XP} XP.
      </p>
      {inviter && inviter.deeds < REFERRAL_TARGET && (
        <p className="mt-1.5 text-xs font-medium text-brand-700">
          Тебя пригласил {inviter.name || 'друг'}. Сделай ещё {REFERRAL_TARGET - inviter.deeds} {plural(REFERRAL_TARGET - inviter.deeds, 'дело', 'дела', 'дел')}, и вам обоим бонус.
        </p>
      )}
      {invited.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {invited.map((f) => {
            const done = f.deeds >= REFERRAL_TARGET;
            return (
              <li key={f.id} className="flex items-center gap-2.5">
                <Avatar src={f.avatar} name={f.name} className="w-6 h-6 flex-shrink-0" textClassName="text-[10px]" />
                <span className="flex-1 min-w-0 truncate text-sm text-gray-700">{f.name || 'Друг'}</span>
                {done ? (
                  <span className="text-xs font-semibold text-emerald-700">+{REFERRAL_INVITER_XP} XP</span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs text-gray-500 tabular-nums" aria-label={`${f.deeds} из ${REFERRAL_TARGET} дел`}>
                    <span className="flex gap-0.5" aria-hidden="true">
                      {Array.from({ length: REFERRAL_TARGET }, (_, i) => (
                        <span key={i} className={`w-2 h-2 rounded-full ${i < f.deeds ? 'bg-brand-500' : 'bg-gray-300'}`} />
                      ))}
                    </span>
                    {f.deeds}/{REFERRAL_TARGET}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const MEDALS = ['🥇', '🥈', '🥉'];

function FriendRow({ f, place, onRemove, onCheer, onDuel, onChallenge, duo, onPartner, squad, onSquad }) {
  const [composing, setComposing] = useState(false);
  const [phrasing, setPhrasing] = useState(false);
  return (
    <li className="py-3 flex flex-wrap items-center gap-3">
      <span className="w-6 text-center text-sm font-bold text-gray-500 tabular-nums" aria-label={`Место ${place}`}>
        {f.weekXp > 0 && MEDALS[place - 1] ? MEDALS[place - 1] : place}
      </span>
      <div className="relative flex-shrink-0">
        <Avatar src={f.avatar} name={f.name} className="w-11 h-11" textClassName="text-sm" />
        <span className="absolute -bottom-1 -right-1 min-w-[1.25rem] h-5 px-1 rounded-full bg-amber-400 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
          {f.level}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-800 truncate">{f.name}</p>
        <p className="text-xs text-gray-500 flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-0.5 ${f.streak ? 'text-orange-600 font-medium' : ''}`}>
            <IconFlame className="w-3.5 h-3.5" />{f.streak} {plural(f.streak, 'день', 'дня', 'дней')}
          </span>
          <span>·</span>
          <span>{f.today ? `сегодня ${f.today} ${plural(f.today, 'дело', 'дела', 'дел')}` : 'сегодня пока ничего'}</span>
        </p>
        <DuoLine f={f} duo={duo} onPartner={onPartner} />
        <DuelLine duel={f.duel} />
        <SentChallenges list={f.sent} />
        {composing ? (
          <ChallengeForm onSend={async (t) => { if (await onChallenge(t)) setComposing(false); }} onCancel={() => setComposing(false)} />
        ) : (
          // Действия одной строкой, чтобы строка друга не разрасталась в столбик ссылок.
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
            {duo && duo.partner !== f.id && !(duo.chosen_by || []).includes(f.id) && (
              <ActionLink icon={IconFriends} onClick={() => onPartner(true)} title="Парный квест: каждый день по 3 дела, +30 XP обоим">Напарник</ActionLink>
            )}
            {!f.duel?.current && (
              <ActionLink icon={IconSwords} onClick={onDuel} title="Кто наберёт больше XP до воскресенья">Дуэль недели</ActionLink>
            )}
            <ActionLink icon={IconTarget} onClick={() => setComposing(true)} title="Дай другу задание на сегодня">Испытание</ActionLink>
            <SquadAction f={f} squad={squad} onSquad={onSquad} />
          </div>
        )}
      </div>
      <div className="text-right flex-shrink-0 flex flex-col items-end gap-1">
        <p className="text-sm font-bold text-gray-800 tabular-nums">{f.weekXp} XP</p>
        <div className="inline-flex">
          <button
            type="button"
            onClick={() => onCheer('🔥')}
            disabled={f.cheeredToday}
            aria-label={f.cheeredToday ? `${f.name} уже получил фразу сегодня` : `Подбодрить ${f.name}`}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-colors ${
              f.cheeredToday ? 'rounded-lg bg-orange-100/70 text-orange-500' : 'rounded-l-lg bg-orange-500 text-white hover:bg-orange-600 active:scale-95'
            }`}
          >
            <IconFlame className="w-3.5 h-3.5" />{f.cheeredToday ? 'Отправлено' : 'Красава'}
          </button>
          {!f.cheeredToday && (
            <button
              type="button"
              onClick={() => setPhrasing((v) => !v)}
              aria-expanded={phrasing}
              aria-label="Выбрать другую фразу"
              title="Другие фразы"
              className="px-1.5 rounded-r-lg bg-orange-500 text-white hover:bg-orange-600 border-l border-orange-400/70"
            >
              <svg className={`w-3 h-3 transition-transform ${phrasing ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" /></svg>
            </button>
          )}
        </div>
        <button type="button" onClick={onRemove} className="text-[11px] text-gray-500 hover:text-red-600">
          убрать
        </button>
      </div>
        {phrasing && !f.cheeredToday && (
          <div className="basis-full -mt-1 flex flex-wrap gap-1 sm:pl-[5.75rem]" role="group" aria-label={`Фраза для ${f.name}`}>
            {PHRASES.map((p) => (
              <button key={p.emoji} type="button" onClick={() => { setPhrasing(false); onCheer(p.emoji); }}
                className="px-2 py-1 rounded-lg bg-orange-50/90 hover:bg-orange-100 text-[11px] font-medium text-orange-800">
                {p.emoji} {p.text}
              </button>
            ))}
          </div>
        )}
    </li>
  );
}

// Строка дуэли под другом: идёт ли бой, счёт и общий итог прошлых дуэлей.
function DuelLine({ duel }) {
  const cur = duel?.current;
  const past = duel ? duel.wins + duel.losses + duel.draws : 0;
  const record = past ? ` · побед ${duel.wins} из ${past}` : '';
  if (!cur) return null;
  const tone = cur.lead === 'me' ? 'text-emerald-700 bg-emerald-50/80' : cur.lead === 'them' ? 'text-red-600 bg-red-50/80' : 'text-gray-600 bg-gray-100/80';
  const state = cur.lead === 'me' ? 'ведёшь' : cur.lead === 'them' ? 'догоняй' : 'ничья';
  return (
    <p className={`mt-1 w-fit max-w-full flex flex-wrap items-center gap-x-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${tone}`}>
      <IconSwords className="w-3.5 h-3.5 flex-shrink-0" />
      <span className="tabular-nums whitespace-nowrap">ты {cur.me} : {cur.them}</span>
      <span className="whitespace-nowrap">· {state}</span>
      <span className="whitespace-nowrap">· {cur.finished ? 'итог' : `ещё ${cur.daysLeft} ${plural(cur.daysLeft, 'день', 'дня', 'дней')}`}{record}</span>
    </p>
  );
}

// Напарник для парного квеста дня. duo === null — этот этап schema.sql не применён, строку не показываем.
function DuoLine({ f, duo, onPartner }) {
  if (!duo) return null;
  const mine = duo.partner === f.id;
  const callsMe = (duo.chosen_by || []).includes(f.id);
  const link = 'mt-1 flex items-center gap-1 text-left text-[11px] font-medium';
  if (mine && duo.mutual) {
    return (
      <p className={`${link} text-sky-700`} title={`Парный квест: каждый день по ${DUO_TARGET} дела, +${DUO_BONUS_XP} XP обоим`}>
        <IconFriends className="w-3.5 h-3.5" />Твой напарник
        <button type="button" onClick={() => onPartner(false)} className="ml-1 font-normal text-gray-500 hover:text-red-600">убрать</button>
      </p>
    );
  }
  if (mine) {
    return (
      <p className={`${link} text-gray-500`}>
        <IconFriends className="w-3.5 h-3.5" />Позвал в напарники, ждём ответа
        <button type="button" onClick={() => onPartner(false)} className="ml-1 font-normal hover:text-red-600">отменить</button>
      </p>
    );
  }
  if (callsMe) {
    return (
      <button type="button" onClick={() => onPartner(true)}
        className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-100/80 text-[11px] font-semibold text-sky-700 hover:bg-sky-200/80">
        <IconFriends className="w-3.5 h-3.5" />Зовёт в напарники · Принять
      </button>
    );
  }
  return null;
}

// «В отряд»: только если у меня есть отряд с местом, а друг ещё не в нём и не позван.
function SquadAction({ f, squad, onSquad }) {
  if (!squad?.squad) return null;
  if (squad.members.some((m) => m.id === f.id)) return null;
  if (squad.invited.includes(f.id)) return <span className="text-[11px] text-gray-500">позван в отряд</span>;
  if (squad.members.length >= SQUAD_MAX) return null;
  return <ActionLink icon={IconFriends} onClick={onSquad} title="Позвать в твой отряд">В отряд</ActionLink>;
}

function ActionLink({ icon, onClick, title, children }) {
  const Glyph = icon;
  return (
    <button type="button" onClick={onClick} title={title}
      className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:text-brand-800">
      <Glyph className="w-3.5 h-3.5" />{children}
    </button>
  );
}

const STATUS_TEXT = { pending: 'ждёт ответа', accepted: 'принято, в деле', done: 'выполнено ✓' };

function SentChallenges({ list }) {
  if (!list?.length) return null;
  return list.map((c) => (
    <p key={c.id} className="mt-1 text-[11px] text-gray-500 truncate">
      Испытание «{c.title}»: <span className={c.status === 'done' ? 'text-emerald-700 font-medium' : ''}>{STATUS_TEXT[c.status]}</span>
    </p>
  ));
}

// Форма испытания прямо в строке друга: своё задание или одна из идей.
function ChallengeForm({ onSend, onCancel }) {
  const [title, setTitle] = useState('');
  const [sending, setSending] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setSending(true);
    await onSend(clean);
    setSending(false);
  };
  return (
    <form onSubmit={submit} className="mt-2 space-y-2">
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={CHALLENGE_TITLE_MAX}
          placeholder="Что сделать сегодня?"
          aria-label="Испытание"
          className="w-full sm:w-auto sm:flex-1 min-w-0 px-3 py-1.5 text-base sm:text-sm bg-white/80 border border-gray-200 rounded-lg focus:outline-none focus:border-brand-400"
        />
        <button type="submit" disabled={sending || !title.trim()}
          className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold disabled:opacity-50">
          {sending ? '…' : 'Отправить'}
        </button>
        <button type="button" onClick={onCancel} className="px-2 text-xs text-gray-500 hover:text-gray-700">Отмена</button>
      </div>
      <div className="flex flex-wrap gap-1">
        {CHALLENGE_IDEAS.map((idea) => (
          <button key={idea} type="button" onClick={() => setTitle(idea)}
            className="px-2 py-0.5 rounded-md bg-gray-100/80 hover:bg-gray-200/80 text-[11px] text-gray-600">
            {idea}
          </button>
        ))}
      </div>
    </form>
  );
}

// Испытания мне: принять (появится задача на сегодня) или отказаться.
function IncomingChallenges({ list, names, onAnswer }) {
  return (
    <section className={CARD} style={cardStyle} aria-label="Испытания тебе">
      <h2 className="text-sm font-semibold text-gray-700">Тебе бросили испытание</h2>
      <p className="text-xs text-gray-500 mt-0.5">Примешь — задача появится на сегодня. Сделаешь — +{CHALLENGE_BONUS_XP} XP тебе и другу.</p>
      <ul className="mt-2 divide-y divide-gray-200/60">
        {list.map((ch) => (
          <li key={ch.id} className="py-2.5 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-800 break-words">{ch.title}</p>
              <p className="text-xs text-gray-500">от {names.get(ch.from_user) || 'друга'}</p>
            </div>
            <button type="button" onClick={() => onAnswer(ch, false)} className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1.5">
              Не сейчас
            </button>
            <button type="button" onClick={() => onAnswer(ch, true)}
              className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold shadow">
              Принять
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
