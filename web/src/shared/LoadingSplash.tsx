interface LoadingSplashProps {
  message: string;
}

export const LoadingSplash = ({ message }: LoadingSplashProps) => (
  <div className="app-loading-splash" role="status" aria-live="polite" aria-busy="true">
    <img className="app-loading-splash__banner" src="/lobby-bg.png" alt="" fetchPriority="high" />
    <div className="app-loading-splash__shade" aria-hidden="true" />
    <div className="app-loading-splash__content">
      <p className="app-loading-splash__eyebrow">Banco Imobiliário</p>
      <h1>Preparando a partida</h1>
      <p className="app-loading-splash__message">{message}</p>
      <div className="app-loading-splash__progress" role="progressbar" aria-label="Carregando o Banco Imobiliário">
        <span />
      </div>
    </div>
  </div>
);
