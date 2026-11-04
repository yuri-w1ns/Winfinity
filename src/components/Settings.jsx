import { useState } from 'react';
import { useAuth } from '../context/authContext';
import { resetUserData, deleteAccount } from '../lib/resetData';
import { supabase } from '../lib/supabaseClient';
import { uploadImage, removeOwnImage, MAX_UPLOAD_BYTES, IMAGE_ACCEPT, isAllowedImage } from '../lib/imageUpload';
import { DEFAULT_BACKGROUND, GRADIENT_BACKGROUND, useAppStore } from '../store/useAppStore';
import Mascot, { MASCOT_NAME } from './onboarding/Mascot';
import { getInitials } from '../utils/initials';
import { ACCENTS, THEMES, getAccent, setAccent, getTheme, setTheme } from '../lib/appearance';

// У аккаунта картинки уходят файлами в Storage (см. imageUpload.js).
// У гостя (или если Storage недоступен) — хранятся в профиле как data URL,
// поэтому там размер ограничен: иначе огромная строка грузится при каждом входе.
const MAX_AVATAR_BYTES = 512 * 1024;
const MAX_BACKGROUND_BYTES = 2 * 1024 * 1024;

// Читает картинку из <input type="file"> с проверкой типа и размера.
const readImageFile = (file, maxBytes, onLoad) => {
    if (!file) return;
    if (!isAllowedImage(file)) {
        alert('Подойдёт картинка JPG, PNG, WebP или GIF.');
        return;
    }
    if (file.size > maxBytes) {
        alert(`Файл слишком большой. Максимум ${Math.round(maxBytes / 1024)} КБ.`);
        return;
    }
    const reader = new FileReader();
    reader.onloadend = () => onLoad(reader.result);
    reader.readAsDataURL(file);
};

const Settings = ({
    onClose,
    userStats,
    userName,
    setUserName,
    userEmail,
    backgroundImage,
    setBackgroundImage,
    userAvatar,
    setUserAvatar
}) => {
    const { user, leaveDemo } = useAuth();
    const [accent, setAccentState] = useState(getAccent);
    const pickAccent = (id) => { setAccent(id); setAccentState(id); };
    const [theme, setThemeState] = useState(getTheme);
    const pickTheme = (id) => { setTheme(id); setThemeState(id); };
    const restartOnboarding = useAppStore((s) => s.restartOnboarding);
    const [profileName, setProfileName] = useState(userName || userStats?.name || '');
    const [savedNotice, setSavedNotice] = useState(false);
    // Локальный state для URL-инпута — не обновляем глобальный фон на каждую клавишу
    // В поле — только ссылка. Загруженный файл (data:, Storage) сюда не подставляем,
    // а null пока профиль грузится превращаем в пустую строку: поле всегда управляемое.
    const [bgUrlInput, setBgUrlInput] = useState(() => (/^https?:\/\//.test(backgroundImage ?? '') ? backgroundImage : ''));
    const applyBgUrl = () => {
        const url = bgUrlInput.trim();
        if (url && url !== backgroundImage) setBackgroundImage(url);
    };

    // Массив предустановленных иконок
    const presetAvatars = [
        '/icon/logo-alien.png',
        '/icon/logo-bear.png',
        '/icon/logo-ares.png',
        '/icon/logo-zim.png',
        '/icon/logo-wins.png'
    ];

    const canUseStorage = Boolean(supabase && user && !user.isDemo);
    const [uploading, setUploading] = useState(false);

    // Сначала пробуем Storage, при ошибке — старый способ (картинка в профиле).
    const handleImage = async (file, kind, maxInlineBytes, previous, apply) => {
        if (!file) return;
        if (!isAllowedImage(file)) {
            alert('Подойдёт картинка JPG, PNG, WebP или GIF.');
            return;
        }
        if (canUseStorage) {
            if (file.size > MAX_UPLOAD_BYTES) {
                alert(`Файл слишком большой. Максимум ${MAX_UPLOAD_BYTES / 1024 / 1024} МБ.`);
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

    const handleAvatarUpload = (e) => {
        handleImage(e.target.files[0], 'avatar', MAX_AVATAR_BYTES, userAvatar, setUserAvatar);
        e.target.value = '';
    };

    const handleResetAll = async () => {
        if (!confirm('⚠️ Точно? Все данные удалятся навсегда!\n\nЭто действие нельзя отменить.')) return;
        try {
            await resetUserData(user);
            window.location.reload();
        } catch (err) {
            alert(`Не удалось удалить данные: ${err.message}`);
        }
    };

    const handleDeleteAccount = async () => {
        const answer = prompt('Аккаунт и все данные удалятся навсегда. Чтобы подтвердить, напиши: УДАЛИТЬ');
        if (answer?.trim().toUpperCase() !== 'УДАЛИТЬ') return;
        try {
            await deleteAccount(user);
            window.location.assign('/');
        } catch (err) {
            alert(`Не удалось удалить аккаунт: ${err.message}`);
        }
    };

    const handleSaveProfile = () => {
        if (setUserName) {
            setUserName(profileName.trim());
        }
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
    };

    const presetBackgrounds = [
        { id: 0, url: DEFAULT_BACKGROUND, thumb: '/bg/marble-thumb-v1.webp', name: 'Мрамор' },
        { id: 1, url: '/bg/bg_1.jpg', name: 'Космос 1' },
        { id: 2, url: '/bg/bg_2.jpg', name: 'Космос 2' },
        { id: 3, url: '/bg/bg_4.jpg', name: 'Космос 3' },
        { id: 4, url: GRADIENT_BACKGROUND, name: 'Градиент' },
    ];


    return (
        <div className="flex-1 flex flex-col p-3 sm:p-6 overflow-y-auto custom-scrollbar">

            {/* Header with Close Button */}
            <div className="flex items-center justify-between mb-4 sm:mb-8">
                <h2 className="text-xl sm:text-2xl font-semibold text-gray-700 flex items-center gap-2.5 sm:gap-3">
                    <span className="text-2xl sm:text-3xl">⚙️</span>
                    Настройки
                </h2>
                <button type="button"
                    onClick={onClose}
                    className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full hover:bg-red-100 transition-all text-red-400 hover:text-red-600"
                    title="Закрыть"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>

            <div className="max-w-4xl mx-auto w-full space-y-4 sm:space-y-6">

                {/* Profile Section */}
                <div
                    className="settings-section p-4 sm:p-8 rounded-3xl"
                    style={{
                        background: 'rgb(var(--white) / 0.75)',
                        border: '1px solid rgb(var(--white) / 0.8)',
                        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
                    }}
                >
                    <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-4 sm:mb-6 flex items-center gap-2">
                        <span>👤</span>
                        Профиль
                    </h3>

                    {/* Avatar Upload Section */}
                    <div className="mb-6 pb-6 border-b border-gray-100">
                        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 text-center sm:text-left">
                            {/* Current Avatar */}
                            <div className="flex-shrink-0">
                                <div className="relative group" style={{ width: '112px', height: '112px' }}>
                                    <div className="w-full h-full rounded-full bg-brand-400 flex items-center justify-center border-4 border-white shadow-lg overflow-hidden">
                                        {userAvatar ? (
                                            <img
                                                src={userAvatar}
                                                alt="Avatar"
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <span className="text-4xl font-bold text-white">
                                                {getInitials(profileName)}
                                            </span>
                                        )}
                                    </div>
                                    {/* Hover overlay */}
                                    <label
                                        className="absolute top-0 left-0 w-full h-full rounded-full flex items-center justify-center bg-black/25 mouse:bg-black/50 mouse:opacity-0 mouse:group-hover:opacity-100 transition-opacity cursor-pointer"
                                        style={{ width: '112px', height: '112px' }}
                                    >
                                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                                    <p className="text-xs text-gray-400 mb-2">Нажми, чтобы сменить</p>
                                    {userAvatar && (
                                        <button type="button"
                                            onClick={() => setUserAvatar(null)}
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
                                <div className="grid grid-cols-5 gap-3">
                                    {presetAvatars.map((avatar, index) => (
                                        <button type="button"
                                            key={index}
                                            onClick={() => setUserAvatar(avatar)}
                                            className={`aspect-square rounded-2xl overflow-hidden border-2 transition-all ${userAvatar === avatar
                                                ? 'border-brand-400 shadow-lg shadow-brand-200'
                                                : 'border-gray-200 hover:border-brand-300'
                                                }`}
                                            style={{
                                                animation: `iconFadeIn 0.3s ease-out ${index * 0.05}s both`
                                            }}
                                        >
                                            <img
                                                src={avatar}
                                                alt={`Avatar ${index + 1}`}
                                                className="w-full h-full object-cover"
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Profile Form */}
                    <div className="space-y-4">
                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-2">Имя</label>
                            <input
                                type="text"
                                className="w-full px-4 py-3 text-base bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-300 focus:bg-white transition-all placeholder:text-gray-400"
                                value={profileName}
                                onChange={(e) => setProfileName(e.target.value)}
                                placeholder="Твоё имя"
                                maxLength={50}
                            />
                        </div>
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
                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-2">Email</label>
                                <input
                                    type="email"
                                    readOnly
                                    className="w-full px-4 py-3 text-base bg-gray-100 text-gray-500 border border-gray-200 rounded-xl cursor-not-allowed"
                                    value={userEmail || ''}
                                />
                                <p className="text-[11px] text-gray-400 mt-1">Привязан к учетной записи</p>
                            </div>
                        )}

                        {savedNotice && (
                            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center font-medium transition-all">
                                ✓ Профиль успешно сохранён!
                            </div>
                        )}

                        <button type="button"
                            onClick={handleSaveProfile}
                            className="w-full py-3 bg-brand-200 hover:bg-brand-300 text-brand-700 font-medium text-sm rounded-xl transition-all duration-200 shadow-sm hover:shadow-md active:scale-[0.99]"
                        >
                            Сохранить профиль
                        </button>
                    </div>
                </div>


                {/* Background Section */}
                <div
                    className="settings-section"
                    style={{
                        background: 'rgb(var(--white) / 0.75)',
                        borderRadius: '24px',
                        border: '1px solid rgb(var(--white) / 0.8)',
                        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
                        padding: '32px',
                    }}
                >
                    <h3 className="text-lg font-semibold text-gray-700 mb-4">Тема</h3>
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

                    <h3 className="text-lg font-semibold text-gray-700 mb-4">Цвет акцента</h3>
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
                    <p className="text-[11px] text-gray-400 mb-8">Тема и цвет запоминаются на этом устройстве.</p>

                    <h3 className="text-lg font-semibold text-gray-700 mb-6">Фон приложения</h3>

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
                                className="flex items-center justify-center gap-3 w-full py-4 px-4 bg-gray-50 border-2 border-dashed border-gray-300 hover:border-brand-400 rounded-xl cursor-pointer transition-all group"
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
                                    onClick={() => setBackgroundImage(bg.url)}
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
                            onChange={(e) => setBgUrlInput(e.target.value)}
                            onBlur={applyBgUrl}
                            onKeyDown={(e) => e.key === 'Enter' && applyBgUrl()}
                        />
                    </div>
                </div>

                {/* Гид для новичка */}
                <div className="flex flex-wrap items-center gap-4 p-5 sm:p-6 rounded-3xl bg-white/70 border border-white/80 shadow-[0_8px_32px_rgba(0,0,0,0.08)]">
                    <Mascot mood="hint" className="w-14 h-14 flex-shrink-0" />
                    <div className="flex-1 min-w-[180px]">
                        <h3 className="text-base font-semibold text-gray-700">Гид по приложению</h3>
                        <p className="text-sm text-gray-500 mt-0.5">{MASCOT_NAME} ещё раз покажет, что где лежит.</p>
                    </div>
                    <button
                        type="button"
                        onClick={restartOnboarding}
                        className="px-4 py-2.5 rounded-xl text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition-colors"
                    >
                        Пройти гид
                    </button>
                </div>

                {/* Danger Zone */}
                <div
                    className="settings-section"
                    style={{
                        background: 'linear-gradient(135deg, rgba(255, 245, 245, 0.9) 0%, rgba(254, 226, 226, 0.8) 100%)',
                        borderRadius: '24px',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        boxShadow: '0 8px 32px rgba(239, 68, 68, 0.1)',
                        padding: '32px',
                    }}
                >
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0">
                            <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>
                        <div className="flex-1">
                            <h3 className="text-lg font-bold text-red-600 mb-2">
                                Опасная зона
                            </h3>
                            <p className="text-sm text-red-700/80 mb-4 leading-relaxed">
                                Сброс всех данных приложения приведёт к безвозвратному удалению:
                            </p>
                            <ul className="text-sm text-red-700/80 mb-6 space-y-1.5 ml-4">
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                    Задач, целей, привычек и идей
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                    Опыта и уровня
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                    Настроек профиля и фона
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                    Фото профиля
                                </li>
                            </ul>
                            <button type="button"
                                onClick={handleResetAll}
                                className="px-6 py-3 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg flex items-center gap-2"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                                Сбросить все данные
                            </button>
                            {!user?.isDemo && (
                                <div className="mt-6 pt-5 border-t border-red-200">
                                    <p className="text-sm text-red-700/80 mb-3">
                                        Удалить аккаунт целиком: вход, данные и картинки. Восстановить будет нельзя.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleDeleteAccount}
                                        className="px-5 py-2.5 rounded-xl text-sm font-semibold text-red-600 bg-white hover:bg-red-50 border border-red-300 transition-colors"
                                    >
                                        Удалить аккаунт
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

        </div>
    );
};

export default Settings;
