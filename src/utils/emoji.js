// Первый «символ» строки с учётом составных эмодзи (👨‍💻, флаги, оттенки кожи).
export const extractSingleEmoji = (text) => {
  if (!text) return '';
  try {
    const segmenter = new Intl.Segmenter();
    const segments = Array.from(segmenter.segment(text.trim()));
    return segments[0]?.segment || '';
  } catch {
    return Array.from(text.trim())[0] || '';
  }
};

// Это эмодзи, а не буква или цифра?
export const isEmoji = (s) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s || '');
