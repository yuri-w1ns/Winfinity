import { useEffect, useRef } from 'react';
import { attachLiquidGlass } from '../lib/liquidGlass';

// Жидкое стекло на карточке: const ref = useLiquidGlass(CARD_GLASS).
// Вся работа — в lib/liquidGlass.js («запечённая» линза по краю), здесь только
// подключение и отключение вместе с компонентом. Работает в теме «Жидкое стекло»
// на компьютере; в остальных случаях ничего не делает.
export function useLiquidGlass(config = {}) {
  const ref = useRef(null);
  // Объект настроек приходит новый на каждый рендер: сравниваем по содержимому.
  const configKey = JSON.stringify(config);

  useEffect(() => attachLiquidGlass(ref.current, JSON.parse(configKey)), [configKey]);

  return ref;
}
