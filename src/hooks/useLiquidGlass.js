import { useEffect, useRef } from 'react';
import { attachLiquidGlass } from '../lib/liquidGlass';

// Жидкое стекло на элементе: const ref = useLiquidGlass({ blurPx: 18 }).
// Вся работа — в lib/liquidGlass.js, здесь только подключение и отключение
// вместе с компонентом. В Safari и Firefox ничего не делает: там остаётся
// обычный backdrop-blur из классов элемента.
//
// config — настройки преломления (см. GLASS_PRESET), media — где включать.
export function useLiquidGlass(config = {}, { media } = {}) {
  const ref = useRef(null);
  // Объект настроек приходит новый на каждый рендер: сравниваем по содержимому,
  // чтобы не пересобирать фильтр при каждом рендере окна.
  const configKey = JSON.stringify(config);

  useEffect(() => {
    return attachLiquidGlass(ref.current, JSON.parse(configKey), { media });
  }, [configKey, media]);

  return ref;
}
