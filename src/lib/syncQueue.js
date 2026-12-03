// Очередь фоновых записей в базу.
//
// Записи идут строго по одной: отметка «выполнено» не должна обогнать
// только что созданную задачу. Что умеет очередь:
//  1. Сбой сети или сервера (5xx) — повторяет запись ещё пару раз с паузой.
//  2. Не помогло — запись не теряется, а «паркуется». Следом за ней паркуются
//     и все новые записи: иначе они ушли бы в базу раньше и порядок сломался.
//     Повторить можно кнопкой, автоматически при появлении сети или по таймеру.
//  3. Ошибка, которую повтор не исправит (правила базы, нет прав), — запись
//     отбрасывается, человек видит ошибку, а очередь идёт дальше.
//  4. Смена аккаунта (reset) — записи прошлого пользователя выбрасываются:
//     они не должны уйти в базу под новым входом.

// Похоже ли на временный сбой, который может пройти сам.
export function isTransient(err) {
  if (!err) return false;
  const status = Number(err.status ?? err.statusCode);
  if (status === 408 || status === 429 || status >= 500) return true;
  const text = `${err.name || ''} ${err.message || ''} ${err.details || ''}`.toLowerCase();
  return /failed to fetch|networkerror|network error|network request failed|load failed|fetch failed|timeout|timed out|aborted|econnreset|offline/.test(text);
}

// Ответ Supabase -> исключение, с HTTP-статусом: по нему очередь понимает, стоит ли повторять.
export function throwOnError({ error, status } = {}) {
  if (!error) return;
  if (error.status == null && status != null) error.status = status;
  throw error;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createSyncQueue({ onState = () => {}, delays = [1000, 3000] } = {}) {
  let chain = Promise.resolve();
  let parked = []; // [{ write, gen }] — ждут повтора, в исходном порядке
  let inFlight = 0;
  let gen = 0; // поколение: растёт при смене пользователя

  const report = (patch) => onState({ pending: parked.length, ...patch });

  // Одна запись: с повторами при временном сбое.
  async function attempt(write) {
    for (let i = 0; ; i += 1) {
      try {
        return await write();
      } catch (err) {
        if (!isTransient(err) || i >= delays.length) throw err;
        await wait(delays[i]);
      }
    }
  }

  async function runJob(job) {
    if (job.gen !== gen) return; // запись прошлого аккаунта
    if (parked.length) { // очередь стоит: встаём в хвост, порядок важнее
      parked.push(job);
      report({});
      return;
    }
    try {
      await attempt(job.write);
    } catch (err) {
      if (job.gen !== gen) return;
      console.error('Ошибка синхронизации:', err);
      if (isTransient(err)) {
        parked.push(job);
        report({ error: 'Нет связи с сервером. Изменения сохранятся, когда связь вернётся.' });
      } else {
        report({ error: err?.message || 'Не удалось сохранить изменения' });
      }
    }
  }

  function track(promise) {
    inFlight += 1;
    return promise.finally(() => { inFlight -= 1; });
  }

  return {
    // Поставить запись в очередь. Промис завершается, когда запись обработана
    // (сохранена, запаркована или отброшена), и никогда не отклоняется.
    push(write) {
      const job = { write, gen };
      chain = chain.then(() => track(runJob(job)));
      return chain;
    },

    // Отправить запаркованные записи заново, по порядку.
    retry() {
      chain = chain.then(async () => {
        if (!parked.length) return;
        const jobs = parked;
        parked = [];
        report({ error: null });
        for (const job of jobs) await track(runJob(job));
      });
      return chain;
    },

    // Дождаться, пока всё, что поставлено сейчас, будет обработано.
    settle: () => chain,

    // Есть ли записи, которые ещё не дошли до базы.
    hasUnsaved: () => parked.length > 0 || inFlight > 0,
    pendingCount: () => parked.length,

    // Новый пользователь: всё старое выбрасываем.
    reset() {
      gen += 1;
      parked = [];
      chain = Promise.resolve();
      report({ error: null });
    },
  };
}
