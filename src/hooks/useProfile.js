import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthProvider';

// Фон по умолчанию, если пользователь ещё ничего не выбрал.
const DEFAULT_BACKGROUND = 'https://images.unsplash.com/photo-1557683316-973673baf926';

// Хранит данные профиля (опыт, аватар, фон) в таблице profiles.
// Благодаря этому они синхронизируются между всеми устройствами пользователя.
export function useProfile() {
    const { user } = useAuth();

    const defaultName = user?.email ? user.email.split('@')[0] : 'Герой';
    const [userName, setUserNameState] = useState(defaultName);
    const [totalXP, setTotalXPState] = useState(0);
    const [userAvatar, setUserAvatarState] = useState(null);
    const [backgroundImage, setBackgroundImageState] = useState(DEFAULT_BACKGROUND);

    const xpRef = useRef(0);
    xpRef.current = totalXP;

    // Загрузка профиля при входе.
    useEffect(() => {
        if (!user) return;
        setUserNameState(user.email ? user.email.split('@')[0] : 'Герой');

        if (!supabase) return;

        let cancelled = false;
        (async () => {
            const { data, error } = await supabase
                .from('profiles')
                .select('name, total_xp, avatar, background')
                .eq('id', user.id)
                .single();
            if (error) {
                console.error('Ошибка загрузки профиля:', error.message);
                return;
            }
            if (cancelled || !data) return;
            if (data.name) setUserNameState(data.name);
            setTotalXPState(data.total_xp ?? 0);
            setUserAvatarState(data.avatar ?? null);
            setBackgroundImageState(data.background ?? DEFAULT_BACKGROUND);
        })();
        return () => {
            cancelled = true;
        };
    }, [user]);

    // Сохранить одно поле профиля в базу (не блокирует UI).
    const patchProfile = useCallback(
        (patch) => {
            if (!user || !supabase) return;
            supabase
                .from('profiles')
                .update(patch)
                .eq('id', user.id)
                .then(({ error }) => {
                    if (error) console.error('Ошибка сохранения профиля:', error.message);
                });
        },
        [user]
    );

    const setUserName = useCallback((value) => {
        setUserNameState(value);
        patchProfile({ name: value });
    }, [patchProfile]);

    const setTotalXP = useCallback((valueOrFn) => {
        const prev = xpRef.current;
        const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
        xpRef.current = next;
        setTotalXPState(next);
        patchProfile({ total_xp: next });
    }, [patchProfile]);

    const setUserAvatar = useCallback((value) => {
        setUserAvatarState(value);
        patchProfile({ avatar: value });
    }, [patchProfile]);

    const setBackgroundImage = useCallback((value) => {
        setBackgroundImageState(value);
        patchProfile({ background: value });
    }, [patchProfile]);

    return {
        userName: userName || defaultName,
        setUserName,
        totalXP,
        setTotalXP,
        userAvatar,
        setUserAvatar,
        backgroundImage,
        setBackgroundImage,
    };
}

