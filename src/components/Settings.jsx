import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { resetUserData, deleteAccount } from '../lib/resetData';
import { supabase } from '../lib/supabaseClient';
import { uploadImage, removeOwnImage, MAX_UPLOAD_BYTES, IMAGE_ACCEPT, isAllowedImage } from '../lib/imageUpload';
import { DEFAULT_BACKGROUND, GRADIENT_BACKGROUND, useAppStore } from '../store/useAppStore';
import Mascot, { MASCOT_NAME } from './onboarding/Mascot';
import Avatar from './ui/Avatar';
import { STARTER_AVATARS, REWARD_AVATARS } from '../data/avatars';
import AvatarChoice from './settings/AvatarChoice';
import AvatarPromptCard from './settings/AvatarPromptCard';
import RemindersCard from './settings/RemindersCard';
import { ACCENTS, THEMES, STYLES, LIQUID_QUALITIES, getAccent, setAccent, getTheme, setTheme, getStyle, setStyle, getLiquidQuality, setLiquidQuality } from '../lib/appearance';
import { alertDialog, confirmDialog } from '../lib/dialog';

// У аккаунта картинки уходят файлами в Storage (см. imageUpload.js).
// У гостя (или если Storage недоступен) — хранятся в профиле как data URL,
// поэтому там размер ограничен: иначе огромная строка грузится при каждом входе.
const MAX_AVATAR_BYTES = 512 * 1024;
const MAX_BACKGROUND_BYTES = 2 * 1024 * 1024;

// Читает картинку из <input type="file"> с проверкой типа и размера.
const readImageFile = (file, maxBytes, onLoad) => {
    if (!file) return;
    if (!isAllowedImage(file)) {
        alertDialog({ title: 'Этот файл не подойдёт', message: 'Нужна картинка JPG, PNG, WebP или GIF.' });
        return;
    }
    if (file.size > maxBytes) {
        alertDialog({ title: 'Файл слишком большой', message: `Максимум ${Math.round(maxBytes / 1024)} КБ.` });
        return;
    }
    const reader = new FileReader();
    reader.onloadend = () => onLoad(reader.result);
    reader.readAsDataURL(file);
};

// Табы настроек: адрес /settings?tab=look открывает сразу нужный.
const TABS = [
    { id: 'profile', label: 'Профиль' },
    { id: 'look', label: 'Оформление' },
    { id: 'account', label: 'Аккаунт' },
];

const CARD = 'p-5 sm:p-7 rounded-3xl bg-white/75 border border-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.08)]';
const H3 = 'text-base font-semibold text-gray-800 mb-4';

// Скачать свои данные одним JSON-файлом.
function downloadJSON(filename, data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

// Строка «опасного» действия: описание слева, спокойная кнопка справа.
function DangerRow({ title, text, action, onClick }) {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 py-4 first:pt-0 last:pb-0">
            <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800">{title}</p>
                <p className="text-sm text-gray-500 mt-0.5">{text}</p>
            </div>
            <button
                type="button"
                onClick={onClick}
                className="self-start sm:self-auto flex-shrink-0 px-4 py-2 rounded-xl text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 transition-colors"
            >
                {action}
            </button>
        </div>
    );
}

const Settings = ({

    userStats,
    userName,
    setUserName,
    userEmail,
    backgroundImage,
    setBackgroundImage,
    userAvatar,
    setUserAvatar
}) => {
    const { user, leaveDemo, signOut } = useAuth();
    const [accent, setAccentState] = useState(getAccent);
    const pickAccent = (id) => { setAccent(id); setAccentState(id); };
    const [style, setStyleState] = useState(getStyle);
    const pickStyle = (id) => { setStyle(id); setStyleState(id); };
    const [liquidQuality, setLiquidQualityState] = useState(getLiquidQuality);
    const pickLiquidQuality = (id) => { setLiquidQuality(id); setLiquidQualityState(id); };
    const [theme, setThemeState] = useState(getTheme);
    const pickTheme = (id) => { setTheme(id); setThemeState(id); };
    const restartOnboarding = useAppStore((s) => s.restartOnboarding);
    const [params, setParams] = useSearchParams();
    const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'profile';
    const openTab = (id) => setParams(id === 'profile' ? {} : { tab: id }, { replace: true });

    const exportData = () => {
        const st = useAppStore.getState();
        downloadJSON(`winfinity-${new Date().toISOString().slice(0, 10)}.json`, {
            exportedAt: new Date().toISOString(),
            profile: { name: st.userName, totalXP: st.totalXP },
            tasks: st.tasks, goals: st.goals, folders: st.folders,
            completions: st.completions, moods: st.moods, notes: st.notes, achievements: st.achievements,
        });
    };
    // Черновик имени: пока поле не трогали, показываем имя из профиля
    // (при прямом заходе на /settings профиль может догрузиться позже).
    const [nameDraft, setNameDraft] = useState(null);
    const profileName = nameDraft ?? (userName || userStats?.name || '');
    const [savedNotice, setSavedNotice] = useState(false);
    const savedTimer = useRef(null);
    useEffect(() => () => clearTimeout(savedTimer.current), []);
    const [bgUrlError, setBgUrlError] = useState('');
    // Локальный state для URL-инпута — не обновляем глобальный фон на каждую клавишу
    // В поле — только ссылка. Загруженный файл (data:, Storage) сюда не подставляем,
    // а null пока профиль грузится превращаем в пустую строку: поле всегда управляемое.
    const [bgUrlInput, setBgUrlInput] = useState(() => (/^https?:\/\//.test(backgroundImage ?? '') ? backgroundImage : ''));
    // Только https: обычный http и прочие схемы (javascript: и т. п.) браузер всё равно не покажет.
    const applyBgUrl = () => {
        const url = bgUrlInput.trim();
        if (!url || url === backgroundImage) { setBgUrlError(''); return; }
        let ok = false;
        try { ok = new URL(url).protocol === 'https:'; } catch { ok = false; }
        if (!ok) { setBgUrlError('Нужна ссылка, которая начинается с https://'); return; }
        setBgUrlError('');
        pickBackground(url);
    };

    // Стартовые аватарки доступны сразу, наградные — с нужного уровня (data/avatars.js).
    const level = userStats?.level || 1;
    const unlockedRewards = REWARD_AVATARS.filter((a) => a.level <= level).length;
    const nextReward = REWARD_AVATARS.find((a) => a.level > level);

    const canUseStorage = Boolean(supabase && user && !user.isDemo);

    // Сменили картинку на готовую или убрали — свой старый файл в Storage больше не нужен.
    const pickAvatar = (value) => {
        const previous = userAvatar;
        setUserAvatar(value);
        if (canUseStorage && previous !== value) removeOwnImage(previous, user.id);
    };
    const pickBackground = (value) => {
        const previous = backgroundImage;
        setBackgroundImage(value);
        if (canUseStorage && previous !== value) removeOwnImage(previous, user.id);
    };
    const [uploading, setUploading] = useState(false);

    // Сначала пробуем Storage, при ошибке — старый способ (картинка в профиле).
    const handleImage = async (file, kind, maxInlineBytes, previous, apply) => {
        if (!file) return;
        if (!isAllowedImage(file)) {
            alertDialog({ title: 'Этот файл не подойдёт', message: 'Нужна картинка JPG, PNG, WebP или GIF.' });
            return;
        }
        if (canUseStorage) {
            if (file.size > MAX_UPLOAD_BYTES) {
                alertDialog({ title: 'Файл слишком большой', message: `Максимум ${MAX_UPLOAD_BYTES / 1024 / 1024} МБ.` });
                return;
            }
            setUploading(true);
            try {
                apply(await uploadImage(file, user.id, kind));
                removeOwnImage(previous, user.id);
                return;
            } catch (err) {
                console.warn('Storage недоступен, сохраняю картинку в профиле:', err);
            } finally {
                setUploading(false);
            }
        }
        readImageFile(file, maxInlineBytes, apply);
    };

    const handleImageUpload = (e) => {
        handleImage(e.target.files[0], 'background', MAX_BACKGROUND_BYTES, backgroundImage, setBackgroundImage);
        e.target.value = '';
    };
    // Перетаскивание файла на поле загрузки фона (подпись это обещала, а обработчика не было).
    const [dragOver, setDragOver] = useState(false);
    const dropHandlers = {
        onDragOver: (e) => { e.preventDefault(); setDragOver(true); },
        onDragLeave: () => setDragOver(false),
        onDrop: (e) => {
            e.preventDefault();
            setDragOver(false);
            if (uploading) return;
            handleImage(e.dataTransfer.files?.[0], 'background', MAX_BACKGROUND_BYTES, backgroundImage, setBackgroundImage);
        },
    };

    const handleAvatarUpload = (e) => {
        handleImage(e.target.files[0], 'avatar', MAX_AVATAR_BYTES, userAvatar, setUserAvatar);
        e.target.value = '';
    };

    const handleResetAll = async () => {
        const ok = await confirmDialog({
            title: 'Сбросить весь прогресс?',
            message: 'Задачи, цели, опыт и история удалятся навсегда. Отменить это нельзя.',
            confirmText: 'Сбросить',
            danger: true,
        });
        if (!ok) return;
        try {
            await resetUserData(user);
            window.location.reload();
        } catch (err) {
            alertDialog({ title: 'Не удалось удалить данные', message: err.message });
        }
    };

    const handleDeleteAccount = async () => {
        const ok = await confirmDialog({
            title: 'Удалить аккаунт?',
            message: 'Аккаунт и все данные удалятся навсегда. Чтобы подтвердить, впиши слово УДАЛИТЬ.',
            confirmText: 'Удалить навсегда',
            requireText: 'УДАЛИТЬ',
            danger: true,
        });
        if (!ok) return;
        try {
            await deleteAccount(user);
            window.location.assign('/');
        } catch (err) {
            alertDialog({ title: 'Не удалось удалить аккаунт', message: err.message });
        }
    };

    const handleSaveProfile = () => {
        const name = profileName.trim();
        if (!name) return; // пустое имя не сохраняем, кнопка тоже неактивна
        setUserName?.(name);
        setNameDraft(null);
        setSavedNotice(true);
        clearTimeout(savedTimer.current);
        savedTimer.current = setTimeout(() => setSavedNotice(false), 3000);
    };

    const presetBackgrounds = [
        { id: 0, url: DEFAULT_BACKGROUND, thumb: '/bg/marble-thumb-v1.webp', name: 'Мрамор' },
        { id: 1, url: '/bg/bg_1.jpg', name: 'Космос 1' },
        { id: 2, url: '/bg/bg_2.jpg', name: 'Космос 2' },
        { id: 3, url: '/bg/bg_4.jpg', name: 'Космос 3' },
        { id: 4, url: GRADIENT_BACKGROUND, name: 'Градиент' },
    ];


    return (
        <div className="flex-1 flex flex-col p-3 sm:p-6 overflow-y-auto scroll-fade custom-scrollbar">
            <div className="max-w-3xl mx-auto w-full space-y-4 sm:space-y-5">

                <div className="flex p-1 rounded-2xl bg-white/60 border border-white/70 shadow-sm" role="tablist" aria-label="Разделы настроек">
                    {TABS.map((t) => (
                        <button type="button"
                            key={t.id}
                            role="tab"
                            aria-selected={tab === t.id}
                            onClick={() => openTab(t.id)}
                            className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${tab === t.id ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {tab === 'profile' && (
                    <section className={CARD} aria-label="Профиль">
                    {/* Avatar Upload Section */}
                    <div className="mb-6 pb-6 border-b border-gray-100">
                        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 text-center sm:text-left">
                            {/* Current Avatar */}
                            <div className="flex-shrink-0">
                                <div className="relative group" style={{ width: '112px', height: '112px' }}>
                                    <Avatar src={userAvatar} name={profileName} className="w-full h-full border-4 border-white shadow-lg" textClassName="text-4xl" />
                                    {/* Hover overlay */}
                                    <label
                                        className="absolute top-0 left-0 w-full h-full rounded-full flex items-end justify-end mouse:items-center mouse:justify-center mouse:bg-black/50 mouse:opacity-0 mouse:group-hover:opacity-100 transition-opacity cursor-pointer"
                                        style={{ width: '112px', height: '112px' }}
                                    >
                                        <svg className="w-9 h-9 p-2 rounded-full bg-gray-900/70 mouse:bg-transparent mouse:w-8 mouse:h-8 mouse:p-0 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                        <input
                                            type="file"
                                            accept={IMAGE_ACCEPT}
                                            onChange={handleAvatarUpload}
                                            disabled={uploading}
                                            className="hidden"
                                        />
                                    </label>
                                </div>
                                <div className="mt-3 text-center" style={{ width: '112px' }}>
                                    <p className="text-xs font-medium text-gray-700 mb-1">Фото профиля</p>
                                    <p className="text-xs text-gray-500 mb-2">Нажми, чтобы сменить</p>
                                    {userAvatar && (
                                        <button type="button"
                                            onClick={() => pickAvatar(null)}
                                            className="text-xs text-red-500 hover:text-red-600 transition-colors"
                                        >
                                            Удалить
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Preset Avatars Gallery */}
                            <div className="flex-1">
                                <label className="text-sm font-medium text-gray-600 block mb-3">
                                    Или выбери готовую
                                </label>
                                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
                                    {STARTER_AVATARS.map((avatar, index) => (
                                        <AvatarChoice key={avatar} src={avatar} alt={`Аватарка ${index + 1}`} index={index}
                                            selected={userAvatar === avatar} onPick={() => pickAvatar(avatar)} />
                                    ))}
                                </div>

                                {/* Награды за уровни */}
                                <div className="flex items-baseline justify-between gap-2 mt-5 mb-3">
                                    <span className="text-sm font-medium text-gray-600">🏆 Награды за уровни</span>
                                    <span className="text-xs text-gray-500">
                                        Открыто {unlockedRewards} из {REWARD_AVATARS.length}
                                        {nextReward && ` · следующая на ур. ${nextReward.level}`}
                                    </span>
                                </div>
                                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
                                    {REWARD_AVATARS.map((a, index) => (
                                        <AvatarChoice key={a.src} src={a.src} alt={a.name} index={index}
                                            selected={userAvatar === a.src} onPick={() => pickAvatar(a.src)}
                                            lockedLevel={a.level > level ? a.level : null} />
                                    ))}
                                </div>
                            </div>
                        </div>
                        <AvatarPromptCard />
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-2" htmlFor="profile-name">Имя</label>
                            <div className="flex gap-2">
                                <input
                                    id="profile-name"
                                    type="text"
                                    className="flex-1 min-w-0 px-4 py-3 text-base bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-400 focus:bg-white transition-all placeholder:text-gray-400"
                                    value={profileName}
                                    onChange={(e) => setNameDraft(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSaveProfile()}
                                    placeholder="Твоё имя"
                                    maxLength={50}
                                />
                                <button type="button"
                                    onClick={handleSaveProfile}
                                    disabled={!profileName.trim()}
                                    className="px-5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-gray-200 disabled:text-gray-400 text-white font-semibold text-sm transition-colors"
                                >
                                    {savedNotice ? 'Сохранено' : 'Сохранить'}
                                </button>
                            </div>
                        </div>
                    </div>
                    </section>
                )}

                {tab === 'look' && (
                    <>
                        <section className={CARD} aria-label="Тема и цвет">
                    <h3 className={H3}>Стиль</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8 max-w-xl" role="radiogroup" aria-label="Стиль">
                        {STYLES.map((st) => (
                            <button type="button"
                                key={st.id}
                                role="radio"
                                aria-checked={style === st.id}
                                onClick={() => pickStyle(st.id)}
                                className={`p-3 rounded-2xl border-2 text-left transition-colors ${style === st.id ? 'border-brand-500' : 'border-transparent'}`}
                            >
                                <StylePreview id={st.id} />
                                <span className="mt-2 block text-sm font-semibold text-gray-800">{st.label}</span>
                                <span className="block text-[11px] text-gray-500">{STYLE_HINTS[st.id]}</span>
                            </button>
                        ))}
                    </div>

                    {style === 'liquid' && (
                        <>
                            <h3 className={H3}>Качество стекла</h3>
                            <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-gray-100 mb-2" role="radiogroup" aria-label="Качество стекла">
                                {LIQUID_QUALITIES.map((q) => (
                                    <button type="button"
                                        key={q.id}
                                        role="radio"
                                        aria-checked={liquidQuality === q.id}
                                        onClick={() => pickLiquidQuality(q.id)}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${liquidQuality === q.id ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        {q.label}
                                    </button>
                                ))}
                            </div>
                            <p className="text-[11px] text-gray-500 mb-8">«Максимум» добавляет настоящий изгиб фона на табах и поиске (только Chrome и Edge на компьютере). Если тормозит, оставь «Быстро».</p>
                        </>
                    )}

                    <h3 className={H3}>Тема</h3>
                    <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-gray-100 mb-8" role="radiogroup" aria-label="Тема">
                        {THEMES.map((t) => (
                            <button type="button"
                                key={t.id}
                                role="radio"
                                aria-checked={theme === t.id}
                                onClick={() => pickTheme(t.id)}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${theme === t.id ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    <h3 className={H3}>Цвет акцента</h3>
                    <div className="flex flex-wrap gap-2 mb-2" role="radiogroup" aria-label="Цвет акцента">
                        {ACCENTS.map((a) => (
                            <button type="button"
                                key={a.id}
                                role="radio"
                                aria-checked={accent === a.id}
                                onClick={() => pickAccent(a.id)}
                                className={`flex items-center gap-2 pl-2 pr-4 py-2 rounded-xl border-2 text-sm font-medium transition-colors ${accent === a.id ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}
                            >
                                <span className="w-6 h-6 rounded-lg" style={{ background: a.swatch }} aria-hidden="true" />
                                {a.label}
                            </button>
                        ))}
                    </div>
                    <p className="text-[11px] text-gray-500 mb-0">Тема и цвет запоминаются на этом устройстве.</p>

                        </section>
                        {style === 'neu' ? (
                        <section className={CARD} aria-label="Фон приложения">
                            <h3 className={H3}>Фон приложения</h3>
                            <p className="text-sm text-gray-600">В неоморфизме фон всегда ровный, картинка под пластиком теряется. Свой фон вернётся, если включить «Стекло».</p>
                        </section>
                        ) : (
                        <section className={CARD} aria-label="Фон приложения">
                            <h3 className={H3}>Фон приложения</h3>
                    {/* Upload Custom Image */}
                    <div className="mb-6">
                        <label className="text-sm font-medium text-gray-600 block mb-3">
                            {uploading ? 'Загружаю картинку…' : 'Загрузить свою картинку'}
                        </label>
                        <div className="relative">
                            <input
                                type="file"
                                accept={IMAGE_ACCEPT}
                                onChange={handleImageUpload}
                                disabled={uploading}
                                id="bg-upload"
                                className="hidden"
                            />
                            <label
                                htmlFor="bg-upload"
                                {...dropHandlers}
                                className={`flex items-center justify-center gap-3 w-full py-4 px-4 border-2 border-dashed hover:border-brand-400 rounded-xl cursor-pointer transition-all group ${dragOver ? 'bg-brand-50 border-brand-400' : 'bg-gray-50 border-gray-300'}`}
                            >
                                <svg className="w-6 h-6 text-gray-400 group-hover:text-brand-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                </svg>
                                <span className="text-sm text-gray-600 group-hover:text-brand-600 font-medium">
                                    Выбери файл или перетащи сюда
                                </span>
                            </label>
                        </div>
                    </div>

                    {/* Preset Backgrounds */}
                    <div className="mb-6">
                        <label className="text-sm font-medium text-gray-600 block mb-3">
                            Готовые фоны
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
                            {presetBackgrounds.map(bg => (
                                <button type="button"
                                    key={bg.id}
                                    className={`aspect-video rounded-xl overflow-hidden border-2 transition-all ${backgroundImage === bg.url
                                        ? 'border-brand-400 shadow-lg shadow-brand-200'
                                        : 'border-gray-200 hover:border-brand-300'
                                        }`}
                                    onClick={() => pickBackground(bg.url)}
                                >
                                    <img
                                        src={bg.thumb || bg.url}
                                        alt={bg.name}
                                        loading="lazy"
                                        className="w-full h-full object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* URL Input */}
                    <div>
                        <label className="text-sm font-medium text-gray-600 block mb-3">
                            Или вставь ссылку на картинку
                        </label>
                        <input
                            type="text"
                            className="w-full px-4 py-3 text-base bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-300 focus:bg-white transition-all placeholder:text-gray-400"
                            placeholder="https://example.com/image.jpg"
                            value={bgUrlInput}
                            onChange={(e) => { setBgUrlInput(e.target.value); setBgUrlError(''); }}
                            onBlur={applyBgUrl}
                            onKeyDown={(e) => e.key === 'Enter' && applyBgUrl()}
                            aria-invalid={Boolean(bgUrlError)}
                            aria-describedby={bgUrlError ? 'bg-url-error' : undefined}
                        />
                        {bgUrlError && <p id="bg-url-error" className="mt-2 text-sm text-red-600">{bgUrlError}</p>}
                    </div>
                                        </section>
                        )}
                    </>
                )}

                {tab === 'account' && (
                    <>
                        <section className={CARD} aria-label="Аккаунт">
                            <h3 className={H3}>Аккаунт</h3>
                            {user?.isDemo ? (
                                <div className="p-4 rounded-xl bg-brand-50 border border-brand-100">
                                    <p className="text-sm text-gray-700">Ты в демо-режиме: всё хранится только в этом браузере.</p>
                                    {supabase && (
                                        <button type="button"
                                            onClick={() => leaveDemo('signup')}
                                            className="mt-3 px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition-colors"
                                        >
                                            Создать аккаунт
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                                    <dt className="text-gray-500">Почта</dt>
                                    <dd className="text-gray-800 font-medium break-all">{userEmail}</dd>
                                    <dt className="text-gray-500">Уровень</dt>
                                    <dd className="text-gray-800 font-medium">{userStats?.level || 1} · {userStats?.xp ?? 0} XP · {userStats?.title}</dd>
                                </dl>
                            )}
                            {!user?.isDemo && (
                                // Выход был только в маленьком красном кружке в углу окна.
                                <button type="button"
                                    onClick={() => confirmDialog({ title: 'Выйти из аккаунта?', confirmText: 'Выйти' }).then((ok) => ok && signOut())}
                                    className="mt-4 px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 transition-colors">
                                    Выйти из аккаунта
                                </button>
                            )}
                        </section>

                        <RemindersCard className={CARD} h3={H3} />

                        <section className={CARD} aria-label="Данные и помощь">
                            <h3 className={H3}>Данные и помощь</h3>
                            <div className="divide-y divide-gray-200/70">
                                <div className="flex flex-col sm:flex-row sm:items-center gap-3 pb-4">
                                    <Mascot mood="hint" className="w-10 h-10 flex-shrink-0 hidden sm:block" />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-gray-800">Гид по приложению</p>
                                        <p className="text-sm text-gray-500 mt-0.5">{MASCOT_NAME} ещё раз покажет, что где лежит.</p>
                                    </div>
                                    <button type="button" onClick={restartOnboarding}
                                        className="self-start sm:self-auto px-4 py-2 rounded-xl text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition-colors">
                                        Пройти гид
                                    </button>
                                </div>
                                <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-4">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-gray-800">Скачать мои данные</p>
                                        <p className="text-sm text-gray-500 mt-0.5">Задачи, привычки, настроение и заметки одним файлом JSON.</p>
                                    </div>
                                    <button type="button" onClick={exportData}
                                        className="self-start sm:self-auto px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 transition-colors">
                                        Скачать
                                    </button>
                                </div>
                            </div>
                        </section>

                        <section className={CARD} aria-label="Удаление">
                            <h3 className={H3}>Удаление</h3>
                            <div className="divide-y divide-gray-200/70">
                                <DangerRow
                                    title="Сбросить прогресс"
                                    text="Удалятся задачи, цели, привычки, идеи, опыт и фото профиля. Аккаунт останется."
                                    action="Сбросить"
                                    onClick={handleResetAll}
                                />
                                {!user?.isDemo && (
                                    <DangerRow
                                        title="Удалить аккаунт"
                                        text="Вход, все данные и картинки. Восстановить будет нельзя."
                                        action="Удалить аккаунт"
                                        onClick={handleDeleteAccount}
                                    />
                                )}
                            </div>
                        </section>
                    </>
                )}
            </div>
        </div>
    );
};

export default Settings;

// Мини-превью стиля в настройках: как выглядит карточка с кнопкой.
// Подпись под карточкой стиля.
const STYLE_HINTS = {
    glass: 'Прозрачные панели на картинке',
    neu: 'Мягкий пластик на ровном фоне',
    liquid: 'Края карточек гнут фон, как толстое стекло',
};

function StylePreview({ id }) {
    if (id === 'liquid') {
        return (
            <div className="neu-skip h-20 rounded-xl flex items-center justify-center gap-3 bg-cover bg-center" style={{ backgroundImage: 'url(/bg/marble-thumb-v1.webp)' }} aria-hidden="true">
                <span className="w-14 h-9 rounded-xl" style={{ background: 'rgb(255 255 255 / 0.18)', backdropFilter: 'blur(2px)', boxShadow: 'inset 0 1.5px 0 rgb(255 255 255 / 0.9), inset 1.5px 0 0 rgb(255 90 140 / 0.45), inset -1.5px 0 0 rgb(80 200 255 / 0.5), 0 4px 10px rgb(15 23 42 / 0.18)' }} />
                <span className="w-9 h-9 rounded-full" style={{ background: 'rgb(var(--brand-500))' }} />
            </div>
        );
    }
    if (id === 'neu') {
        return (
            <div className="h-20 rounded-xl flex items-center justify-center gap-3" style={{ background: 'var(--neu-bg)' }} aria-hidden="true">
                <span className="w-14 h-9 rounded-xl" style={{ background: 'var(--neu-bg)', boxShadow: '4px 4px 9px var(--neu-dark), -4px -4px 9px var(--neu-light)' }} />
                <span className="w-9 h-9 rounded-full" style={{ background: 'linear-gradient(145deg, rgb(var(--brand-400)), rgb(var(--brand-600)))', boxShadow: '3px 3px 8px rgb(var(--brand-600) / 0.35)' }} />
            </div>
        );
    }
    return (
        <div className="neu-skip h-20 rounded-xl flex items-center justify-center gap-3 bg-cover bg-center" style={{ backgroundImage: 'url(/bg/marble-thumb-v1.webp)' }} aria-hidden="true">
            <span className="w-14 h-9 rounded-xl border border-white/70" style={{ background: 'rgb(255 255 255 / 0.55)' }} />
            <span className="w-9 h-9 rounded-full" style={{ background: 'rgb(var(--brand-500))' }} />
        </div>
    );
}
