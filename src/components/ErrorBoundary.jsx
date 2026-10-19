import { Component } from 'react';

// Ловит ошибку в любом компоненте ниже и показывает понятный экран
// вместо белого листа. Ловить ошибки рендера умеют только классовые компоненты.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Winfinity упал:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="fixed inset-0 flex items-center justify-center p-4 bg-gradient-to-br from-cyan-100 via-blue-100 to-indigo-200">
        <div className="w-full max-w-sm p-6 rounded-3xl bg-white/90 shadow-xl text-center">
          <div className="text-4xl mb-2">🛠️</div>
          <h1 className="text-lg font-bold text-gray-800">Что-то сломалось</h1>
          <p className="text-sm text-gray-500 mt-1">Данные в безопасности. Обычно помогает перезагрузка.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-purple-500 to-fuchsia-500 shadow-md"
          >
            Перезагрузить
          </button>
          <details className="mt-4 text-left">
            <summary className="text-xs text-gray-400 cursor-pointer">Подробности для разработчика</summary>
            <pre className="mt-2 text-[11px] text-gray-500 whitespace-pre-wrap break-words">{String(this.state.error?.message || this.state.error)}</pre>
          </details>
        </div>
      </div>
    );
  }
}
