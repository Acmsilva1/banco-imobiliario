interface LoadingSplashProps {
  message: string;
}

export const LoadingSplash = ({ message }: LoadingSplashProps) => (
  <div className="app-loading-splash" role="status" aria-live="polite" aria-busy="true">
    <div className="app-loading-splash__content">
      <img className="app-loading-splash__logo" src="/icon-512.png" alt="" width="176" height="176" fetchPriority="high" />
      <h1>Banco Imobiliário</h1>
      <p className="app-loading-splash__subtitle">Controle das suas partidas em família</p>
      <p className="app-loading-splash__message">{message}</p>
      <div className="app-loading-splash__progress" role="progressbar" aria-label="Carregando o Banco Imobiliário">
        <span />
      </div>
    </div>
  </div>
);
