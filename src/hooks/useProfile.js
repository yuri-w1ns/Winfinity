import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';

// Профиль: имя, опыт, аватар, фон. Данные и сохранение — в useAppStore.
export function useProfile() {
    return useAppStore(
        useShallow((s) => ({
            userName: s.userName || 'Герой',
            setUserName: s.setUserName,
            totalXP: s.totalXP,
            userAvatar: s.userAvatar,
            setUserAvatar: s.setUserAvatar,
            backgroundImage: s.backgroundImage,
            setBackgroundImage: s.setBackgroundImage,
        }))
    );
}
