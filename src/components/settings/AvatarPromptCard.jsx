import { useState } from 'react';
import { AVATAR_PROMPT_FIELDS, buildAvatarPrompt } from '../../data/avatarPrompt';
import { showToast } from '../../lib/toast';

// «Сделай свою аватарку»: человек вписывает персонажа, мы собираем промпт
// в стиле готовых аватарок и копируем его по клику. Картинку он генерирует сам
// (Gemini, ChatGPT) и загружает через «Фото профиля».
export default function AvatarPromptCard() {
  const [values, setValues] = useState({});
  const filled = Object.fromEntries(
    AVATAR_PROMPT_FIELDS.map((f) => [f.id, values[f.id]?.trim() || f.placeholder]),
  );
  const prompt = buildAvatarPrompt(filled);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      showToast({ message: 'Промпт скопирован, вставь его в Gemini или ChatGPT' });
    } catch {
      showToast({ message: 'Не получилось скопировать, выдели текст вручную' });
    }
  };

  return (
    <div className="mt-6">
      <h4 className="text-sm font-semibold text-gray-800">Сделай свою аватарку</h4>
      <p className="text-xs text-gray-500 mt-1">
        Впиши своего персонажа, скопируй промпт и вставь в Gemini или ChatGPT. Готовую картинку загрузи через «Фото профиля».
      </p>
      <div className="mt-3 grid sm:grid-cols-3 gap-2">
        {AVATAR_PROMPT_FIELDS.map((f) => (
          <label key={f.id} className="block">
            <span className="block text-[11px] font-medium text-gray-500 mb-1">{f.label}</span>
            <input
              type="text"
              value={values[f.id] || ''}
              onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
              placeholder={f.placeholder}
              maxLength={80}
              className="w-full px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-400 focus:bg-white transition-all placeholder:text-gray-400"
            />
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={copy}
        title="Нажми, чтобы скопировать"
        className="selectable mt-3 w-full text-left p-3 rounded-xl bg-gray-50 hover:bg-brand-50 border border-dashed border-gray-300 hover:border-brand-300 text-xs text-gray-600 leading-relaxed transition-colors"
      >
        {prompt}
        <span className="block mt-2 font-semibold text-brand-600">Нажми, чтобы скопировать промпт</span>
      </button>
    </div>
  );
}
